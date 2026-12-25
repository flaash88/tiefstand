import { describe, expect, it } from "vitest";
import type { SceneryDef } from "../../contracts";
import { isSceneryShown, placeScenery } from "./scenery";

const def = (change: Partial<SceneryDef> = {}): SceneryDef => ({ id: "k", x: 3.5, y: 8, place: "behindFigures", ...change });

describe("Kulissen", () => {
  it("stehen fest, schwimmen auf dem Meer oder pendeln um ihre Stelle", () => {
    expect(placeScenery(def(), 11, 5)).toEqual({ x: 3.5, y: 8 });
    expect(placeScenery(def({ y: 0.5, floats: true }), 14.25, 5)).toEqual({ x: 3.5, y: 14.75 });
    const sway = { x: 1, y: 0.5, seconds: 4 };
    const spots = [0, 1, 2, 3, 4].map((seconds) => placeScenery(def({ sway }), 11, seconds));
    expect(Math.max(...spots.map(({ x }) => x))).toBeCloseTo(4.5);
    expect(Math.min(...spots.map(({ x }) => x))).toBeCloseTo(2.5);
    expect(spots.every(({ y }) => y >= 7.5 && y <= 8.5)).toBe(true);
    expect(spots[4]?.x).toBeCloseTo(spots[0]?.x ?? NaN);
  });

  it("zeigen sich auf Wunsch nur im Nassen oder nur im Trockenen", () => {
    // Die Unterkante liegt auf der Feldgrenze, gemeint ist das Feld darüber.
    const world = { isWet: (x: number, y: number) => x === 3 && y === 7 };
    expect(isSceneryShown(def(), world)).toBe(true);
    expect(isSceneryShown(def({ only: "wet" }), world)).toBe(true);
    expect(isSceneryShown(def({ only: "dry" }), world)).toBe(false);
    expect(isSceneryShown(def({ only: "dry", x: 5 }), world)).toBe(true);
  });
});
