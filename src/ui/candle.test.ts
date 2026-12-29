import { describe, expect, it } from "vitest";
import { drawCandle, type CandleLook } from "./candle";

const look = (change: Partial<CandleLook>): CandleLook => ({ health: 100, coming: 0, max: 100, isLow: false, isOut: false, before: 0, frame: 0, ...change });
/** Oberste Zeile, in der die Flamme bernsteinfarben brennt. */
const flameAt = (change: Partial<CandleLook>) => {
  const { data, width } = drawCandle(look(change));
  for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 179) return Math.floor(i / 4 / width);
  return null;
};

describe("Kerze", () => {
  it("brennt mit weniger Leben tiefer und geht erst bei 0 aus", () => {
    const heights = [100, 75, 50, 10].map((health) => flameAt({ health, isLow: health < 25 }) ?? -1);
    expect(heights).toEqual(heights.toSorted((a, b) => a - b));
    expect(new Set(heights).size).toBe(4);
    expect(flameAt({ health: 1, isLow: true })).not.toBeNull();
    expect(flameAt({ health: 0, isOut: true })).toBeNull();
  });

  it("wird mit mehr Leben höher, nicht enger geteilt", () => {
    expect(drawCandle(look({ max: 150, health: 150 })).height).toBeGreaterThan(drawCandle(look({})).height);
  });
});
