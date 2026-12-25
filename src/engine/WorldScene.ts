import * as Phaser from "phaser";
import {
  STEP_SECONDS,
  TICKS_PER_SECOND,
  TILE_SIZE,
  type ArtProvider,
  type InputSource,
  type Moment,
  type PlayerId,
  type PlayerPose,
  type PlayerState,
} from "../contracts";
import type { GameSession } from "../core/soloSession";
import { ObjectLayer } from "./ObjectLayer";
import { addTexture, addTileTexture } from "./textures";
import { TileLayer, type TileArea } from "./TileLayer";

/** So viele Felder sollen ungefähr übereinander ins Bild passen. */
const VISIBLE_ROWS = 12;
/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;
const ANIMATION_FPS = 8;
/** Bewegt sich eine Figur in einem Schritt weiter, wurde sie versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;
const DEPTH = { tiles: 0, objects: 1, figures: 2, water: 3, target: 4 } as const;
const TARGET_COLOR = 0xffffff;
const playerKey = (slot: number, pose: PlayerPose, frame: number) => `player-${slot}-${pose}-${frame}`;
const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];

interface Figure {
  readonly sprite: Phaser.GameObjects.Image;
  readonly slot: number;
  readonly frameCounts: ReadonlyMap<PlayerPose, number>;
}

/** Zeichnet die laufende Welt und treibt die Rechenschritte an. */
export class WorldScene extends Phaser.Scene {
  private readonly figures = new Map<PlayerId, Figure>();
  private pendingSeconds = 0;
  private previousPlayers: readonly PlayerState[] = [];
  private tiles!: TileLayer;
  private objects!: ObjectLayer;
  private target!: Phaser.GameObjects.Graphics;

  constructor(
    private readonly session: GameSession,
    private readonly inputSource: InputSource,
    private readonly art: ArtProvider,
  ) {
    super("world");
  }

