import { describe, expect, it } from "vitest";
import type { EffectKind, PixelImage } from "../../contracts";
import { art } from "../index";
import { DANGER } from "./beast";

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const visible = ({ data }: PixelImage) => Array.from(data).filter((_, i) => i % 4 === 3).reduce((sum, alpha) => sum + alpha, 0);
/** Wie weit vor, hinter, über und unter der Mitte etwas zu sehen ist. */
const spread = (image: PixelImage) => {
  let [left, right] = [0, 0];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) if (alphaAt(image, x, y) > 0) [left, right] = [Math.max(left, image.width / 2 - x), Math.max(right, x - image.width / 2)];
  }
  return { left, right };
};

describe.each(["chips", "dust", "splash", "slime"] as const satisfies readonly EffectKind[])("Effekt %s", (kind) => {
  const frames = art.drawEffect?.(kind) ?? [];

  it("ist im ersten Bild schon voll da und auseinander, denn genau dieses steht beim Anhalten still", () => {
    const amounts = frames.map(visible);
    expect(amounts[0]).toBeGreaterThan(Math.max(...amounts) * 0.6);
    const { left, right } = spread(frames[0]!);
    expect(left + right).toBeGreaterThan(16);
  });

  it("wird schnell weniger und ist nach einer Drittelsekunde vorbei, damit nichts den nächsten Angriff verdeckt", () => {
    const amounts = frames.map(visible);
    expect(frames.length * 0.06).toBeLessThanOrEqual(0.34);
    expect(amounts.at(-1)).toBeLessThan(Math.max(...amounts) * 0.5);
    expect(Math.min(...amounts)).toBeGreaterThan(0);
  });

  it("ist nirgends abgeschnitten und nie im Weiß der Gefahr", () => {
    for (const image of frames) {
      const { width, height, data } = image;
      let [onEdge, dangerous] = [0, 0];
      for (let i = 0; i < width * height; i++) {
        if ((data[i * 4 + 3] ?? 0) === 0) continue;
        const [x, y] = [i % width, Math.floor(i / width)];
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) onEdge++;
        if ((data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0) === DANGER) dangerous++;
      }
      expect([onEdge, dangerous]).toEqual([0, 0]);
    }
  });
});
