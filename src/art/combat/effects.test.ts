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

describe.each(["chips", "dust", "splash", "slime", "crust", "flesh"] as const satisfies readonly EffectKind[])("Effekt %s", (kind) => {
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

describe("Treffer, die man auseinanderhält", () => {
  const KINDS = ["crust", "shatter", "flesh", "heavy", "caught", "weak"] as const;
  const framesOf = (kind: EffectKind) => art.drawEffect?.(kind) ?? [];
  /** Durchschnittliche Farbe des ersten Bilds, ohne die dunkle Kontur. */
  const colorOf = ({ data }: PixelImage) => {
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) === 0 || (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0) < 90) continue;
      for (let k = 0; k < 3; k++) sum[k]! += data[i + k] ?? 0;
      sum[3]!++;
    }
    return sum.slice(0, 3).map((value) => value / (sum[3] || 1)) as [number, number, number];
  };
  const inMiddle = (image: PixelImage, radius: number) => {
    let count = 0;
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (Math.hypot(x, y) <= radius && alphaAt(image, image.width / 2 + x, image.height / 2 + y) > 0) count++;
    return count;
  };

  it.each(KINDS)("%s ist nirgends abgeschnitten, nie im Weiß der Gefahr und nach einer halben Sekunde vorbei", (kind) => {
    const frames = framesOf(kind);
    expect(frames.length * 0.06).toBeLessThanOrEqual(0.5);
    for (const { width, height, data } of frames) {
      for (let i = 0; i < width * height; i++) {
        if ((data[i * 4 + 3] ?? 0) === 0) continue;
        const [x, y] = [i % width, Math.floor(i / width)];
        expect(x === 0 || y === 0 || x === width - 1 || y === height - 1).toBe(false);
        expect((data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0)).not.toBe(DANGER);
      }
    }
  });

  it("die Kruste staubt klein und matt, der Bruch fliegt mindestens doppelt so weit", () => {
    const [crust, shatter] = (["crust", "shatter"] as const).map((kind) => Math.max(...framesOf(kind).map((image) => spread(image).right)));
    expect(shatter).toBeGreaterThan((crust ?? 0) * 1.5);
    expect(Math.max(...colorOf(framesOf("crust")[0]!))).toBeLessThan(Math.max(...colorOf(framesOf("shatter")[0]!)));
  });

  it("nur das weiche Tier ist warm gefärbt", () => {
    const warmth = (kind: EffectKind) => ((color) => color[0] - color[2])(colorOf(framesOf(kind)[0]!));
    for (const kind of ["crust", "shatter"] as const) expect(warmth("flesh")).toBeGreaterThan(warmth(kind) * 2);
  });

  it("der schwere Schlag legt sich außen herum und lässt die Mitte frei", () => {
    for (const image of framesOf("heavy")) expect(inMiddle(image, 12)).toBe(0);
    expect(inMiddle(framesOf("crust")[0]!, 11)).toBeGreaterThan(200);
    expect(inMiddle(framesOf("flesh")[0]!, 6)).toBeGreaterThan(80);
  });

  it("der Stern am weichen Tier bleibt klein und kurz, auch bei schnellen Hieben sieht man Tier und Schere", () => {
    const frames = framesOf("flesh");
    expect(frames.length * 0.06).toBeLessThan(0.2);
    for (const image of frames) {
      expect(spread(image).left).toBeLessThanOrEqual(13);
      expect(spread(image).right).toBeLessThanOrEqual(24);
    }
    // Eine Krabbe ist 24 Bildpunkte breit und 13 hoch.
    expect(inMiddle(frames[0]!, 24)).toBeLessThan(24 * 13);
  });

  it("an der Schwachstelle springt um den Treffer eine Schale auf: in der Mitte hohl, am Boden offen, und dem Schlagenden nicht ins Gesicht", () => {
    const frames = framesOf("weak");
    expect(frames.length * 0.06).toBeLessThan(0.3);
    const reach = frames.map(spread);
    for (const [index, image] of frames.entries()) {
      // Der Klatscher passt hinein, und unter den Füßen des Tiers liegt nichts.
      expect(inMiddle(image, 9)).toBe(0);
      for (let y = image.height / 2 + 9; y < image.height; y++) for (let x = 0; x < image.width; x++) expect(alphaAt(image, x, y)).toBe(0);
      expect(reach[index]!.left).toBeLessThanOrEqual(19);
    }
    expect(reach[0]!.right).toBeGreaterThan(12);
    expect(reach.at(-1)!.left).toBe(0);
    expect(reach.at(-1)!.right).toBeGreaterThan(reach[0]!.right);
  });

  it("das Zeichen für die Schwachstelle ist heller und größer als der Klatscher, sonst fiele es daneben nicht auf", () => {
    for (const draw of [art.drawEffect, art.drawEffectLight]) expect(visible(draw!("weak")[0]!)).toBeGreaterThan(visible(draw!("flesh")[0]!));
  });

  it("die Druckwelle läuft hinter dem Tier hinaus: Vor ihm, wo die Figur steht, liegt nur flacher Staub", () => {
    for (const image of framesOf("heavy")) {
      const [middle, ground] = [image.width / 2, image.height / 2];
      let high = 0;
      for (let y = 0; y < ground - 1; y++) for (let x = 0; x < middle; x++) if (alphaAt(image, x, y) > 0) high = Math.max(high, ground - y);
      expect(high).toBeLessThanOrEqual(2);
      expect(spread(image).right).toBeGreaterThan(28);
    }
  });

  it("abgefangen springt alles nach vorn weg, bei der Figur dahinter bleibt es ruhig, und so hell ist sonst kein Treffer", () => {
    const frames = framesOf("caught");
    for (const image of frames.slice(0, 4)) {
      const { left, right } = spread(image);
      expect(right).toBeGreaterThan(24);
      expect(left).toBeLessThan(8);
    }
    const glow = (kind: EffectKind) => visible(art.drawEffectLight?.(kind)[0] ?? frames[0]!);
    for (const kind of ["crust", "flesh", "heavy"] as const) expect(glow("caught")).toBeGreaterThan(glow(kind) * 1.2);
  });

  it.each(KINDS)("%s leuchtet auch nachts, genau dort, wo es am Tag zu sehen ist", (kind) => {
    const [base, light] = [framesOf(kind), art.drawEffectLight?.(kind) ?? []];
    expect(light.map(({ width, height }) => [width, height])).toEqual(base.map(({ width, height }) => [width, height]));
    expect(visible(light[0]!)).toBeGreaterThan(visible(base[0]!) * 0.15);
    expect(visible(light.at(-1)!)).toBe(0);
    const outside = light.flatMap(({ data }, frame) => Array.from(data).filter((alpha, i) => i % 4 === 3 && alpha > 0 && base[frame]?.data[i] === 0));
    expect(outside).toEqual([]);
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
