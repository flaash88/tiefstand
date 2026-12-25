import { describe, expect, it } from "vitest";
import { testMap, testTiles } from "./testContent";
import { createWorld } from "./world";

const spawn = { x: 0, y: 0 };
const world = (rows: string[], surfaceY = 100) => createWorld(testMap(rows, spawn, surfaceY), testTiles)({ water: { surfaceY, lowering: null, pools: [] }, tileChanges: [] });

describe("Welt", () => {
  it("übersetzt Zeichen über die Legende in Kacheln", () => {
    const w = world([". H", "###"]);
    expect([w.width, w.height]).toEqual([3, 2]);
    expect([w.tileAt(0, 0), w.tileAt(1, 0), w.tileAt(2, 0), w.tileAt(0, 1)]).toEqual([null, null, "ladder", "rock"]);
  });

  it("ist nur an festen Kacheln und außerhalb der Karte fest", () => {
    const w = world([".H", "##"]);
    expect([w.isSolid(0, 0), w.isSolid(1, 0), w.isSolid(0, 1)]).toEqual([false, false, true]);
    expect([w.isSolid(-1, 0), w.isSolid(2, 0), w.isSolid(0, -1), w.isSolid(0, 2)]).toEqual([true, true, true, true]);
    expect([w.tileAt(-1, 0), w.tileAt(2, 0)]).toEqual([null, null]);
  });

  it("ist ab der Oberfläche abwärts nass, aber nicht im Fels oder außerhalb", () => {
    const w = world(["..", "..", ".#"], 1);
    expect([w.isWet(0, 0), w.isWet(0, 1), w.isWet(0, 2), w.isWet(1, 2), w.isWet(-1, 1)]).toEqual([false, true, true, false, false]);
  });

  it("nennt Zeichen und Stelle, wenn die Legende eines nicht kennt", () => {
    expect(() => world(["..", ".?"])).toThrow(/"\?".*x=1, y=1/);
  });

  it("lehnt ungleich lange Zeilen ab", () => {
    expect(() => world(["...", ".."])).toThrow(/Zeile 1/);
  });

  it("lehnt eine Legende mit unbekannter Kachel ab", () => {
    const map = { ...testMap(["x"], spawn), legend: { x: "nirgends" } };
    expect(() => createWorld(map, testTiles)).toThrow(/nirgends/);
  });
});
