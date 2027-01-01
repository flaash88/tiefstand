import { describe, expect, it } from "vitest";
import type { MapObject, PixelImage } from "../../contracts";
import { loadContent } from "../../engine/content";
import { art } from "../index";
import { NIGHT_SKY, SKY, WATER } from "../stilprobe/palette";

const pickups = loadContent().map.objects.filter((object) => object.kind === "pickup");
const lying = (item: string): MapObject => ({ id: item, kind: "pickup", x: 0, y: 0, contents: { item, count: 1 } });
const colorsOf = ({ data }: PixelImage) => {
  const colors: number[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) colors.push(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
  return colors;
};
const light = (color: number) => 0.3 * (color >> 16) + 0.59 * ((color >> 8) & 255) + 0.11 * (color & 255);

describe("Was in der Welt liegt", () => {
  it.each([...new Set(pickups.map(({ contents }) => contents.item))])("%s ist gemalt, keine einfarbige Kiste", (item) => {
    const image = art.drawObject(lying(item), "default");
    expect(image).not.toBeNull();
    // Die Ersatzkiste hatte zwei Farben: Fläche und Rand.
    expect(new Set(colorsOf(image!)).size).toBeGreaterThan(2);
  });

  it("auch was noch niemand gemalt hat, sieht aus wie in der Tasche", () => {
    expect(new Set(colorsOf(art.drawObject(lying("noch-unbekannt"), "default")!)).size).toBeGreaterThan(2);
  });

  it.each(["rest-place", "pickaxe"])("%s steht auf dem Boden und hebt sich am Tag, bei Nacht und im Wasser ab", (item) => {
    const image = art.drawObject(lying(item), "default")!;
    const { width, height, data } = image;
    // Ganz im Bild: Unten steht es auf, an den anderen Rändern ist nichts abgeschnitten.
    const solid = (x: number, y: number) => (data[(y * width + x) * 4 + 3] ?? 0) > 0;
    expect(Array.from({ length: width }, (_, x) => solid(x, height - 1)).some(Boolean)).toBe(true);
    for (let y = 0; y < height; y++) expect(solid(0, y) || solid(width - 1, y)).toBe(false);
    const colors = colorsOf(image);
    for (const ground of [SKY[5], NIGHT_SKY[2], WATER[3]]) {
      const clear = colors.filter((color) => Math.abs(light(color) - light(ground ?? 0)) > 60).length;
      expect(clear / colors.length).toBeGreaterThan(0.3);
    }
  });
});
