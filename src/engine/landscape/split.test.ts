import { describe, expect, it } from "vitest";
import { type BlockVersions, coversRow, sliceBlock } from "./split";

const block = (now: string | null | undefined, after: string | null | undefined, isSinking = true): BlockVersions<string> => ({
  now,
  after,
  isSinking,
});
const slices = (versions: BlockVersions<string>, line = 80) =>
  sliceBlock(versions, line, 128).map(({ picture, from, to }) => [picture, from, to]);
/** Reihen 8 bis 15, das Wasser steht mitten in Reihe 13. */
const covered = (versions: BlockVersions<string>) => [8, 12, 13, 14, 15].map((row) => coversRow(versions, row, 13.5));

describe("Geteilter Block beim Absenken", () => {
  it("zeigt über der Wasserlinie die trockene Fassung und darunter die nasse", () => {
    expect(slices(block("nass", "trocken"))).toEqual([["trocken", 0, 80], ["nass", 80, 128]]);
    expect(slices(block("nass", "trocken"), -40)).toEqual([["nass", 0, 128]]);
    expect(slices(block("nass", "trocken"), 400)).toEqual([["trocken", 0, 128]]);
    expect(covered(block("nass", "trocken"))).toEqual([true, true, true, true, true]);
  });

  it("überlässt jede Hälfte ohne Bild den Kacheln, auch die Reihe an der Wasserlinie", () => {
    expect(slices(block("nass", null))).toEqual([["nass", 80, 128]]);
    expect(covered(block("nass", null))).toEqual([false, false, false, true, true]);
    expect(slices(block(null, "trocken"))).toEqual([["trocken", 0, 80]]);
    expect(covered(block(null, "trocken"))).toEqual([true, true, false, false, false]);
    expect(slices(block(null, null))).toEqual([]);
    expect(covered(block(null, null))).toEqual([false, false, false, false, false]);
  });

  it("behält die nasse Fassung, bis die trockene fertig ist", () => {
    expect(slices(block("nass", undefined))).toEqual([["nass", 0, 128]]);
    expect(covered(block("nass", undefined))).toEqual([true, true, true, true, true]);
    expect(slices(block(undefined, "trocken"))).toEqual([["trocken", 0, 80]]);
    expect(covered(block(undefined, undefined))).toEqual([false, false, false, false, false]);
  });

  it("teilt nichts, solange das Wasser steht", () => {
    expect(slices(block("nass", undefined, false))).toEqual([["nass", 0, 128]]);
    expect(covered(block("nass", undefined, false))).toEqual([true, true, true, true, true]);
    expect(covered(block(null, undefined, false))).toEqual([false, false, false, false, false]);
  });
});
