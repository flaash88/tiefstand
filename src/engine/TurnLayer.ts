import type * as Phaser from "phaser";
import { TICKS_PER_SECOND, TILE_SIZE, type ArtProvider, type GameEventMap } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import type { Cover } from "./TileLayer";
import { addTexture } from "./textures";

/** So lange steht jedes Bild, in Rechenschritten. */
const TICKS_PER_FRAME = 0.05 * TICKS_PER_SECOND;

interface Turn {
  readonly image: Phaser.GameObjects.Image;
  readonly frames: readonly string[];
  readonly x: number;
  readonly y: number;
  /** Höhe in Feldern. */
  readonly rows: number;
  readonly startedAt: number;
}

/** Eine Tür schwingt. Solange zeigt diese Ebene sie, und die Kacheln darunter bleiben leer. */
export class TurnLayer implements Cover {
  private readonly turns = new Map<string, Turn>();
  private turned = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly art: ArtProvider,
    private readonly under: Cover | null,
  ) {
    const stop = session.events.on("tileTurned", (event) => this.start(event));
    scene.events.once("shutdown", stop);
  }

  get changes(): number {
    return this.turned + (this.under?.changes ?? 0);
  }

  covers: Cover["covers"] = (x, y, world) => this.isTurning(x, y) || (this.under?.covers(x, y, world) ?? false);

  private isTurning(x: number, y: number): boolean {
    for (const turn of this.turns.values()) if (turn.x === x && y <= turn.y && y > turn.y - turn.rows) return true;
    return false;
  }

  private start({ x, y, from, to }: GameEventMap["tileTurned"]): void {
    const isWet = this.session.world.isWet(x, y);
    const images = this.art.drawTurn?.(from, to, isWet) ?? [];
    const [first] = images;
    if (!first) return;
    const frames = images.map((image, i) => {
      const name = `turn-${from}-${to}-${isWet}-${i}`;
      if (!this.scene.textures.exists(name)) addTexture(this.scene.textures, name, image);
      return name;
    });
    const key = `${x},${y}`;
    this.turns.get(key)?.image.destroy();
    const image = this.stage.put(this.scene.add.image((x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE, frames[0] ?? "").setOrigin(0.5, 1), DEPTH.tiles);
    this.turns.set(key, { image, frames, x, y, rows: Math.ceil(first.height / TILE_SIZE), startedAt: this.session.state.tick });
    this.turned++;
  }

  /** Vor den Kacheln aufrufen, sonst fehlt am Ende ein Bild lang die Tür. */
  update(): void {
    for (const [key, { image, frames, startedAt }] of this.turns) {
      const frame = frames[Math.floor((this.session.state.tick - startedAt) / TICKS_PER_FRAME)];
      if (frame) {
        image.setTexture(frame);
        continue;
      }
      image.destroy();
      this.turns.delete(key);
      this.turned++;
    }
  }
}
