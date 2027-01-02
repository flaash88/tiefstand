import { describe, expect, it } from "vitest";
import { TILE_VARIANTS, type PixelImage } from "../../contracts";
import { drawPiece, isBackdrop, isPiece } from "../pieces";
import { clearOfFlotsam } from "./flotsam";

const TILES = ["flotsam-wood", "flotsam-metal", "flotsam-cloth"] as const;
const VARIANTS = Array.from({ length: TILE_VARIANTS }, (_, variant) => variant);
const text = ({ data }: PixelImage) => data.join();
type Pixel = readonly [red: number, green: number, blue: number, x: number, y: number];
const pixelsOf = ({ width, data }: PixelImage): readonly Pixel[] =>
  Array.from({ length: data.length / 4 }, (_, i) => i)
    .filter((i) => data[i * 4 + 3] === 255)
    .map((i) => [data[i * 4] ?? 0, data[i * 4 + 1] ?? 0, data[i * 4 + 2] ?? 0, i % width, Math.floor(i / width)]);
const lightOf = ([red, green, blue]: Pixel) => 0.3 * red + 0.59 * green + 0.11 * blue;
/** Wie hell der Haufen ohne seinen Umriss ist und wie warm seine Farben im Schnitt sind. */
const toneOf = (image: PixelImage) => {
  const pixels = pixelsOf(image).filter((pixel) => lightOf(pixel) > 80);
  const lights = pixels.map(lightOf).toSorted((a, b) => a - b);
  return { light: lights[lights.length >> 1] ?? 0, warmth: pixels.reduce((sum, [red, , blue]) => sum + red - blue, 0) / pixels.length };
};

describe("Treibguthaufen", () => {
  it.each(TILES)("%s ist ein Feld groß, steht am Boden und liegt in jeder Fassung anders, nass und trocken", (tile) => {
    expect([isPiece(tile), clearOfFlotsam(tile), isBackdrop(tile)]).toEqual([true, null, false]);
    const all = [false, true].flatMap((isWet) => VARIANTS.map((variant) => drawPiece(tile, isWet, variant)));
    expect(new Set(all.map(text)).size).toBe(2 * TILE_VARIANTS);
    for (const image of all) {
      expect([image.width, image.height]).toEqual([16, 16]);
      const rows = pixelsOf(image).map(([, , , , y]) => y);
      expect(Math.max(...rows)).toBe(15);
      // Hüfthoch: hoch genug, dass man ihn sieht, niedrig genug, dass man hindurchgeht.
      expect(Math.min(...rows)).toBeLessThanOrEqual(7);
      expect(rows.length).toBeLessThan(200);
    }
  });

  it.each([false, true])("man erkennt an der Farbe, was drin ist, nass: %s", (isWet) => {
    for (const variant of VARIANTS) {
      const [wood, metal, cloth] = TILES.map((tile) => toneOf(drawPiece(tile, isWet, variant))) as [ReturnType<typeof toneOf>, ReturnType<typeof toneOf>, ReturnType<typeof toneOf>];
      expect(wood.warmth).toBeGreaterThan(metal.warmth + 25);
      expect(cloth.light).toBeGreaterThan(Math.max(wood.light, metal.light) + 10);
    }
  });

  it("und am Umriss: Holz ist sperrig, Tuch liegt satt am Boden", () => {
    /** Wie viel von dem Kasten um den Haufen leer bleibt. */
    const gaps = (tile: string, variant: number) => {
      const pixels = pixelsOf(drawPiece(tile, false, variant));
      const [columns, rows] = [pixels.map(([, , , x]) => x), pixels.map(([, , , , y]) => y)];
      return 1 - pixels.length / ((Math.max(...columns) - Math.min(...columns) + 1) * (Math.max(...rows) - Math.min(...rows) + 1));
    };
    const average = (tile: string) => VARIANTS.reduce((sum, variant) => sum + gaps(tile, variant), 0) / VARIANTS.length;
    expect(average("flotsam-wood")).toBeGreaterThan(average("flotsam-cloth") + 0.05);
  });
});
