import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type GameContent, type ItemId, type Vec2 } from "../../contracts";
import type { World } from "../../core/world";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { advanceLoot, springLoot, type LootPiece } from "./loot";

/** Mehr Stücke zeigt eine Sorte nicht auf einmal. In der Tasche sind trotzdem alle. */
const MOST = 6;
/** Springt die Figur in einem Bild weiter, ist sie woanders aufgewacht oder der Kampf hat neu begonnen. */
const TELEPORT_DISTANCE = 3;

interface Shown {
  readonly image: Phaser.GameObjects.Image;
  piece: LootPiece;
}

/** Zeigt die Beute auf dem Weg vom Tier zur Figur. In der Tasche ist sie da schon. */
export class LootLayer {
  private shown: Shown[] = [];
  private waiting: { readonly at: Vec2; readonly textures: string[] } | null = null;
  private lastTarget: Vec2 | null = null;
  private readonly known = new Set<ItemId>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly content: GameContent,
    private readonly snap: (value: number) => number,
    private readonly art: Pick<ArtProvider, "drawLoot">,
    private readonly arrive: (at: Vec2) => void,
  ) {}

  /** Merkt sich die Stücke. Alles aus einem Tier springt zusammen, darum geht es erst im nächsten Bild los. */
  spill(item: ItemId, count: number, at: Vec2): void {
    const texture = this.textureOf(item);
    if (texture === null) return;
    if (this.waiting && (this.waiting.at.x !== at.x || this.waiting.at.y !== at.y)) this.release();
    this.waiting ??= { at, textures: [] };
    this.waiting.textures.push(...Array.from({ length: Math.min(count, MOST) }, () => texture));
  }

  /** `target`: Brust der eigenen Figur. */
  update(seconds: number, target: Vec2, world: World): void {
    const { lastTarget } = this;
    this.lastTarget = target;
    if (lastTarget && Math.hypot(target.x - lastTarget.x, target.y - lastTarget.y) > TELEPORT_DISTANCE) this.clear();
    this.release();
    this.shown = this.shown.filter((shown) => {
      const piece = advanceLoot(shown.piece, seconds, target, (x, y) => world.isSolid(Math.floor(x), Math.floor(y)));
      if (!piece) {
        shown.image.destroy();
        this.arrive(target);
        return false;
      }
      shown.piece = piece;
      shown.image.setPosition(this.snap(piece.position.x * TILE_SIZE), this.snap(piece.position.y * TILE_SIZE));
      return true;
    });
  }

  private release(): void {
    if (!this.waiting) return;
    const { at, textures } = this.waiting;
    this.waiting = null;
    springLoot(at, textures.length).forEach((piece, i) => {
      const image = this.stage.put(this.scene.add.image(0, 0, textures[i] ?? "").setOrigin(0.5, 1), DEPTH.particles + 0.2);
      this.shown.push({ image, piece });
    });
  }

  private clear(): void {
    for (const { image } of this.shown) image.destroy();
    this.shown = [];
    this.waiting = null;
  }

  private textureOf(id: ItemId): string | null {
    const key = `loot-${id}`;
    if (this.known.has(id)) return key;
    const item = this.content.items.find((candidate) => candidate.id === id);
    const image = item && this.art.drawLoot?.(item);
    if (!image) return null;
    addTexture(this.scene.textures, key, image);
    this.known.add(id);
    return key;
  }
}
