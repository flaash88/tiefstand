import { describe, expect, it } from "vitest";
import { TILE_SIZE, type PixelImage } from "../../contracts";
import { drawSting } from "./strandedPictures";

/** Wie weit von der Mitte es seitlich reicht, in Pixeln. */
function reachOf({ width, height, data }: PixelImage): number {
  let far = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if ((data[(y * width + x) * 4 + 3] ?? 0) > 0) far = Math.max(far, Math.abs(x - (width - 1) / 2));
  return far;
}

describe("Die Spitzen des nassen Igels", () => {
  it("wachsen nach beiden Seiten und zeigen am weitesten Punkt, wie weit er trifft", () => {
    const reaches = drawSting({ width: 1, height: 1 }, 1.2).map(reachOf);
    expect(reaches).toEqual(reaches.toSorted((a, b) => a - b));
    expect(reaches[0]).toBeLessThan(TILE_SIZE);
    const full = (0.5 + 1.2) * TILE_SIZE;
    expect(Math.abs((reaches.at(-1) ?? 0) - full)).toBeLessThanOrEqual(1.5);
  });
});
