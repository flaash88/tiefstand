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

describe("Leuchtbild zum Treffer", () => {
  const base = art.drawEffect?.("chips") ?? [];
  const light = art.drawEffectLight?.("chips") ?? [];

  it("passt Bild für Bild genau auf den Effekt, bei Tag ändert es also nichts", () => {
    expect(light.map(({ width, height }) => [width, height])).toEqual(base.map(({ width, height }) => [width, height]));
    for (const [frame, { data }] of light.entries()) {
      const differs = Array.from({ length: data.length / 4 }, (_, i) => i * 4).filter((i) => (data[i + 3] ?? 0) > 0 && [0, 1, 2, 3].some((k) => data[i + k] !== base[frame]?.data[i + k]));
      expect(differs).toEqual([]);
    }
  });

  it("zeigt nur den Stern: hell, warm und nach zwei Bildern vorbei, damit ihn niemand für Gefahr hält", () => {
    expect(light.map((image) => visible(image) > 0)).toEqual([true, true, false, false, false]);
    for (const { data } of light) {
      for (let i = 0; i < data.length; i += 4) {
        if ((data[i + 3] ?? 0) === 0) continue;
        expect(Math.min(data[i] ?? 0, data[i + 1] ?? 0)).toBeGreaterThan(235);
        expect((data[i] ?? 0) - (data[i + 2] ?? 0)).toBeGreaterThan(20);
      }
    }
  });

  it("Staub, Wasser und Schleim strahlen nicht", () => {
    for (const kind of ["dust", "splash", "slime"] as const) expect(art.drawEffectLight?.(kind)).toEqual([]);
  });
});

describe("Mürber Kalk zerbricht", () => {
  const frames = art.drawEffect?.("crumble") ?? [];

  it("beginnt als Feld voller Trümmer und fliegt weit auseinander", () => {
    const [first, later] = [spread(frames[0]!), spread(frames[5]!)];
    expect(first.left + first.right).toBeGreaterThan(16);
    expect(first.left + first.right).toBeLessThan(40);
    expect(later.left + later.right).toBeGreaterThan(50);
  });

  it("dauert knapp eine Sekunde, wird am Ende dünn und strahlt nicht", () => {
    expect(frames.length * 0.06).toBeGreaterThan(0.8);
    expect(frames.length * 0.06).toBeLessThan(1.1);
    const amounts = frames.map(visible);
    expect(amounts.at(-1)).toBeLessThan(Math.max(...amounts) * 0.4);
    expect(art.drawEffectLight?.("crumble")).toEqual([]);
  });

  it("ist eine Wolke, durch die man hindurchsieht, mit festen Trümmern darin", () => {
    const { data } = frames[5]!;
    const alphas = Array.from(data).filter((alpha, i) => i % 4 === 3 && alpha > 0);
    const solid = alphas.filter((alpha) => alpha === 255).length;
    expect(solid).toBeGreaterThan(80);
    expect(alphas.length - solid).toBeGreaterThan(solid);
  });

  it("ist oben und seitlich nirgends abgeschnitten und nie im Weiß der Gefahr", () => {
    for (const { width, height, data } of frames) {
      let [onEdge, dangerous] = [0, 0];
      for (let i = 0; i < width * height; i++) {
        if ((data[i * 4 + 3] ?? 0) === 0) continue;
        if (i < width || i % width === 0 || i % width === width - 1 || i >= width * (height - 1)) onEdge++;
        if ((data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0) === DANGER) dangerous++;
      }
      expect([onEdge, dangerous]).toEqual([0, 0]);
    }
  });
});
