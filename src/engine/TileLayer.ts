import type * as Phaser from "phaser";
import { TILE_SIZE, TILE_VARIANTS, type GameState, type TileDef } from "../contracts";
import type { World } from "../core/world";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import { TILE_TEXTURE, tileFrame } from "./textures";

/** Ausschnitt in Feldern, beide Enden eingeschlossen. */
export interface TileArea {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Felder, die schon anders gezeichnet werden. `changes` zählt hoch, sobald es andere sind. */
export interface Cover {
  readonly changes: number;
  covers(x: number, y: number, world: World): boolean;
}

/** Welche Fassung der Kachel hier liegt, auch links von 0 und über 0. */
const variantAt = (x: number, y: number) => (((x * 7 + y * 13) % TILE_VARIANTS) + TILE_VARIANTS) % TILE_VARIANTS;

/** Zeichnet nur die Kacheln im Bild. Bilder, die hinausrutschen, werden auf der anderen Seite wiederverwendet. */
export class TileLayer {
  private readonly shown = new Map<number, Phaser.GameObjects.Image>();
  private readonly spare: Phaser.GameObjects.Image[] = [];
  private drawn = "";
  private drawnChanges: GameState["tileChanges"] | null = null;
  private drawnPools: GameState["water"]["pools"] | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly cover: Cover | null = null,
    private readonly isBackdrop: (tile: TileDef) => boolean = () => false,
  ) {}

  update(area: TileArea, world: World, { water, tileChanges }: GameState): void {
    const firstWetRow = Math.ceil(water.surfaceY);
    const wanted = [area.left, area.top, area.right, area.bottom, firstWetRow, this.cover?.changes].join();
    if (wanted === this.drawn && tileChanges === this.drawnChanges && water.pools === this.drawnPools) return;
    this.drawn = wanted;
    this.drawnChanges = tileChanges;
    this.drawnPools = water.pools;

    for (const [index, image] of this.shown) {
      const { x, y } = world.tileOf(index);
      const visible = x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
      if (!visible || world.tileAt(x, y) === null || this.cover?.covers(x, y, world)) this.release(index, image);
    }
    for (let y = area.top; y <= area.bottom; y++) {
      for (let x = area.left; x <= area.right; x++) {
        const tile = world.tileAt(x, y);
        if (tile === null || this.cover?.covers(x, y, world)) continue;
        const image = this.imageAt(world.indexOf(x, y));
        const wet = world.isInPool(x, y) || (world.isSolid(x, y) ? y >= firstWetRow : world.isWet(x, y));
        const def = world.defAt(x, y);
        const depth = def && this.isBackdrop(def) ? DEPTH.backdrop : DEPTH.tiles;
        if (image.depth !== depth) image.setDepth(depth);
        image.setPosition(x * TILE_SIZE, y * TILE_SIZE).setFrame(tileFrame(tile, wet, variantAt(x, y)));
      }
    }
  }

  private imageAt(index: number): Phaser.GameObjects.Image {
    const known = this.shown.get(index);
    if (known) return known;
    const image = this.spare.pop() ?? this.stage.put(this.scene.add.image(0, 0, TILE_TEXTURE).setOrigin(0, 0), DEPTH.tiles);
    image.setVisible(true);
    this.shown.set(index, image);
    return image;
  }

  private release(index: number, image: Phaser.GameObjects.Image): void {
    this.shown.delete(index);
    this.spare.push(image.setVisible(false));
  }
}
