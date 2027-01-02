import { describe, expect, it } from "vitest";
import { art } from "../art";
import type { PixelImage, PlayerLook } from "../contracts";
import { createFigureLook } from "./figureLook";
import { extentOf, hasRoom } from "./landscape/swimming";

/** Ein liegender Balken, von der Bildmitte aus so weit nach unten wie angegeben. */
function bar(bottom: number): PixelImage {
  const data = new Uint8ClampedArray(48 * 32 * 4);
  for (let y = 10; y < 16 + bottom; y++) for (let x = 4; x < 44; x++) data[(y * 48 + x) * 4 + 3] = 255;
  return { width: 48, height: 32, data };
}

/** Mit Luft drei Einzelbilder, ohne ein Standbild, dessen Arm drei Bildpunkte tiefer reicht. */
const draw = (_: unknown, { breathless }: PlayerLook) => (breathless ? [bar(12)] : [bar(9), bar(9), bar(9)]);

function lookOf(drawn: Parameters<typeof createFigureLook>[0]) {
  const textures = new Map<string, PixelImage>();
  const look = createFigureLook(drawn, { slot: 1, local: true }, (key, image) => {
    expect(textures.has(key)).toBe(false);
    textures.set(key, image);
  }, (key) => textures.delete(key));
  return { look, textures };
}