  create(): void {
    const { world, state, content } = this.session;
    // Vorläufig: Der Verlauf beim Absenken und über den Tag kommt mit F3.
    const moment: Moment = { dryness: 0, minuteOfDay: state.clock.minuteOfDay };
    const colors = this.art.atmosphere(moment);
    this.cameras.main.setBackgroundColor(colors.sky);

    addTileTexture(this.textures, content.tiles, this.art);
    this.tiles = new TileLayer(this, DEPTH.tiles);
    this.objects = new ObjectLayer(this, this.art, content.map.objects, DEPTH.objects);
    this.target = this.add.graphics().setDepth(DEPTH.target);
    this.createFigures();

    const surface = state.water.surfaceY * TILE_SIZE;
    const bottom = world.height * TILE_SIZE;
    this.add
      .rectangle(0, surface, world.width * TILE_SIZE, bottom - surface, colors.water, colors.waterAlpha)
      .setOrigin(0, 0)
      .setDepth(DEPTH.water);

    this.cameras.main.setRoundPixels(true);
    this.fitCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(_time: number, deltaMs: number): void {
    this.pendingSeconds = Math.min(this.pendingSeconds + deltaMs / 1000, MAX_CATCH_UP_SECONDS);
    const input = this.inputSource.read();
    while (this.pendingSeconds >= STEP_SECONDS) {
      this.previousPlayers = this.session.state.players;
      this.session.step(input);
      this.pendingSeconds -= STEP_SECONDS;
    }
    this.placeFigures(this.pendingSeconds / STEP_SECONDS);
    const { world, state } = this.session;
    this.tiles.update(this.moveCamera(), world, state);
    this.objects.update(state);
    this.drawTarget();
  }

  /** Folgt der eigenen Figur bis zum Kartenrand und liefert die Felder im Bild. */
  private moveCamera(): TileArea {
    const { world, localPlayer } = this.session;
    const camera = this.cameras.main;
    const own = this.figures.get(localPlayer)?.sprite;
    const along = (target: number, screen: number, tiles: number) => {
      const view = screen / camera.zoom;
      const start = this.snap(Math.max(0, Math.min(tiles * TILE_SIZE - view, target - view / 2)));
      // Phaser zoomt um die Bildmitte, bei roundPixels abgerundet auf einen ganzen Bildpunkt.
      const origin = Math.floor(screen / 2);
      return {
        scroll: start - origin + origin / camera.zoom,
        first: Math.max(0, Math.floor(start / TILE_SIZE)),
        last: Math.min(tiles - 1, Math.floor((start + view) / TILE_SIZE)),
      };
    };
    const x = along(own?.x ?? 0, camera.width, world.width);
    const y = along(own?.y ?? 0, camera.height, world.height);
    camera.setScroll(x.scroll, y.scroll);
    return { left: x.first, right: x.last, top: y.first, bottom: y.last };
  }

  /** Auf ganze Bildpunkte, sonst flimmern die Pixel beim Scrollen. */
  private snap(value: number): number {
    const { zoom } = this.cameras.main;
    return Math.round(value * zoom) / zoom;
  }

  /** Rahmen um das Feld, das Abbauen oder Bauen treffen würde. Beim Abbauen füllt er sich. */
  private drawTarget(): void {
    const { targetTile, miningProgress } = this.session.focusOf(this.session.localPlayer);
    this.target.clear();
    if (!targetTile) return;
    const x = targetTile.x * TILE_SIZE;
    const y = targetTile.y * TILE_SIZE;
    const filled = TILE_SIZE * miningProgress;
    this.target.fillStyle(TARGET_COLOR, 0.35).fillRect(x, y + TILE_SIZE - filled, TILE_SIZE, filled);
    this.target.lineStyle(1, TARGET_COLOR, 0.6).strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }

  /** Zeichnet zwischen den letzten beiden Rechenschritten, damit es auf jedem Bildschirm gleichmäßig läuft. */
  private placeFigures(blend: number): void {
    const { players, tick } = this.session.state;
    for (const player of players) {
      const figure = this.figures.get(player.id);
      if (!figure) continue;
      const to = player.position;
      const before = this.previousPlayers.find(({ id }) => id === player.id)?.position ?? to;
      const from = Math.hypot(to.x - before.x, to.y - before.y) > TELEPORT_DISTANCE ? to : before;
      const x = Phaser.Math.Linear(from.x, to.x, blend);
      const y = Phaser.Math.Linear(from.y, to.y, blend);
      const frame = Math.floor((tick / TICKS_PER_SECOND) * ANIMATION_FPS) % (figure.frameCounts.get(player.pose) ?? 1);
      figure.sprite
        .setVisible(player.presence !== "gone")
        .setPosition(this.snap(x * TILE_SIZE), this.snap(y * TILE_SIZE))
        .setTexture(playerKey(figure.slot, player.pose, frame))
        .setFlipX(player.facing === "left");
    }
  }

  /** Später dazukommende Mitspieler kommen mit F5. */
  private createFigures(): void {
    const { state, localPlayer } = this.session;
    state.players.forEach(({ id }, slot) => {
      const frameCounts = new Map<PlayerPose, number>();
      for (const pose of POSES) {
        const frames = this.art.drawPlayer(pose, { slot, local: id === localPlayer });
        frameCounts.set(pose, frames.length);
        frames.forEach((image, frame) => addTexture(this.textures, playerKey(slot, pose, frame), image));
      }
      const sprite = this.add.image(0, 0, playerKey(slot, "idle", 0)).setOrigin(0.5, 1).setDepth(DEPTH.figures);
      this.figures.set(id, { sprite, slot, frameCounts });
    });
    this.placeFigures(1);
  }

  /** Ganzzahliger Zoom, damit Pixel überall gleich groß bleiben. */
  private fitCamera(): void {
    this.cameras.main.setZoom(Math.max(1, Math.round(this.scale.height / (VISIBLE_ROWS * TILE_SIZE))));
  }
}
