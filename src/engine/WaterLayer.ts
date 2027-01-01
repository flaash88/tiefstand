import type * as Phaser from "phaser";
import { TILE_SIZE, type Atmosphere, type GameState, type TileDef } from "../contracts";
import type { World } from "../core/world";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import type { TileArea } from "./TileLayer";

/** Färbt das Wasser im Bild: Meer, Restseen und den Fels unter dem Meeresspiegel. Trockene Höhlen bleiben frei. */
export class WaterLayer {
  private readonly strips: Phaser.GameObjects.Rectangle[] = [];
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly snap: (value: number) => number,
    private readonly isPiece: (tile: TileDef) => boolean,
  ) {}

  update(area: TileArea, world: World, { water }: GameState, colors: Atmosphere): void {
    this.used = 0;
    const surfaceRow = Math.floor(water.surfaceY);
    const sea = world.sea();
    /** Fels ist unter dem Meeresspiegel überall blau. Eine Wand oder Tür nur, wo auch Wasser an ihr steht, sonst sähe ein trockenes Haus nass aus. */
    const isTinted = (x: number, y: number) => {
      const def = world.defAt(x, y);
      if (!def || !this.isPiece(def)) return world.isSolid(x, y);
      return (def.holdsWater ?? def.solid) && [0, 1].some((side) => world.isWetBehind(x + side, y + 0.5) || world.isWetBehind(x + side - 0.001, y + 0.5));
    };
    /** Becken, die gerade leer oder voll laufen, haben ihre Oberfläche mitten in dieser Reihe. */
    const movingTops = (y: number) => (water.basins ?? []).map(({ surfaceY }) => surfaceY).filter((top) => top !== y && Math.floor(top) === y);
    for (let y = area.top; y <= area.bottom; y++) {
      const inSea = (x: number) => y >= surfaceRow && (sea[world.indexOf(x, y)] === 1 || isTinted(x, y));
      const isPool = (x: number) => !world.isSolid(x, y) && world.isInPool(x, y);
      // Ein Restsee steht auch dann voll, wenn das Meer daneben gerade durch dieselbe Reihe sinkt.
      this.addStrips(area, y, y, (x) => isPool(x) && world.poolTop(x, y) === y, colors);
      for (const top of movingTops(y)) this.addStrips(area, y, top, (x) => isPool(x) && world.poolTop(x, y) === top, colors);
      this.addStrips(area, y, Math.max(y, water.surfaceY), (x) => inSea(x) && !isPool(x), colors);
    }
    for (let i = this.used; i < this.strips.length; i++) this.strips[i]?.setVisible(false);
  }

  /** Fasst nebeneinanderliegende Felder einer Reihe zu einem Streifen zusammen. */
  private addStrips(area: TileArea, y: number, top: number, isFilled: (x: number) => boolean, colors: Atmosphere): void {
    let start = area.left;
    for (let x = area.left; x <= area.right + 1; x++) {
      if (x <= area.right && isFilled(x)) continue;
      if (x > start) this.addStrip(start, x, top, y + 1, colors);
      start = x + 1;
    }
  }

  private addStrip(left: number, right: number, top: number, bottom: number, { water, waterAlpha }: Atmosphere): void {
    let strip = this.strips[this.used];
    if (!strip) {
      strip = this.stage.put(this.scene.add.rectangle(0, 0, 1, 1).setOrigin(0, 0), DEPTH.water);
      this.strips.push(strip);
    }
    this.used++;
    const y = this.stage.hasVeil ? Math.round(top * TILE_SIZE) : this.snap(top * TILE_SIZE);
    strip
      .setVisible(true)
      .setFillStyle(water, waterAlpha)
      .setPosition(left * TILE_SIZE, y)
      .setDisplaySize((right - left) * TILE_SIZE, bottom * TILE_SIZE - y);
  }
}
