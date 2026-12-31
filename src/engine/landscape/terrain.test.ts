import { describe, expect, it } from "vitest";
import { BLOCK_BORDER, BLOCK_TILES, type GameState, type MapFile } from "../../contracts";
import { testTiles } from "../../core/testContent";
import { createWorld } from "../../core/world";
import { patchAt, readTerrain, samePatch, type Terrain } from "./terrain";

const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;

function terrainOf(rows: readonly string[], water: Partial<GameState["water"]> = {}, place: Pick<MapFile, "x" | "y"> = {}, area?: Parameters<typeof readTerrain>[3], isPiece?: Parameters<typeof readTerrain>[4]) {
  const map: MapFile = { id: "t", name: "t", stage: 1, startSurfaceY: 0, legend: { "#": "rock", H: "ladder", L: "lamp" }, rows, objects: [], ...place };
  const state = { tileChanges: [], water: { surfaceY: 99, lowering: null, pools: [], ...water } };
  const world = createWorld(map, testTiles)(state);
  return readTerrain(world, state.water, 4, area ?? { left: world.left, top: world.top, right: world.width - 1, bottom: world.height - 1 }, isPiece);
}

/** Alles, was die Grafik über dieses Feld weiß. */
const fieldAt = ({ area, tiles, waterAbove, sun, ambient }: Terrain, x: number, y: number) => {
  const index = (y - area.top) * (area.right - area.left + 1) + x - area.left;
  return [tiles[index], waterAbove[index], sun[index], ambient[index]];
};

describe("Gelände für die Grafik", () => {
  it("nennt die Tiefe unter der Oberfläche, auch für Fels, aber nicht für trockene Höhlen", () => {
    const terrain = terrainOf(["     ", "     ", "#####", "#   #", "#####"], { surfaceY: 1 });
    const above = (x: number, y: number) => fieldAt(terrain, x, y)[1];
    expect(above(0, 0)).toBe(-1);
    expect(above(0, 1)).toBe(0);
    expect(above(0, 2)).toBe(1);
    expect(above(2, 3)).toBe(-1);
    expect(above(2, 4)).toBe(3);
  });

  it("nennt am Restsee und an seinem Ufer die Tiefe unter dessen eigener Oberfläche", () => {
    const pools = [{ surfaceY: 1, cells: [{ x: 1, y: 1 }, { x: 1, y: 2 }] }];
    const terrain = terrainOf(["# #", "# #", "# #", "###"], { surfaceY: 9, pools });
    const above = (x: number, y: number) => fieldAt(terrain, x, y)[1];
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
    const at = (field: "sun" | "ambient", x: number, y: number) => Number(fieldAt(terrain, x, y)[field === "sun" ? 2 : 3]);
    expect(at("sun", 10, 2)).toBe(1);
    expect(at("sun", 4, 2)).toBe(0);
    // Vier Reihen tiefer ist der Schatten zwei Felder weitergewandert.
    expect(at("sun", 7, 5)).toBeLessThan(0.2);
    expect(at("sun", 1, 5)).toBe(1);
    expect(at("ambient", 9, 7)).toBeGreaterThan(at("ambient", 4, 7));
    expect(at("ambient", 0, 6)).toBeGreaterThan(at("ambient", 0, 8));
  });
});

describe("Was einzeln im Gelände steht", () => {
  it("malt das Gelände wie ein leeres Feld, wirft aber seinen Schatten", () => {
    const rows = ["     ", " ### ", "     ", "     "];
    const pieces = terrainOf(rows, {}, {}, undefined, ({ id }) => id === "rock");
    expect(pieces.tiles.every((tile) => tile === null)).toBe(true);
    expect(pieces.sun).toEqual(terrainOf(rows).sun);
  });

  it("eine Laterne erhellt die Höhle um sich, aber nichts hinter der Wand", () => {
    const cave = (lamp: string) => terrainOf([...Array.from({ length: 3 }, () => "#".repeat(22)), `#          ${lamp}  ##     #`, ...Array.from({ length: 3 }, () => "#".repeat(22))]);
    const [dark, lit] = [cave(" "), cave("L")];
    const ambient = (terrain: Terrain, x: number) => Number(fieldAt(terrain, x, 3)[3]);
    expect([11, 9, 7].map((x) => ambient(lit, x) - ambient(dark, x)).every((gain) => gain > 0.2)).toBe(true);
    expect(ambient(lit, 9)).toBeGreaterThan(ambient(lit, 7));
    expect(ambient(lit, 17)).toBe(ambient(dark, 17));
  });
});

