import { describe, expect, it } from "vitest";
import { walkway } from "./paths";
import { testContent, testMap } from "./testContent";
import { createWorld } from "./world";

const BODY = { width: 1.5, height: 0.8 };
const way = (rows: string[], from: { x: number; y: number }, side: number, surfaceY = 100, isClosed: (at: { x: number; y: number }) => boolean = () => false) => {
  const { map, tiles } = testContent(testMap(rows, { x: 0, y: 0 }, surfaceY));
  const world = createWorld(map, tiles)({ water: { surfaceY, lowering: null, pools: [] }, tileChanges: [] });
  return [...walkway(world, BODY, from, side, 12, isClosed)];
};

describe("Wohin ein Gestrandeter laufen kann", () => {
  it("geht über Stufen von einem Feld und kleine Absätze hinunter", () => {
    const up = way(["............", "............", "......######", "############"], { x: 2, y: 3 }, 1);
    expect(up.at(-1)).toEqual({ x: 11, y: 2 });
    const down = way(["............", "######......", "######......", "######......", "############"], { x: 3, y: 1 }, 1);
    expect(down.at(-1)?.y).toBe(4);
  });

  it("rollt hinunter, aber keine Stufe hinauf", () => {
    const rows = ["............", "............", "......######", "############"];
    const world = createWorld(testMap(rows, { x: 0, y: 0 }, 100), testContent(testMap(rows, { x: 0, y: 0 }, 100)).tiles)({ water: { surfaceY: 100, lowering: null, pools: [] }, tileChanges: [] });
    const rolling = (from: { x: number; y: number }, side: number) => [...walkway(world, BODY, from, side, 12, () => false, false)].at(-1);
    expect(rolling({ x: 2, y: 3 }, 1)?.x).toBeCloseTo(5, 5);
    expect(rolling({ x: 9, y: 2 }, -1)?.y).toBe(3);
  });

  it("endet vor hohen Wänden, tiefen Löchern und niedrigen Decken", () => {
    const wall = way(["............", "......######", "......######", "############"], { x: 2, y: 3 }, 1);
    expect(wall.at(-1)?.x).toBeCloseTo(5, 5);
    const hole = way(["############", "............", "######......", "######......", "######......", "######......", "######......", "############"], { x: 3, y: 2 }, 1);
    expect(hole.at(-1)?.x).toBeLessThanOrEqual(6.5);
    const low = way(["............", "######......", "......######", "############"], { x: 2, y: 3 }, 1);
    expect(low.at(-1)?.x).toBeCloseTo(5, 5);
  });

  it("endet vor Wasser und vor allem, was verschlossen ist", () => {
    expect(way(["............", "............", "######......", "############"], { x: 2, y: 2 }, 1, 2).at(-1)?.x).toBeLessThan(7);
    expect(way(["............", "............", "############"], { x: 2, y: 2 }, 1, 100, ({ x }) => x > 5).at(-1)?.x).toBe(5);
  });
});
