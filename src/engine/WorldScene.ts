import * as Phaser from "phaser";
import {
  TILE_SIZE,
  TILE_VARIANTS,
  type ArtProvider,
  type InputSource,
  type PlayerPose,
  type Vec2,
} from "../contracts";
import { STEP_SECONDS, type Game } from "../core/game";
import { addTexture } from "./textures";

/** So viele Felder sollen ungefähr übereinander ins Bild passen. */
const VISIBLE_ROWS = 12;
/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;
const FRAMES_PER_SECOND = 8;
const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];

/** Testszene aus F1: zeichnet die ganze Karte einmal. Ausschnitte und Änderungen kommen mit F2 und F3. */
export class WorldScene extends Phaser.Scene {
  private readonly frameCounts = new Map<PlayerPose, number>();
  private sprite!: Phaser.GameObjects.Image;
  private pendingSeconds = 0;
  private previousPosition: Vec2;

  constructor(
    private readonly session: Game,
    private readonly inputSource: InputSource,
    private readonly art: ArtProvider,
  ) {
    super("world");
    this.previousPosition = session.state.player.position;
  }

  create(): void {
    const { world } = this.session;
    const colors = this.art.atmosphere(0);
    this.cameras.main.setBackgroundColor(colors.sky);

    this.drawObjects();
    this.createPlayer();
    this.drawTiles();

    const surface = this.session.state.water.surfaceY * TILE_SIZE;
    const bottom = world.height * TILE_SIZE;
    this.add
      .rectangle(0, surface, world.width * TILE_SIZE, bottom - surface, colors.water, colors.waterAlpha)
      .setOrigin(0, 0);

    this.cameras.main.setBounds(0, 0, world.width * TILE_SIZE, bottom);
    this.cameras.main.startFollow(this.sprite, true);
    this.fitCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(_time: number, deltaMs: number): void {
    this.pendingSeconds = Math.min(this.pendingSeconds + deltaMs / 1000, MAX_CATCH_UP_SECONDS);
    const input = this.inputSource.read();
    while (this.pendingSeconds >= STEP_SECONDS) {
      this.previousPosition = this.session.state.player.position;
      this.session.step(input);
      this.pendingSeconds -= STEP_SECONDS;
    }
    this.placePlayer(this.pendingSeconds / STEP_SECONDS);
  }

  /** Zeichnet zwischen den letzten beiden Rechenschritten, damit es auf jedem Bildschirm gleichmäßig läuft. */
  private placePlayer(blend: number): void {
    const { player, playSeconds } = this.session.state;
    const x = Phaser.Math.Linear(this.previousPosition.x, player.position.x, blend);
    const y = Phaser.Math.Linear(this.previousPosition.y, player.position.y, blend);
    const frame = Math.floor(playSeconds * FRAMES_PER_SECOND) % (this.frameCounts.get(player.pose) ?? 1);
    this.sprite
      .setPosition(x * TILE_SIZE, y * TILE_SIZE)
      .setTexture(`player-${player.pose}-${frame}`)
      .setFlipX(player.facing === "left");
  }

  private createPlayer(): void {
    for (const pose of POSES) {
      const frames = this.art.drawPlayer(pose);
      this.frameCounts.set(pose, frames.length);
      frames.forEach((image, index) => addTexture(this.textures, `player-${pose}-${index}`, image));
    }
    this.sprite = this.add.image(0, 0, "player-idle-0").setOrigin(0.5, 1);
    this.placePlayer(1);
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
      const key = `object-${object.kind}-default`;
      if (!this.textures.exists(key)) {
        const image = this.art.drawObject(object.kind, "default");
        if (!image) continue;
        addTexture(this.textures, key, image);
      }
      this.add.image((object.x + 0.5) * TILE_SIZE, (object.y + 1) * TILE_SIZE, key).setOrigin(0.5, 1);
    }
  }

  /** Ganzzahliger Zoom, damit Pixel überall gleich groß bleiben. */
  private fitCamera(): void {
    this.cameras.main.setZoom(Math.max(1, Math.round(this.scale.height / (VISIBLE_ROWS * TILE_SIZE))));
  }
}
