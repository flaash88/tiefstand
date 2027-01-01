import { describe, expect, it } from "vitest";
import { fightContent, stranded } from "./testCombat";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

/** Rechts ein Loch, aus dem man nicht springen kann. */
const PIT = [
  "........................",
  "........................",
  "############......######",
  "############......######",
  "############......######",
  "############......######",
  "############......######",
  "########################",
];
const inPit = () => {
  const g = testGame(testContent(testMap(PIT, { x: 2, y: 1 })));
  g.runUntil(() => g.player().position.y === 7, { a: { moveX: 1 } });
  return g;
};

describe("Ich stecke fest", () => {
  it("bringt einen dorthin zurück, wo man herkam, auch nach langem Herumlaufen im Loch", () => {
    const g = inPit();
    for (let i = 0; i < 6; i++) {
      g.run(1, { a: { moveX: 1 } });
      g.run(1, { a: { moveX: -1 } });
    }
    for (let i = 0; i < 3 && g.player().position.y > 2; i++) {
      g.command("a", { type: "unstick" });
      g.run(5.1);
    }
    expect(g.player().position.y).toBe(2);
    expect(g.player().position.x).toBeGreaterThan(5);
  });

  it("ändert nichts an Material, Luft und Leben", () => {
    const g = testGame(testContent(testMap([...PIT.slice(0, 7), PIT[7]!], { x: 2, y: 1 }, 1.2)));
    g.run(1.5, { a: { moveX: 1 } });
    g.patchPlayer("a", { airSeconds: 11, inventory: { counts: { chalk: 3 }, slots: [{ item: "chalk", count: 3 }] }, gathered: { counts: { chalk: 2 } } });
    const before = g.player();
    g.command("a", { type: "unstick" });
    const after = g.player();
    expect(after.position).not.toEqual(before.position);
    expect(after.airSeconds).toBeCloseTo(11, 0);
    expect([after.inventory, after.gathered, after.fighter]).toEqual([before.inventory, before.gathered, before.fighter]);
    expect(g.heard("playerUnstuck")).toMatchObject([{ player: "a" }]);
  });

  it("ist langsamer als zu Fuß: höchstens ein kurzes Stück, dann eine Pause", () => {
    const g = testGame(testContent(testMap([".".repeat(60), ".".repeat(60), "#".repeat(60)], { x: 1, y: 1 })));
    g.run(8, { a: { moveX: 1 } });
    const { x } = g.player().position;
    g.command("a", { type: "unstick" });
    const way = x - g.player().position.x;
    expect(way).toBeGreaterThan(2);
    expect(way).toBeLessThan(9);
    g.command("a", { type: "unstick" });
    expect(g.heard("commandRejected")).toMatchObject([{ reason: "notReady" }]);
    g.run(5.1);
    g.command("a", { type: "unstick" });
    expect(g.heard("playerUnstuck")).toHaveLength(2);
  });

  it("geht nicht, solange es jemand auf einen abgesehen hat", () => {
    const g = testGame(fightContent(PIT, { x: 2, y: 1 }));
    g.run(1, { a: { moveX: 1 } });
    g.patch({ actors: [stranded("crab", 9, 2, { action: { phase: "announce", elapsedSeconds: 0, target: "a" } })] });
    g.command("a", { type: "unstick" });
    expect(g.heard("commandRejected")).toMatchObject([{ reason: "notReady" }]);
  });

  it("führt nach einer Ohnmacht nicht an den Unglücksort zurück", () => {
    const g = testGame(testContent(testMap(PIT, { x: 2, y: 1 }, 0)));
    g.run(1.5, { a: { moveX: 1 } });
    g.patchPlayer("a", { airSeconds: 0.01 });
    g.run(1.5);
    expect(g.heard("playerWokeUp")).toHaveLength(1);
    const home = g.player().position;
    g.command("a", { type: "unstick" });
    expect(Math.abs(g.player().position.x - home.x)).toBeLessThan(1);
  });

  it("führt nie in Fels oder in die Luft", () => {
    const g = testGame(testContent(testMap([".".repeat(40), ".".repeat(40), "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk", "#".repeat(40)], { x: 1, y: 1 })));
    g.run(3, { a: { moveX: 1 } });
    const solidAt = (y: number, tile: string | null) => Array.from({ length: 12 }, (_, i) => ({ x: 4 + i, y, tile, day: 1 }));
    g.patch({ tileChanges: solidAt(1, "chalk") });
    g.command("a", { type: "unstick" });
    const { x } = g.player().position;
    expect(x < 4 || x > 16).toBe(true);
  });
});
