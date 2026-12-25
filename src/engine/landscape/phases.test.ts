import { describe, expect, it } from "vitest";
import type { GameState, MapObject } from "../../contracts";
import { testContent, testMap } from "../../core/testContent";
import { testGame } from "../../core/testGame";
import { createPhases } from "./phases";
import { readTerrain } from "./terrain";

const sluice: MapObject = { id: "tor", kind: "sluice", x: 1, y: 0, repairCost: [], lowersToY: 6 };
const rows = ["........", ".#......", ".#.c.#..", ".#k..#.c", ".#####..", "..c.....", "...k....", "########"];

function setup() {
  const content = testContent(testMap(rows, { x: 0, y: 0 }, 1, [sluice]));
  const g = testGame(content);
  const phasesOf = createPhases(content, g.simulation.worldOf);
  const terrain = (state: Pick<GameState, "water" | "tileChanges">) => readTerrain(g.simulation.worldOf(state as GameState), state.water, 1);
  const open = () => g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
  return { g, phasesOf, terrain, open };
}

describe("Zwei Fassungen beim Absenken", () => {
  it("gibt ohne Absenken nur die Welt, wie sie ist, und immer dieselbe", () => {
    const { g, phasesOf } = setup();
    const { now, after } = phasesOf(g.state());
    expect(now).toMatchObject({ water: { surfaceY: 1 }, tileChanges: [] });
    expect(after).toBe(null);
    g.run(0.5);
    expect(phasesOf(g.state()).now).toBe(now);
  });

  it("lässt die nasse Fassung gleich, während Reihe um Reihe trocken fällt", () => {
    const { g, phasesOf, terrain, open } = setup();
    // Schon vorher abgebaut. Auch das muss in der nassen Fassung so bleiben.
    g.patch({ tileChanges: [{ x: 2, y: 3, tile: null }] });
    const wet = terrain(phasesOf(g.state()).now);
    open();
    g.run(1);
    const dry = phasesOf(g.state()).after;
    g.run(14);
    expect(g.state().tileChanges.length).toBeGreaterThan(1);
    const later = phasesOf(g.state());
    expect(terrain(later.now)).toEqual(wet);
    if (!dry || !later.after) throw new Error("Trockene Fassung fehlt");
    expect(terrain(later.after)).toEqual(terrain(dry));
    g.run(6);
    const done = phasesOf(g.state());
    expect(done.after).toBe(null);
    expect(terrain(done.now)).toEqual(terrain(dry));
  });

  it("zeigt in beiden Fassungen, was währenddessen unter Wasser abgebaut wird", () => {
    const { g, phasesOf, open } = setup();
    phasesOf(g.state());
    open();
    g.run(8);
    const row = Math.floor(g.state().water.surfaceY);
    expect(row).toBeLessThan(6);
    g.patch({ tileChanges: [...g.state().tileChanges, { x: 3, y: 6, tile: null }] });
    const { now, after } = phasesOf(g.state());
    expect(now.tileChanges).toContainEqual({ x: 3, y: 6, tile: null });
    expect(after?.tileChanges).toContainEqual({ x: 3, y: 6, tile: null });
  });
});
