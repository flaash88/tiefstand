import * as Phaser from "phaser";
import {
  STEP_SECONDS,
  TICKS_PER_SECOND,
  TILE_SIZE,
  type ArtProvider,
  type InputFrame,
  type InputSource,
  type Moment,
  type PlayerId,
  type PlayerPose,
  type PlayerState,
} from "../contracts";
import type { GameSession } from "../core/soloSession";
import { drynessOf } from "../core/water";
import { ObjectLayer } from "./ObjectLayer";
import { addTexture, addTileTexture } from "./textures";
import { TargetMarker } from "./TargetMarker";
import { TileLayer, type TileArea } from "./TileLayer";
import type { View } from "./view";
import { WaterLayer } from "./WaterLayer";

/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;
const ANIMATION_FPS = 8;
/** Bewegt sich eine Figur in einem Schritt weiter, wurde sie versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;
const DEPTH = { tiles: 0, objects: 1, figures: 2, water: 3, target: 4 } as const;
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
  /** Linke obere Ecke des Bilds in Bildpunkten der Welt. */
  private corner = { x: 0, y: 0 };
  private previousPlayers: readonly PlayerState[] = [];
  private tiles!: TileLayer;
  private objects!: ObjectLayer;
  private water!: WaterLayer;
  private target!: TargetMarker;

  constructor(
    private readonly session: GameSession,
    private readonly inputSource: InputSource,
    private readonly art: ArtProvider,
    private readonly currentView: () => View,
  ) {
    super("world");
  }

  create(): void {
    const { content } = this.session;
    addTileTexture(this.textures, content.tiles, this.art);
    this.tiles = new TileLayer(this, DEPTH.tiles);
    this.objects = new ObjectLayer(this, this.art, content.map.objects, DEPTH.objects);
    this.water = new WaterLayer(this, DEPTH.water, (value) => this.snap(value));
    this.target = new TargetMarker(this, DEPTH.target);
    this.createFigures();

    this.cameras.main.setRoundPixels(true);
    this.fitCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(_time: number, deltaMs: number): void {
    this.pendingSeconds = Math.min(this.pendingSeconds + deltaMs / 1000, MAX_CATCH_UP_SECONDS);
    const input = this.readInput();
    while (this.pendingSeconds >= STEP_SECONDS) {
      this.previousPlayers = this.session.state.players;
      this.session.step(input);
      this.pendingSeconds -= STEP_SECONDS;
    }
    this.placeFigures(this.pendingSeconds / STEP_SECONDS);
    const { world, state } = this.session;
    const area = this.moveCamera();
    this.tiles.update(area, world, state);
    this.objects.update(area, state);
    const colors = this.art.atmosphere(this.currentMoment());
    this.cameras.main.setBackgroundColor(colors.sky);
    this.water.update(area, world, state, colors);
    this.target.update(this.session.focusOf(this.session.localPlayer));
  }

  /** Der Mauszeiger steht auf dem Bildschirm, gezielt wird in der Welt. Nur hier ist bekannt, was dazwischen liegt. */
  private readInput(): InputFrame {
    const input = this.inputSource.read();
    const pointer = this.inputSource.pointer?.();
    if (!pointer) return input;
    const { left, top } = this.game.canvas.getBoundingClientRect();
    const scale = this.currentView().cssPixel * this.cameras.main.zoom;
    const along = (at: number, edge: number, corner: number) => (corner + (at - edge) / scale) / TILE_SIZE;
    return { ...input, aim: { x: along(pointer.x, left, this.corner.x), y: along(pointer.y, top, this.corner.y) } };
  }

  private currentMoment(): Moment {
    const { content, state } = this.session;
    return { dryness: drynessOf(content.map, state.water.surfaceY), minuteOfDay: state.clock.minuteOfDay };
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
        start,
        scroll: start - origin + origin / camera.zoom,
        first: Math.max(0, Math.floor(start / TILE_SIZE)),
        last: Math.min(tiles - 1, Math.floor((start + view) / TILE_SIZE)),
      };
    };
    const x = along(own?.x ?? 0, camera.width, world.width);
    const y = along(own?.y ?? 0, camera.height, world.height);
    camera.setScroll(x.scroll, y.scroll);
    this.corner = { x: x.start, y: y.start };
    return { left: x.first, right: x.last, top: y.first, bottom: y.last };
  }

  /** Auf ganze Bildpunkte, sonst flimmern die Pixel beim Scrollen. */
  private snap(value: number): number {
    const { zoom } = this.cameras.main;
    return Math.round(value * zoom) / zoom;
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

  private fitCamera(): void {
    this.cameras.main.setZoom(this.currentView().zoom);
  }
}