describe("Ausschnitt einer großen Karte", () => {
  /** Kleiner Zufall mit festem Startwert, damit ein Fehler wiederholbar bleibt. */
  const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const [width, height] = [140, 120];

  it.each([0, 0.1, 0.35, 0.6])("ist Feld für Feld gleich wie auf der ganzen Karte, auch das Licht (Dichte %s)", (density) => {
    const next = random(Math.round(density * 100) + 7);
    // Felsbänke statt einzelner Felder, damit es Höhlen, Schächte und lange Schatten gibt.
    const benches = Array.from({ length: Math.round(density * 400) }, () => [next() * width, next() * height, 2 + next() * 18, 1 + next() * 5] as const);
    const isRock = (x: number, y: number) => benches.some(([left, top, long, high]) => x >= left && x < left + long && y >= top && y < top + high);
    const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => (y > 12 && isRock(x, y) ? "#" : " ")).join(""));
    const place = { x: -40, y: -30 };
    const pools = [{ surfaceY: 20, cells: Array.from({ length: 60 }, (_, i) => ({ x: -10 + (i % 20), y: 20 + Math.floor(i / 20) })) }];
    const whole = terrainOf(rows, { surfaceY: 11, pools }, place);
    for (const [left, top] of [[-40, -30], [0, 0], [-10, 10], [40, 40], [60, 60]] as const) {
      const area = { left, top, right: left + 39, bottom: top + 29 };
      const part = terrainOf(rows, { surfaceY: 11, pools }, place, area);
      for (let y = top; y <= area.bottom; y++) for (let x = left; x <= area.right; x++) expect([x, y, ...fieldAt(part, x, y)]).toEqual([x, y, ...fieldAt(whole, x, y)]);
    }
  });

  it("reicht auch über den Rand der Karte hinaus", () => {
    const rows = ["  ", "##"];
    const terrain = terrainOf(rows, {}, { x: -2, y: -1 }, { left: -20, top: -20, right: 20, bottom: 20 });
    expect(terrain.area).toEqual({ left: -2, top: -1, right: -1, bottom: 0 });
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

  it("zählt auch links von 0 und über 0 richtig", () => {
    const patch = patchAt(terrainOf(["  H ", "    ", "####", "####"], {}, { x: -10, y: -3 }), -2, -1);
    expect([patch.column, patch.row]).toEqual([-16, -8]);
    const tile = (x: number, y: number) => patch.tiles[(y + 8 + BLOCK_BORDER) * SPAN + x + 16 + BLOCK_BORDER];
    expect([tile(-8, -3), tile(-9, -3), tile(-8, -4), tile(-15, -1), tile(-8, 3)]).toEqual(["ladder", null, null, "rock", "rock"]);
  });

  it("nennt den Meeresspiegel von früher", () => {
    expect(patchAt(terrainOf(rows, { surfaceY: 9 }), 1, 0).startSurfaceY).toBe(4);
  });

  it("zeigt einen Restsee in zwei benachbarten Blöcken gleich, damit keine Naht entsteht", () => {
    // Der See reicht von Feld 5 bis 11, die Blockgrenze liegt bei 8.
    const basin = ["                ", "#####       ####", "#####       ####", "################", "################"];
    const cells = [1, 2].flatMap((y) => [5, 6, 7, 8, 9, 10, 11].map((x) => ({ x, y })));
    const terrain = terrainOf(basin, { surfaceY: 9, pools: [{ surfaceY: 1, cells }] });
    const [left, right] = [patchAt(terrain, 0, 0), patchAt(terrain, 1, 0)];
    const at = (patch: typeof left, x: number, y: number) => {
      const index = (y - patch.row + BLOCK_BORDER) * SPAN + x - patch.column + BLOCK_BORDER;
      return [patch.tiles[index], patch.waterAbove[index], patch.sun[index], patch.ambient[index]];
    };
    for (let y = 0; y < 5; y++) for (let x = 2; x < 14; x++) expect(at(left, x, y)).toEqual(at(right, x, y));
    expect([at(left, 7, 1)[1], at(right, 8, 1)[1], at(right, 8, 2)[1], at(right, 8, 3)[1]]).toEqual([0, 0, 1, 2]);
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
