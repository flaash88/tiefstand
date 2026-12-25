import { describe, expect, it } from "vitest";
import { BLOCK_BORDER, BLOCK_TILES, type GameState, type MapFile } from "../../contracts";
import { testTiles } from "../../core/testContent";
import { createWorld } from "../../core/world";
import { patchAt, readTerrain, samePatch } from "./terrain";

const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;

function terrainOf(rows: readonly string[], water: Partial<GameState["water"]> = {}) {
  const map: MapFile = { id: "t", name: "t", stage: 1, startSurfaceY: 0, legend: { "#": "rock", H: "ladder" }, rows, objects: [] };
  const state = { tileChanges: [], water: { surfaceY: 99, lowering: null, pools: [], ...water } };
  return readTerrain(createWorld(map, testTiles)(state), state.water);
}

describe("Gelände für die Grafik", () => {
  it("nennt die Tiefe unter der Oberfläche, auch für Fels, aber nicht für trockene Höhlen", () => {
    const terrain = terrainOf(["     ", "     ", "#####", "#   #", "#####"], { surfaceY: 1 });
    const above = (x: number, y: number) => terrain.waterAbove[y * terrain.width + x];
    expect(above(0, 0)).toBe(-1);
    expect(above(0, 1)).toBe(0);
    expect(above(0, 2)).toBe(1);
    expect(above(2, 3)).toBe(-1);
    expect(above(2, 4)).toBe(3);
  });

  it("nennt am Restsee und an seinem Ufer die Tiefe unter dessen eigener Oberfläche", () => {
    const pools = [{ surfaceY: 1, cells: [{ x: 1, y: 1 }, { x: 1, y: 2 }] }];
    const terrain = terrainOf(["# #", "# #", "# #", "###"], { surfaceY: 9, pools });
    const above = (x: number, y: number) => terrain.waterAbove[y * terrain.width + x];
    expect([above(1, 0), above(1, 1), above(1, 2)]).toEqual([-1, 0, 1]);
    expect([above(0, 0), above(0, 1), above(0, 2), above(1, 3), above(0, 3)]).toEqual([-1, 0, 1, 2, -1]);
  });

  it("wirft Schatten schräg nach rechts unten und lässt es in Höhlen dunkler werden", () => {
    const terrain = terrainOf([
      "            ",
      "  ####      ",
      "            ",
      "            ",
      "            ",
      "            ",
      "########### ",
      "            ",
      "############",
    ]);
    const at = (field: Float32Array, x: number, y: number) => field[y * terrain.width + x] ?? NaN;
    expect(at(terrain.sun, 10, 2)).toBe(1);
    expect(at(terrain.sun, 4, 2)).toBe(0);
    // Vier Reihen tiefer ist der Schatten zwei Felder weitergewandert.
    expect(at(terrain.sun, 7, 5)).toBeLessThan(0.2);
    expect(at(terrain.sun, 1, 5)).toBe(1);
    expect(at(terrain.ambient, 9, 7)).toBeGreaterThan(at(terrain.ambient, 4, 7));
    expect(at(terrain.ambient, 0, 6)).toBeGreaterThan(at(terrain.ambient, 0, 8));
  });
});

describe("Ausschnitt für einen Block", () => {
  const rows = Array.from({ length: 10 }, (_, y) => (y < 5 ? "         H" : "##########"));

  it("enthält den Block samt Rand und setzt die Karte seitlich und unten fort", () => {
    const patch = patchAt(terrainOf(rows), 1, 1);
    expect([patch.column, patch.row]).toEqual([8, 8]);
    expect(patch.tiles).toHaveLength(SPAN * SPAN);
    const tile = (x: number, y: number) => patch.tiles[(y - 8 + BLOCK_BORDER) * SPAN + x - 8 + BLOCK_BORDER];
    expect(tile(9, 4)).toBe("ladder");
    expect(tile(13, 4)).toBe("ladder");
    expect(tile(8, 4)).toBe(null);
    expect(tile(12, 21)).toBe("rock");
  });

  it("ist über der Karte offen, hell und trocken", () => {
    const patch = patchAt(terrainOf(rows, { surfaceY: 0 }), 0, 0);
    expect([patch.tiles[0], patch.waterAbove[0], patch.sun[0], patch.ambient[0]]).toEqual([null, -1, 1, 1]);
  });

  it("ist gleich, solange sich in seiner Reichweite nichts ändert", () => {
    const wide = Array.from({ length: 24 }, () => " ".repeat(40));
    const digged = wide.map((row, y) => (y === 20 ? `${row.slice(0, 38)}#${row.slice(39)}` : row));
    expect(samePatch(patchAt(terrainOf(wide), 0, 0), patchAt(terrainOf(digged), 0, 0))).toBe(true);
    expect(samePatch(patchAt(terrainOf(wide), 4, 2), patchAt(terrainOf(digged), 4, 2))).toBe(false);
  });
});
