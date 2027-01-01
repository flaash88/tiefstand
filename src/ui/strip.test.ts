import { describe, expect, it } from "vitest";
import { howManyFit, latestFirst } from "./strip";

/** Lauter gleich breite Schilder, `perRow` in einer Reihe, jede Reihe 32 hoch. */
const top = (index: number, perRow: number) => Math.floor(index / perRow) * 32;
const fit = (count: number, perRow: number) =>
  howManyFit(Array.from({ length: count }, (_, index) => top(index, perRow)), (shown) => top(shown, perRow));

describe("Materialleiste", () => {
  it("zeigt zuletzt Verändertes zuerst", () => {
    const first = latestFirst(["kalk", "holz", "eisen"], (id) => id === "eisen");
    expect(first).toEqual(["eisen", "kalk", "holz"]);
    expect(latestFirst(first, (id) => id === "holz")).toEqual(["holz", "eisen", "kalk"]);
  });
  it("behält die Reihenfolge, wenn sich mehreres auf einmal oder nichts verändert", () => {
    expect(latestFirst(["kalk", "holz", "eisen"], (id) => id !== "kalk")).toEqual(["holz", "eisen", "kalk"]);
    expect(latestFirst(["kalk", "holz"], () => false)).toEqual(["kalk", "holz"]);
  });
  it("lässt alles stehen, was in zwei Reihen passt", () => {
    expect(fit(0, 3)).toBe(0);
    expect(fit(3, 3)).toBe(3);
    expect(fit(6, 3)).toBe(6);
  });
  it("hält bei mehr die zwei Reihen ein und lässt Platz für das Zeichen am Ende", () => {
    expect(fit(7, 3)).toBe(5);
    expect(fit(30, 4)).toBe(7);
  });
  it("macht auch für ein breites Zeichen Platz", () => {
    expect(howManyFit([0, 0, 32, 32, 64], (shown) => (shown > 2 ? 64 : 32))).toBe(2);
  });
});
