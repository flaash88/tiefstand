import { expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { drawPillar, drawRock, drawStump, drawWarning } from "./stones";

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const spanOf = (image: PixelImage, y: number) => Array.from({ length: image.width }, (_, x) => alphaAt(image, x, y)).filter((alpha) => alpha > 0).length;

it("eine Säule reicht von der Decke bis zum Boden und ist oben und unten breiter", () => {
  const pillar = drawPillar(160, 3);
  expect(pillar.height).toBe(160);
  for (let y = 0; y < 160; y++) expect(spanOf(pillar, y)).toBeGreaterThan(8);
  expect(spanOf(pillar, 0)).toBeGreaterThan(spanOf(pillar, 80));
  expect(spanOf(pillar, 159)).toBeGreaterThan(spanOf(pillar, 80));
});

it("jede Säule sieht anders aus, aber immer gleich", () => {
  expect(drawPillar(160, 3).data).toEqual(drawPillar(160, 3).data);
  const outlines = [1, 2, 3, 4, 5].map((seed) => {
    const pillar = drawPillar(160, seed);
    return Array.from({ length: 160 }, (_, y) => spanOf(pillar, y));
  });
  for (const [i, first] of outlines.entries()) {
    for (const second of outlines.slice(i + 1)) {
      const apart = first.reduce((sum, width, y) => sum + Math.abs(width - (second[y] ?? 0)), 0) / 160;
      expect(apart).toBeGreaterThan(1.5);
    }
  }
});

it("von einer gebrochenen bleibt ein Stumpf in derselben Breite", () => {
  const [stump, pillar] = [drawStump(3), drawPillar(160, 3)];
  expect(stump.width).toBe(pillar.width);
  expect(stump.height).toBeLessThan(20);
  expect(spanOf(stump, stump.height - 1)).toBe(spanOf(pillar, 159));
});

it("der Stein und die Warnung am Boden tragen das kalte Weiß der Gefahr", () => {
  for (const image of [drawRock(1), drawWarning(20)]) {
    const colors = Array.from({ length: image.data.length / 4 }, (_, i) => image.data.slice(i * 4, i * 4 + 4)).filter((pixel) => (pixel[3] ?? 0) > 0);
    expect(colors.some(([red = 0, , blue = 0]) => red > 0xe0 && blue > 0xf0)).toBe(true);
  }
  expect(drawWarning(20).width).toBeGreaterThanOrEqual(20);
});

it("kein Bild außer Stein und Warnung leuchtet, sonst suchte man dort die Gefahr", () => {
  for (const image of [drawPillar(160, 2), drawStump(2)]) {
    for (let i = 0; i < image.data.length; i += 4) expect((image.data[i] ?? 0) > 0xf0 && (image.data[i + 2] ?? 0) > 0xf8).toBe(false);
  }
});

it("Steine haben Kanten, keine zwei sind gleich", () => {
  const rocks = [0, 1, 2].map((seed) => String(drawRock(seed).data));
  expect(new Set(rocks).size).toBe(3);
});

it("die Warnung am Boden hebt sich auch vom hellen Himmel ab", () => {
  const { width, height, data } = drawWarning(20);
  const middle = Array.from({ length: height }, (_, y) => data.slice((y * width + (width >> 1)) * 4, (y * width + (width >> 1)) * 4 + 4));
  const isDark = ([red = 255, , , alpha = 0]: Uint8ClampedArray) => red < 0x40 && alpha > 200;
  const isBright = ([red = 0, , , alpha = 0]: Uint8ClampedArray) => red > 0xe0 && alpha > 200;
  expect(middle.map((pixel) => (isDark(pixel) ? "dunkel" : isBright(pixel) ? "hell" : "leer"))).toEqual(["dunkel", "hell", "hell"]);
});
