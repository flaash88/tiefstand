import { describe, expect, it } from "vitest";
import { art } from "../art";
import type { PixelImage, PlayerLook } from "../contracts";
import { createFigureLook } from "./figureLook";
import { createSwimming, extentOf } from "./landscape/swimming";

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
  });
  return { look, textures };
}

describe("Bilder einer Figur", () => {
  it("laufen mit und ohne Luft in ihrer eigenen Länge durch", () => {
    const { look, textures } = lookOf({ drawPlayer: draw, landscape: { drawSwimmer: draw } });
    for (const breathless of [false, true]) {
      for (const pictures of [look.standing("swim", breathless), look.lying("level", breathless)]) {
        const shown = Array.from({ length: 7 }, (_, tick) => pictures?.textureAt(tick) ?? "");
        for (const key of shown) expect(textures.has(key)).toBe(true);
        expect(new Set(shown).size).toBe(breathless ? 1 : 3);
      }
    }
    expect(look.standing("swim", true).textureAt(0)).not.toBe(look.standing("swim", false).textureAt(0));
  });

  it("messen den Platz an der Haltung, die zu sehen ist", () => {
    const { look } = lookOf({ drawPlayer: draw, landscape: { drawSwimmer: draw } });
    // Fels ab y = 6. Der Bauch passt gerade noch darüber, der Arm nicht.
    const liesDown = (breathless: boolean) => {
      const extent = look.lying("level", breathless)?.extent ?? extentOf([]);
      const swimmer = { middle: { x: 5, y: 5.5 }, extent, flipped: false, isMoving: true, isHeadOut: false };
      return createSwimming().liesDown("a", swimmer, (_, y) => y >= 6, 1);
    };
    expect(liesDown(false)).toBe(true);
    expect(liesDown(true)).toBe(false);
  });

  it("passen auch bei der echten Grafik zusammen", () => {
    const { look } = lookOf(art);
    for (const heading of ["level", "up", "down"] as const) {
      for (const breathless of [false, true]) {
        const frames = art.landscape?.drawSwimmer(heading, { slot: 1, local: true, breathless }) ?? [];
        expect(look.lying(heading, breathless)?.extent).toEqual(extentOf(frames));
      }
    }
  });

  it("kommen ohne liegende Figur aus", () => {
    const { look } = lookOf({ drawPlayer: draw });
    expect(look.lying("level", true)).toBeNull();
  });
});
