import * as Phaser from "phaser";
import {
  STEP_SECONDS,
  TICKS_PER_SECOND,
  TILE_SIZE,
  TILE_VARIANTS,
  type ArtProvider,
  type InputSource,
  type Moment,
  type PlayerId,
  type PlayerPose,
  type PlayerState,
} from "../contracts";
import type { GameSession } from "../core/soloSession";
import { addTexture } from "./textures";

/** So viele Felder sollen ungefähr übereinander ins Bild passen. */
const VISIBLE_ROWS = 12;
/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;
const ANIMATION_FPS = 8;
const playerKey = (slot: number, pose: PlayerPose, frame: number) => `player-${slot}-${pose}-${frame}`;
const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];

interface Figure {
  readonly sprite: Phaser.GameObjects.Image;
  readonly slot: number;
  readonly frameCounts: ReadonlyMap<PlayerPose, number>;
}

/** Testszene aus F1: zeichnet die ganze Karte einmal. Ausschnitte und Änderungen kommen mit F2 und F3. */
export class WorldScene extends Phaser.Scene {
  private readonly figures = new Map<PlayerId, Figure>();
  private pendingSeconds = 0;
  private previousPlayers: readonly PlayerState[] = [];

  constructor(
    private readonly session: GameSession,
    private readonly inputSource: InputSource,
    private readonly art: ArtProvider,
  ) {
    super("world");
  }

  create(): void {
    const { world, state } = this.session;
    // Vorläufig: Der Verlauf beim Absenken und über den Tag kommt mit F3.
    const moment: Moment = { dryness: 0, minuteOfDay: state.clock.minuteOfDay };
    const colors = this.art.atmosphere(moment);
    this.cameras.main.setBackgroundColor(colors.sky);

    this.drawObjects();
    this.createFigures();
    this.drawTiles();

    const surface = state.water.surfaceY * TILE_SIZE;
    const bottom = world.height * TILE_SIZE;
    this.add
      .rectangle(0, surface, world.width * TILE_SIZE, bottom - surface, colors.water, colors.waterAlpha)
      .setOrigin(0, 0);

    this.cameras.main.setBounds(0, 0, world.width * TILE_SIZE, bottom);
    const own = this.figures.get(this.session.localPlayer);
    if (own) this.cameras.main.startFollow(own.sprite, true);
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
  }

  /** Zeichnet zwischen den letzten beiden Rechenschritten, damit es auf jedem Bildschirm gleichmäßig läuft. */
  private placeFigures(blend: number): void {
    const { players, tick } = this.session.state;
    for (const player of players) {
      const figure = this.figures.get(player.id);
      if (!figure) continue;
      const from = this.previousPlayers.find(({ id }) => id === player.id)?.position ?? player.position;
      const x = Phaser.Math.Linear(from.x, player.position.x, blend);
      const y = Phaser.Math.Linear(from.y, player.position.y, blend);
      const frame = Math.floor((tick / TICKS_PER_SECOND) * ANIMATION_FPS) % (figure.frameCounts.get(player.pose) ?? 1);
      figure.sprite
        .setVisible(player.presence !== "gone")
        .setPosition(x * TILE_SIZE, y * TILE_SIZE)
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
      const sprite = this.add.image(0, 0, playerKey(slot, "idle", 0)).setOrigin(0.5, 1);
      this.figures.set(id, { sprite, slot, frameCounts });
    });
    this.placeFigures(1);
  }

  private drawTiles(): void {
    const { world, content, state } = this.session;
    const defs = new Map(content.tiles.map((tile) => [tile.id, tile]));
    for (let y = 0; y < world.height; y++) {
      const wet = y >= state.water.surfaceY;
      for (let x = 0; x < world.width; x++) {
        const id = world.tileAt(x, y);
        const tile = id === null ? undefined : defs.get(id);
        if (!tile) continue;
        const variant = (x * 7 + y * 13) % TILE_VARIANTS;
        const key = `tile-${tile.id}-${wet ? "wet" : "dry"}-${variant}`;
        if (!this.textures.exists(key)) addTexture(this.textures, key, this.art.drawTile(tile, wet, variant));
        this.add.image(x * TILE_SIZE, y * TILE_SIZE, key).setOrigin(0, 0);
      }
    }
  }

  private drawObjects(): void {
    for (const object of this.session.content.map.objects) {
      const image = this.art.drawObject(object, "default");
      if (!image) continue;
      const key = `object-${object.id}-default`;
      addTexture(this.textures, key, image);
      this.add.image((object.x + 0.5) * TILE_SIZE, (object.y + 1) * TILE_SIZE, key).setOrigin(0.5, 1);
    }
  }

  /** Ganzzahliger Zoom, damit Pixel überall gleich groß bleiben. */
  private fitCamera(): void {
    this.cameras.main.setZoom(Math.max(1, Math.round(this.scale.height / (VISIBLE_ROWS * TILE_SIZE))));
  }
}
