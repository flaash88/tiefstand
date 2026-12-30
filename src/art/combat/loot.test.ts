import { describe, expect, it } from "vitest";
import { loadContent } from "../../engine/content";
import type { PixelImage } from "../../contracts";
import { art } from "../index";
import { drawItem } from "../icons";
import { DANGER } from "./beast";
import { LOOT } from "./loot";

const { items, species = [] } = loadContent();
const drops = [...new Set(species.flatMap((def) => def.drops.map(({ item }) => item)))];
const draw = (id: string): PixelImage => art.drawLoot!(items.find((item) => item.id === id)!);
const colorsOf = ({ data }: PixelImage) => Array.from({ length: data.length / 4 }, (_, i) => i * 4).filter((i) => (data[i + 3] ?? 0) > 0).map((i) => [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0] as const);
const brightness = ([r, g, b]: readonly [number, number, number]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

describe("Beute in der Welt", () => {
  it("jedes Stück, das ein Gestrandeter fallen lässt, hat ein eigenes Bild", () => {
    expect(LOOT.toSorted()).toEqual(drops.toSorted());
    expect(new Set(drops.map((id) => draw(id).data.join())).size).toBe(drops.length);
  });

  it.each(drops)("%s trägt außen dunkel und darin hell, damit man es vor Himmel und Nacht sieht", (id) => {
    const tones = colorsOf(draw(id)).map(brightness);
    expect(tones.filter((tone) => tone > 0.85).length).toBeGreaterThan(24);
    expect(tones.filter((tone) => tone < 0.12).length).toBeGreaterThan(24);
    // Größer als in der Tasche, aber kleiner als ein Feld und ein halbes.
    expect(tones.length).toBeGreaterThan(colorsOf(drawItem(items.find((item) => item.id === id)!)).length);
    expect(draw(id).width).toBeLessThanOrEqual(24);
  });

  it.each(drops)("%s steht auf der Unterkante und kommt ohne das Weiß der Gefahr aus", (id) => {
    const { width, height, data } = draw(id);
    expect(Array.from({ length: width }, (_, x) => data[((height - 1) * width + x) * 4 + 3] ?? 0).some((alpha) => alpha > 0)).toBe(true);
    expect(colorsOf(draw(id)).some(([r, g, b]) => r * 65536 + g * 256 + b === DANGER)).toBe(false);
  });

  it("was noch kein eigenes Bild hat, nimmt das aus der Tasche", () => {
    const salt = items.find(({ id }) => id === "salt")!;
    expect(art.drawLoot!(salt)).toEqual(drawItem(salt));
  });
});
