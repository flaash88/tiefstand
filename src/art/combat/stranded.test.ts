import { describe, expect, it } from "vitest";
import type { EffectKind, PixelImage, StrandedLook } from "../../contracts";
import { art } from "../index";
import { DANGER } from "./beast";
import { drawDanger, drawStranded } from "./stranded";

const CALM: StrandedLook = { phase: "idle", moving: false, crust: "whole", wet: false, clinging: false, hurt: false, rescued: false };
const PHASES = ["idle", "announce", "attack", "open", "down"] as const;
const SKINS: readonly Partial<StrandedLook>[] = [{}, { crust: "cracked" }, { crust: "fading" }, { crust: "none" }, { crust: "none", wet: true }, { hurt: true }, { moving: true }, { rescued: true }];
const BEASTS = [
  { name: "Salzkrabbe", behavior: "scuttle", base: CALM },
  { name: "Spuckseestern an der Decke", behavior: "cling", base: { ...CALM, crust: "none", clinging: true } },
  { name: "Spuckseestern am Boden", behavior: "cling", base: { ...CALM, crust: "none" } },
  { name: "Kalkigel", behavior: "roll", base: CALM },
] as const;

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const white = ({ data }: PixelImage) => {
  let found = 0;
  for (let i = 0; i < data.length; i += 4) if ((data[i + 3] ?? 0) > 128 && ((data[i] ?? 0) << 16) + ((data[i + 1] ?? 0) << 8) + (data[i + 2] ?? 0) === DANGER) found++;
  return found;
};
/** Höhe und Breite dessen, was deckt. */
const size = (image: PixelImage) => {
  let [left, right, top, bottom] = [Infinity, 0, Infinity, 0];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) if (alphaAt(image, x, y) === 255) [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  }
  return { width: right - left + 1, height: bottom - top + 1 };
};
const row = (image: PixelImage, y: number) => Array.from({ length: image.width }, (_, x) => alphaAt(image, x, y));
const column = (image: PixelImage, x: number) => Array.from({ length: image.height }, (_, y) => alphaAt(image, x, y));

describe.each(BEASTS)("$name", ({ behavior, base }) => {
  const beast = { behavior };
  const draw = (look: Partial<StrandedLook>) => drawStranded(beast, { ...base, ...look });
  const glow = (look: Partial<StrandedLook>) => drawDanger(beast, { ...base, ...look });

  it("jeder Zustand ist gemalt, alle Bilder gleich groß, nur an der Fläche berühren sie den Rand", () => {
    const sizes = new Set<string>();
    for (const phase of PHASES) {
      for (const skin of SKINS) {
        const frames = draw({ phase, ...skin });
        expect(frames.length).toBeGreaterThanOrEqual(4);
        for (const image of [...frames, ...glow({ phase, ...skin })]) {
          sizes.add(`${image.width}x${image.height}`);
          const free = base.clinging ? image.height - 1 : 0;
          expect(Math.max(...row(image, free), ...column(image, 0), ...column(image, image.width - 1))).toBe(0);
        }
        for (const image of frames) expect(row(image, base.clinging ? 0 : image.height - 1).some((alpha) => alpha === 255)).toBe(true);
      }
    }
    expect(sizes.size).toBe(1);
  });

  it("Gefahr leuchtet nur bei Ankündigung und Angriff, Bild für Bild passend, und nie bei Geretteten", () => {
    for (const skin of SKINS) {
      for (const phase of ["idle", "open", "down"] as const) expect(glow({ phase, ...skin })).toEqual([]);
      for (const phase of PHASES) for (const image of draw({ phase, ...skin })) expect(white(image)).toBe(0);
      if (skin.rescued) continue;
      for (const phase of ["announce", "attack"] as const) {
        const glowing = glow({ phase, ...skin });
        expect(glowing.length).toBe(draw({ phase, ...skin }).length);
        for (const image of glowing) expect(white(image)).toBeGreaterThan(20);
      }
    }
    expect(glow({ phase: "announce", rescued: true })).toEqual([]);
  });

  it("die Ankündigung erkennt man an der Haltung: Nach einem Viertel der Zeit ist sie viel höher als die Ruhe", () => {
    const highest = Math.max(...[...draw({}), ...draw({ moving: true })].map((image) => size(image).height));
    const frames = draw({ phase: "announce" });
    for (const image of frames.slice(Math.ceil(frames.length / 4))) expect(size(image).height).toBeGreaterThan(highest * 1.3);
  });

  it("Zustände unterscheiden sich, gleiche Eingabe gibt gleiche Pixel", () => {
    const first = (look: Partial<StrandedLook>) => String(draw(look)[0]?.data);
    const skins = behavior === "cling" ? [{ wet: true }, { hurt: true }, { rescued: true }] : SKINS.slice(1);
    // Beim Gehen ist das erste Bild manchmal die Ruhe selbst, darum zählt dort das dritte.
    const drawn = [...PHASES.map((phase) => first({ phase })), ...skins.filter((skin) => !("moving" in skin)).map(first), String(draw({ moving: true })[2]?.data)];
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(first({})).toBe(first({}));
  });
});

