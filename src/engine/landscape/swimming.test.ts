import { describe, expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { createSwimming, extentOf, headingOf } from "./swimming";

function image(width: number, height: number, drawn: (x: number, y: number) => boolean): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) if (drawn(i % width, Math.floor(i / width))) data[i * 4 + 3] = 255;
  return { width, height, data };
}

describe("Schwimmrichtung", () => {
  it("richtet sich nach der Bewegung, im Zweifel waagrecht", () => {
    expect(headingOf({ x: 4, y: 0 })).toBe("level");
    expect(headingOf({ x: 0, y: 0.5 })).toBe("level");
    expect(headingOf({ x: 0, y: 4 })).toBe("down");
    expect(headingOf({ x: 1, y: -4 })).toBe("up");
    expect(headingOf({ x: 3, y: 3 })).toBe("level");
  });
});

describe("Platz für die liegende Figur", () => {
  it("wird am Umriss über alle Einzelbilder gemessen, von der Bildmitte aus in Feldern", () => {
    const frames = [image(48, 32, (x, y) => x >= 4 && x < 40 && y === 16), image(48, 32, (x, y) => x === 24 && y >= 8 && y < 24)];
    expect(extentOf(frames)).toEqual({ left: -20 / 16, right: 1, top: -0.5, bottom: 0.5 });
  });

  const extent = { left: -1, right: 1.5, top: -0.5, bottom: 0.5 };
  /** Fels ab x = 6. */
  const isSolid = (x: number) => x >= 6;
  const swimmer = (x: number, change = {}) => ({ middle: { x, y: 5 }, extent, flipped: false, isMoving: true, isHeadOut: false, ...change });

  it("reicht an Wänden nicht, dann richtet sich die Figur sofort auf", () => {
    const swimming = createSwimming();
    expect(swimming.liesDown("a", swimmer(3), isSolid, 1)).toBe(true);
    expect(swimming.liesDown("a", swimmer(5.4), isSolid, 0.016)).toBe(false);
    // Gespiegelt zeigt das kurze Ende zur Wand.
    expect(createSwimming().liesDown("a", swimmer(4.9, { flipped: true }), isSolid, 1)).toBe(true);
  });

  it("legt sich erst nach kurzer Zeit wieder hin, damit nichts zappelt", () => {
    const swimming = createSwimming();
    swimming.liesDown("a", swimmer(5.4), isSolid, 0.016);
    expect(swimming.liesDown("a", swimmer(3), isSolid, 0.1)).toBe(false);
    expect(swimming.liesDown("a", swimmer(3), isSolid, 0.2)).toBe(true);
    // Jede Figur für sich.
    expect(swimming.liesDown("b", swimmer(5.4), isSolid, 0.1)).toBe(false);
    expect(swimming.liesDown("a", swimmer(3), isSolid, 0.1)).toBe(true);
  });

  it("steht aufrecht, wer an der Oberfläche wartet", () => {
    const swimming = createSwimming();
    expect(swimming.liesDown("a", swimmer(3, { isHeadOut: true, isMoving: false }), isSolid, 1)).toBe(false);
    expect(swimming.liesDown("a", swimmer(3, { isHeadOut: true }), isSolid, 1)).toBe(true);
    expect(swimming.liesDown("a", swimmer(3, { isMoving: false }), isSolid, 1)).toBe(true);
  });
});
