import { describe, expect, it } from "vitest";
import type { GameState, MapObject } from "../../contracts";
import { testContent, testMap } from "../../core/testContent";
import { testGame } from "../../core/testGame";
import { changeTiles } from "../../core/water";
import type { Step } from "../../core/step";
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
  return { g, content, phasesOf, terrain, open };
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

  /** So viele Bilder, bis die trockene Fassung vorbereitet ist. */
  const prepare = ({ g, phasesOf }: ReturnType<typeof setup>) => {
    for (let frames = 1; frames < 100; frames++) if (phasesOf(g.state()).after) return frames;
    throw new Error("Trockene Fassung fehlt");
  };
  const digUnderWater = ({ g, content }: ReturnType<typeof setup>, x = 3, y = 6) => {
    const step: Step = { content, worldOf: g.simulation.worldOf, events: [], state: g.state() };
    changeTiles(step, [{ x, y, tile: null, day: 1 }]);
    g.patch(step.state);
  };

  it("rechnet je Bild nur eine Reihe voraus und zeigt bis dahin die Welt von vorher", () => {
    const s = setup();
    const before = s.phasesOf(s.g.state()).now;
    s.open();
    s.g.run(0.1);
    const { now, after } = s.phasesOf(s.g.state());
    expect(after).toBe(null);
    expect(now).toMatchObject({ water: { surfaceY: 1, pools: before.water.pools }, tileChanges: before.tileChanges });
    // Von Reihe 1 bis 6 sind es fünf, dazu das Ende. Eine davon ist schon gerechnet.
    expect(prepare(s)).toBe(5);
  });

  it("bereitet beide Fassungen genau einmal vor, während Reihe um Reihe trocken fällt", () => {
    const s = setup();
    const { g, phasesOf, terrain, open } = s;
    // Schon vorher abgebaut. Auch das muss in der nassen Fassung so bleiben.
    g.patch({ tileChanges: [{ x: 2, y: 3, tile: null }] });
    const wet = terrain(phasesOf(g.state()).now);
    open();
    g.run(0.1);
    prepare(s);
    const { now, after } = phasesOf(g.state());
    expect(terrain(now)).toEqual(wet);
    while (g.state().water.lowering) {
      const later = phasesOf(g.state());
      expect([later.now === now, later.after === after]).toEqual([true, true]);
      g.step();
    }
    expect(g.state().tileChanges.length).toBeGreaterThan(1);
    const done = phasesOf(g.state());
    expect(done.after).toBe(null);
    if (!after) throw new Error("Trockene Fassung fehlt");
    expect(terrain(done.now)).toEqual(terrain(after));
  });

  it("zeigt sofort in beiden Fassungen, was währenddessen unter Wasser abgebaut wird, und rechnet dann neu", () => {
    const s = setup();
    const { g, phasesOf, terrain, open } = s;
    phasesOf(g.state());
    open();
    g.run(0.1);
    prepare(s);
    g.run(8);
    expect(Math.floor(g.state().water.surfaceY)).toBeLessThan(6);
    phasesOf(g.state());
    digUnderWater(s);
    const { now, after } = phasesOf(g.state());
    expect(now.tileChanges).toContainEqual({ x: 3, y: 6, tile: null, day: 1 });
    expect(after?.tileChanges).toContainEqual({ x: 3, y: 6, tile: null, day: 1 });

    let last = after;
    while (g.state().water.lowering) {
      last = phasesOf(g.state()).after;
      g.step();
    }
    if (!last) throw new Error("Trockene Fassung fehlt");
    expect(terrain(phasesOf(g.state()).now)).toEqual(terrain(last));
  });

  it("hat beide Fassungen sofort, wenn mitten im Absenken geladen wird", () => {
    const { g, content, open, terrain } = setup();
    open();
    g.run(8);
    const phasesOf = createPhases(content, g.simulation.worldOf);
    const { after } = phasesOf(g.state());
    if (!after) throw new Error("Trockene Fassung fehlt");
    g.run(15);
    expect(terrain(phasesOf(g.state()).now)).toEqual(terrain(after));
  });
});