it("wer noch kein Bild hat, bekommt von der Engine einen Umriss", () => {
  expect(drawStranded({ behavior: "x" as "roll" }, CALM)).toEqual([]);
});

describe("Effekte und Geschosse", () => {
  it("jeder Effekt ist im ersten Bild schon voll da, wird dann weniger und dauert höchstens eine Drittelsekunde", () => {
    const visible = ({ data }: PixelImage) => { let sum = 0; for (let i = 3; i < data.length; i += 4) sum += data[i] ?? 0; return sum; };
    for (const kind of ["chips", "dust", "splash", "slime"] as const satisfies readonly EffectKind[]) {
      const frames = art.drawEffect?.(kind) ?? [];
      expect(frames.length * 0.06).toBeLessThanOrEqual(0.34);
      const amounts = frames.map(visible);
      expect(amounts[0]).toBeGreaterThan(Math.max(...amounts) * 0.6);
      expect(amounts.at(-1)).toBeLessThan(Math.max(...amounts) * 0.6);
      expect(Math.min(...amounts)).toBeGreaterThan(0);
      for (const image of frames) {
        expect(white(image)).toBe(0);
        expect(Math.max(...row(image, 0), ...row(image, image.height - 1), ...column(image, 0), ...column(image, image.width - 1))).toBe(0);
      }
    }
  });

  it("Spucke und Harpune fliegen nach rechts: hinten schmal, vorn die Spitze", () => {
    const spit = art.drawProjectile?.("spit");
    const harpoon = art.drawProjectile?.("harpoon");
    if (!spit || !harpoon) throw new Error("Geschoss fehlt");
    const share = (image: PixelImage, from: number, to: number) => Array.from({ length: to - from }, (_, i) => column(image, from + i).filter((alpha) => alpha === 255).length).reduce((a, b) => a + b, 0);
    for (const image of [spit, harpoon]) expect(share(image, image.width / 2 + 0.5 * (image.width % 2), image.width)).toBeGreaterThan(share(image, 0, Math.floor(image.width / 2)));
    expect(harpoon.width).toBeGreaterThan(spit.width * 2);
  });
});

describe("Bernstein gehört dem Menschen", () => {
  it.each(BEASTS)("$name hat ihn in keinem Zustand, auch getroffen nicht", ({ behavior, base }) => {
    for (const phase of PHASES) {
      for (const skin of [...SKINS, { crust: "none", wet: true, hurt: true }] as const) {
        for (const { data } of drawStranded({ behavior }, { ...base, ...skin, phase })) {
          let amber = 0;
          for (let i = 0; i < data.length; i += 4) {
            const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
            const hue = (60 * (green - blue)) / Math.max(1, red - blue);
            // Kräftig, hell und zwischen Rot und Gelb. Haut liegt bei 20 Grad, Bernstein bei 35.
            if ((data[i + 3] ?? 0) > 200 && red > 170 && red >= green && green >= blue && (red - blue) / red > 0.4 && hue > 23 && hue < 48) amber++;
          }
          expect(amber).toBeLessThan(6);
        }
      }
    }
  });
});
