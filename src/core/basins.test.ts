import { describe, expect, it } from "vitest";
import type { RemnantPool } from "../contracts";
import { settle } from "./basins";
import { randomAt } from "./random";
import { testMap, testTiles } from "./testContent";
import { createWorld, type World } from "./world";

const worldOf = (rows: readonly string[], x = 0, y = 0) =>
  createWorld({ ...testMap(rows, { x: 0, y: 0 }), x, y }, testTiles)({ water: { surfaceY: 1000, lowering: null, pools: [] }, tileChanges: [] });

/** Nasse Felder stehen als `~` in der Karte. */
function settled(rows: readonly string[], x = 0, y = 0) {
  const world = worldOf(rows.map((row) => row.replaceAll("~", ".")), x, y);
  const wet = rows.flatMap((row, line) => [...row].flatMap((char, column) => (char === "~" ? [world.indexOf(x + column, y + line)] : [])));
  return { world, wet, pools: settle(world, wet) };
}

function drawn(rows: readonly string[]) {
  const { world, pools } = settled(rows);
  const standing = new Set(pools.flatMap(({ cells }) => cells.map(({ x, y }) => world.indexOf(x, y))));
  return rows.map((row, y) => [...row].map((char, x) => (char === "~" && !standing.has(world.indexOf(x, y)) ? "." : char)).join(""));
}

describe("Restseen", () => {
  it("laufen bis zum tiefsten Rand aus", () => {
    expect(drawn(["........", ".~~~~~~.", ".#~~~~#.", ".#~~~~..", ".#~~~~#.", ".######."])).toEqual(["........", "........", ".#....#.", ".#....#.", ".#~~~~#.", ".######."].map((row, y) => (y === 3 ? ".#......" : row)));
  });

  it("bleiben in beiden Mulden stehen, wenn dazwischen eine Schwelle auftaucht", () => {
    const { pools } = settled(["#.......#", "#~~~~~~~.", "#~~~#~~~#", "#~~~#~~~#", "#########"]);
    expect(pools.map(({ surfaceY, cells }) => [surfaceY, cells.length])).toEqual([[2, 6], [2, 6]]);
  });

  it("steigen durch einen Siphon nie höher als dessen Abfluss", () => {
    expect(drawn(["##.....", "#~#~~..", "#~#~#..", "#~#~#..", "#~~~#..", "#####.."])).toEqual(["##.....", "#.#....", "#~#~#..", "#~#~#..", "#~~~#..", "#####.."]);
  });

  it("verlieren am Kartenrand alles bis zu dieser Reihe", () => {
    expect(drawn([".....", "~~~##", "#~~##", "#####"])).toEqual([".....", "...##", "#~~##", "#####"]);
  });

  it("nennen die Felder in den Koordinaten der Welt", () => {
    expect(settled(["....", "#~~#", "####"], -40, -20).pools).toEqual([{ surfaceY: -19, cells: [{ x: -39, y: -19 }, { x: -38, y: -19 }] }]);
  });

  it("stimmen in tausend Zufallswelten mit dem einfachen, langsamen Verfahren überein", () => {
    let tick = 0;
    const random = () => randomAt({ seed: 7, tick: tick++ }, "welt");
    let found = 0;
    for (let i = 0; i < 1000; i++) {
      const [solid, dry] = [0.25 + random() * 0.35, random() * 0.15];
      const rows = Array.from({ length: 11 }, () => Array.from({ length: 16 }, () => (random() < solid ? "#" : random() < dry ? "." : "~")).join(""));
      const { world, wet, pools } = settled(rows, -8, -5);
      expect({ rows, pools }).toEqual({ rows, pools: settleSlowly(world, wet) });
      found += pools.length;
    }
    expect(found).toBeGreaterThan(1000);
  });
});

/** Nimmt jedem Becken, das irgendwo ausläuft, die oberste Reihe weg, bis keines mehr ausläuft. */
function settleSlowly(world: World, wet: readonly number[]): RemnantPool[] {
  const pools: RemnantPool[] = [];
  const open = groups(world, wet);
  for (let basin = open.pop(); basin; basin = open.pop()) {
    const cells = basin.map(world.tileOf);
    const surfaceY = Math.min(...cells.map(({ y }) => y));
    const inside = new Set(basin);
    const isLeaking = cells.some(
      ({ x, y }) =>
        x === world.left ||
        x === world.width - 1 ||
        around(x, y).some((next) => next.y >= surfaceY && !world.holdsWater(next.x, next.y) && !inside.has(world.indexOf(next.x, next.y))),
    );
    if (isLeaking) open.push(...groups(world, basin.filter((index) => world.tileOf(index).y > surfaceY)));
    else pools.push({ surfaceY, cells: basin.toSorted((a, b) => a - b).map(world.tileOf) });
  }
  const first = ({ cells: [cell] }: RemnantPool) => (cell ? world.indexOf(cell.x, cell.y) : 0);
  return pools.toSorted((a, b) => first(a) - first(b));
}

function groups(world: World, cells: readonly number[]): number[][] {
  const left = new Set(cells);
  return cells.flatMap((start) => {
    if (!left.delete(start)) return [];
    const group = [start];
    for (const index of group) {
      const { x, y } = world.tileOf(index);
      for (const next of around(x, y)) if (world.isInside(next.x, next.y) && left.delete(world.indexOf(next.x, next.y))) group.push(world.indexOf(next.x, next.y));
    }
    return [group];
  });
}

const around = (x: number, y: number) => [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }];