describe("Bilder einer Figur", () => {
  it("laufen mit und ohne Luft in ihrer eigenen Länge durch", () => {
    const { look, textures } = lookOf({ drawPlayer: draw, landscape: { drawSwimmer: draw } });
    for (const breathless of [false, true]) {
      for (const pictures of [look.standing("swim", { breathless }), look.lying("level", { breathless })]) {
        const shown = Array.from({ length: 7 }, (_, tick) => pictures?.textureAt(tick) ?? "");
        for (const key of shown) expect(textures.has(key)).toBe(true);
        expect(new Set(shown).size).toBe(breathless ? 1 : 3);
      }
    }
    expect(look.standing("swim", { breathless: true }).textureAt(0)).not.toBe(look.standing("swim", {}).textureAt(0));
  });

  it("messen den Platz an der Haltung, die zu sehen ist", () => {
    const { look } = lookOf({ drawPlayer: draw, landscape: { drawSwimmer: draw } });
    // Fels ab y = 6. Der Bauch passt gerade noch darüber, der Arm nicht.
    const fits = (breathless: boolean) => {
      const extent = look.extentOf("level", breathless) ?? extentOf([]);
      return hasRoom({ middle: { x: 5, y: 5.5 }, extent, flipped: false }, (_, y) => y >= 6);
    };
    expect(fits(false)).toBe(true);
    expect(fits(true)).toBe(false);
  });

  it("passen auch bei der echten Grafik zusammen", () => {
    const { look } = lookOf(art);
    for (const heading of ["level", "up", "down"] as const) {
      for (const breathless of [false, true]) {
        const frames = art.landscape?.drawSwimmer(heading, { slot: 1, local: true, breathless }) ?? [];
        expect(look.extentOf(heading, breathless)).toEqual(extentOf(frames));
      }
    }
  });

  it("laufen zwischen liegend und aufrecht vor und zurück, für jede Richtung und Luft eigene", () => {
    const { look, textures } = lookOf(art);
    expect(look.turnSeconds).toBeCloseTo(0.15, 2);
    const rows = (["level", "up", "down"] as const).flatMap((heading) =>
      [false, true].map((breathless) => [0, 0.21, 0.5, 0.79, 0.99, 1].map((progress) => look.turning(heading, breathless ? { breathless } : {}, progress))),
    );
    for (const [first, second, third, fourth, fifth, last] of rows) {
      expect(new Set([first, second, third, fourth, fifth]).size).toBe(5);
      expect(last).toBe(fifth);
    }
    expect(new Set(rows.flat()).size).toBe(30);
    for (const key of rows.flat()) expect(textures.has(key)).toBe(true);
    expect(lookOf({ drawPlayer: draw, landscape: { drawSwimmer: draw } }).look.turnSeconds).toBe(0);
  });

  it("kommen ohne liegende Figur aus", () => {
    const { look } = lookOf({ drawPlayer: draw });
    expect(look.lying("level", {})).toBeNull();
    expect(look.extentOf("level", false)).toBeNull();
  });

  it("entstehen mit Waffe erst, wenn man sie braucht, und dann nur einmal", () => {
    const { look, textures } = lookOf(art);
    const before = textures.size;
    const guise = { holds: "boat-hook", action: { kind: "attack", weapon: "boat-hook", heavy: false, phase: "strike", aim: "level" } } as const;
    const pictures = look.standing("idle", guise);
    expect(textures.size).toBe(before + pictures.count);
    expect(look.standing("idle", { ...guise })).toBe(pictures);
    expect(textures.has(pictures.textureAt(0))).toBe(true);
  });

  it("entstehen vorgemerkt eine Haltung nach der anderen, das Dringende zuerst", () => {
    const { look, textures } = lookOf(art);
    const soon = [{ pose: "run", guise: { holds: "harpoon" } }, { pose: "idle", guise: {} }, { pose: "idle", guise: { holds: "harpoon" } }] as const;
    look.prepare(soon);
    const added = () => {
      const before = new Set(textures.keys());
      look.paintNext();
      return [...textures.keys()].find((key) => !before.has(key));
    };
    expect(added()).toBe(look.standing("run", { holds: "harpoon" }).textureAt(0));
    // Ohne Waffe stand sie von Anfang an da.
    expect(added()).toBe(look.standing("idle", { holds: "harpoon" }).textureAt(0));
    for (let i = 0; i < 200; i++) look.paintNext();
    expect(look.paintNext()).toBe(false);
    const { size } = textures;
    look.lying("up", { gaze: "back" });
    look.turning("down", { gaze: "up" }, 0.5);
    expect(textures.size).toBe(size);
  });

  it("vergessen, was nur für das vorige Ding vorgemerkt war", () => {
    const { look, textures } = lookOf(art);
    look.prepare([{ pose: "run", guise: { holds: "harpoon" } }]);
    look.prepare([{ pose: "run", guise: { holds: "boat-hook" } }]);
    for (let i = 0; i < 200; i++) look.paintNext();
    const keys = [...textures.keys()];
    expect([keys.some((key) => key.includes("harpoon")), keys.some((key) => key.includes("boat-hook"))]).toEqual([false, true]);
  });

  describe("mit Kleidung", () => {
    const wears = { head: "sailcloth-cap", chest: "sailcloth-jacket" };

    it("sind nach dem Umziehen nie die alten, trocken wie nass", () => {
      const { look } = lookOf(art);
      const guises = [{}, { wears }, { wears: { head: "sailcloth-cap" } }, { wears: { chest: "sailcloth-jacket" } }, { wears, soaked: true }];
      expect(new Set(guises.map((guise) => look.standing("run", guise).textureAt(0))).size).toBe(guises.length);
      expect(new Set(guises.map((guise) => look.lying("level", guise)?.textureAt(0))).size).toBe(guises.length);
      expect(new Set(guises.map((guise) => look.turning("up", guise, 0.5))).size).toBe(guises.length);
    });

    it("sind mit Laterne, Tasche und Beschlag andere, auch im Liegen", () => {
      const { look } = lookOf(art);
      const guises = [{}, { wears }, { wears: { ...wears, light: "belt-lantern" } }, { wears, bag: "sea-bag" }, { bag: "sea-bag" }, { bag: "sea-bag", soaked: true }];
      expect(new Set(guises.map((guise) => look.standing("run", guise).textureAt(0))).size).toBe(guises.length);
      expect(new Set(guises.slice(0, 5).map((guise) => look.lying("level", guise)?.textureAt(0))).size).toBe(5);
      const pieces = [undefined, { upgrades: 1 }, { upgrades: 2 }, { isFine: true }, { upgrades: 1, isFine: true }];
      expect(new Set(pieces.map((piece) => look.standing("run", { holds: "boat-hook", ...(piece && { piece }) }).textureAt(0))).size).toBe(pieces.length);
    });

    it("machen auch Platz, wenn nur die Tasche wechselt", () => {
      const { look, textures } = lookOf(art);
      const bare = textures.size;
      look.standing("run", { bag: "sea-bag" });
      look.keepOnly({ bag: "sea-bag" });
      expect(textures.size).toBeGreaterThan(bare);
      look.keepOnly({});
      expect(textures.size).toBe(bare);
    });

    it("entstehen vorgemerkt auch fürs Schwimmen in jeder Lage", () => {
      const { look, textures } = lookOf(art);
      look.prepare([{ pose: "swim", guise: { wears, gaze: "up" } }]);
      for (let i = 0; i < 7; i++) look.paintNext();
      const { size } = textures;
      look.standing("swim", { wears, gaze: "up" });
      for (const heading of ["level", "up", "down"] as const) {
        look.lying(heading, { wears, gaze: "up" });
        look.turning(heading, { wears, gaze: "up" }, 0.5);
      }
      expect(textures.size).toBe(size);
    });

    it("machen Platz, sobald man etwas anderes trägt, und entstehen dann neu", () => {
      const { look, textures } = lookOf(art);
      const bare = textures.size;
      const old = look.standing("run", { wears, soaked: true });
      const next = { wears: { chest: "sailcloth-jacket" } };
      look.prepare([{ pose: "run", guise: next }]);
      look.paintNext();
      look.keepOnly(next);
      expect(textures.has(old.textureAt(0))).toBe(false);
      expect(textures.size).toBe(bare + look.standing("run", next).count);
      expect(textures.has(look.standing("run", { wears, soaked: true }).textureAt(0))).toBe(true);
      look.keepOnly({});
      expect(textures.size).toBe(bare);
    });
  });
});
