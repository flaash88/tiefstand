import { describe, expect, it, vi } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type PixelImage, type TerrainBlock, type TerrainPatch } from "../../contracts";
import { createWorld } from "../../core/world";
import { loadContent } from "../../engine/content";
import { patchAt, readTerrain } from "../../engine/landscape/terrain";
import { art } from "../index";
import { CAVE_STONE, caveShare, VEIN } from "./cave";
import { landscape } from "./index";
import { caves, isOpen } from "./map";
import { luminance, Scene, share, type Tide } from "./testScene";

vi.setConfig({ testTimeout: 60_000 });

/** Eine Probehöhle unter dem Riff: ein Schacht, ein Gang, der nach dem Absenken trocken liegt, und darunter einer, der nass bleibt und ins Meer führt. */
const { VEINS } = vi.hoisted(() => ({ VEINS: [[45, 31], [52, 25], [60, 31], [48, 38]] as const }));
vi.mock("../../../content/kacheln.json", async (original) => {
  const { default: file } = await original<{ readonly default: { readonly tiles: readonly object[] } }>();
  const rest = file.tiles.filter((tile) => !["cave-stone", "calcite-vein"].includes((tile as { readonly id: string }).id));
  return { default: { ...file, tiles: [...rest, { id: "cave-stone", solid: true, climbable: false }, { id: "calcite-vein", solid: true, climbable: false }] } };
});
vi.mock("../../../content/karten/riff.json", async (original) => {
  const { default: file } = await original<{ readonly default: { readonly legend: object; readonly rows: readonly string[] } }>();
  const isHollow = (x: number, y: number) => (y >= 23 && y <= 30 && x >= 40 && x <= 42) || (y >= 26 && y <= 30 && x >= 40 && x <= 62) || (y >= 31 && y <= 37 && x >= 54 && x <= 56) || (y >= 34 && y <= 37 && x >= 44 && x <= 56) || (y === 34 && x >= 7 && x <= 44);
  const isNear = (x: number, y: number) => [-3, -2, -1, 0, 1, 2, 3].some((dy) => [-3, -2, -1, 0, 1, 2, 3].some((dx) => isHollow(x + dx, y + dy)));
  const rows = file.rows.map((row, y) => [...row].map((sign, x) => (y < 23 || (x < 30 && sign === ".") ? sign : isHollow(x, y) ? "." : VEINS.some(([vx, vy]) => vx === x && vy === y) ? "V" : y > 23 && isNear(x, y) ? "S" : x > 30 && x < 72 && y > 23 ? "#" : sign)).join(""));
  return { default: { ...file, legend: { ...file.legend, S: "cave-stone", V: "calcite-vein" }, rows } };
});

const SIZE = BLOCK_TILES * TILE_SIZE;
const content = loadContent();
const { map } = content;
const terrainOf = (surfaceY: number) => {
  const water = { surfaceY, lowering: null, pools: [] };
  return readTerrain(createWorld(map, content.tiles)({ tileChanges: [], water }), water, map.startSurfaceY);
};
const TERRAIN = { nass: terrainOf(map.startSurfaceY), trocken: terrainOf(31) };
const TIDES = ["nass", "trocken"] as const;

function paint(patch: TerrainPatch, takesShade = true): TerrainBlock {
  const block = landscape.drawBlock({ ...patch, takesShade });
  if (!block) throw new Error("Block fehlt");
  return block;
}
const area = ({ data, width }: PixelImage, left: number, top: number, columns: number, rows: number) =>
  Array.from({ length: rows }, (_, y) => data.slice(((top + y) * width + left) * 4, ((top + y) * width + left + columns) * 4));

type Rgb = readonly [number, number, number];
/** Alle Farben eines Felds, `front` hell gemalt oder mit dem Dunkel darüber. */
function colors(tide: Tide, [x, y]: readonly [number, number], isLit: boolean): readonly Rgb[] {
  const [column, row] = [Math.floor(x / BLOCK_TILES), Math.floor(y / BLOCK_TILES)];
  const { front } = paint(patchAt(TERRAIN[tide], column, row), isLit);
  if (!front) throw new Error("Es fehlt der Fels");
  return area(front, (x % BLOCK_TILES) * TILE_SIZE, (y % BLOCK_TILES) * TILE_SIZE, TILE_SIZE, TILE_SIZE).flatMap((line) => Array.from({ length: TILE_SIZE }, (_, i) => [line[i * 4] ?? 0, line[i * 4 + 1] ?? 0, line[i * 4 + 2] ?? 0] as const));
}
/** Violett, nicht das Blaugrün des Wassers: Rot hält mit Grün mit. */
const isSpar = ([red, green, blue]: Rgb) => blue > 70 && blue > red * 1.25 && blue > green * 1.12 && red > green * 0.75;
const middle = (values: readonly number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
const brightness = (found: readonly Rgb[]) => middle(found.map(luminance));

describe.each(TIDES)("Kalkhöhlen, %s", (tide) => {
  it("Blöcke passen ohne Naht zusammen, auch ihr Dunkel", () => {
    const half = SIZE / 2;
    for (const [column, row] of [[4, 3], [5, 3], [6, 3], [5, 4], [5, 2]] as const) {
      const block = paint(patchAt(TERRAIN[tide], column, row));
      for (const [dx, dy] of [[0.5, 0], [0, 0.5]] as const) {
        const moved = paint(patchAt(TERRAIN[tide], column + dx, row + dy));
        const [columns, rows] = [dx > 0 ? half : SIZE, dy > 0 ? half : SIZE];
        for (const side of ["back", "front", "shade"] as const) {
          const [one, other] = [block[side], moved[side]];
          if (!one || !other) throw new Error(`${side} fehlt bei ${column},${row}`);
          expect(area(one, SIZE - columns, SIZE - rows, columns, rows), `${side} bei ${column},${row}`).toEqual(area(other, 0, 0, columns, rows));
        }
      }
    }
  });

  it("jede Ader ist blauviolett, der Fels daneben nicht", () => {
    for (const vein of VEINS) {
      expect(colors(tide, vein, true).filter(isSpar).length, `Ader ${vein.join()}`).toBeGreaterThan(90);
      expect(colors(tide, [vein[0] + 4, vein[1]], true).filter(isSpar).length, `Fels neben ${vein.join()}`).toBeLessThan(6);
    }
  });

  it("im Dunkeln schimmern Adern schwächer als im Licht, aber heller als der Fels", () => {
    for (const vein of VEINS) {
      const isVein = colors(tide, vein, true).map(isSpar);
      const [lit, dark] = [true, false].map((isLit) => brightness(colors(tide, vein, isLit).filter((_, i) => isVein[i])));
      const rock = brightness(colors(tide, [vein[0] + 4, vein[1]], false));
      expect(dark, `Ader ${vein.join()} im Dunkeln`).toBeLessThan((lit ?? 0) * 0.75);
      expect(dark, `Ader ${vein.join()} gegen Fels`).toBeGreaterThan(rock * 1.5);
    }
  });

  it("nimmt die Engine das Dunkel nicht, steckt es schon im Bild", () => {
    const patch = patchAt(TERRAIN[tide], 6, 3);
    const [split, whole] = [paint(patch), paint(patch, false)];
    expect(whole.shade).toBeUndefined();
    const { front, shade } = split;
    if (!front || !shade || !whole.front) throw new Error("Es fehlt ein Bild");
    for (let i = 0; i < front.data.length; i += 4) {
      if (front.data[i + 3] !== 255) continue;
      const amount = (shade.data[i + 3] ?? 0) / 255;
      expect(Math.abs((front.data[i] ?? 0) * (1 - amount) + (shade.data[i] ?? 0) * amount - (whole.front.data[i] ?? 0))).toBeLessThanOrEqual(1);
    }
  });

  it("die Figur bleibt auch ohne Lampe zu erkennen, mittags wie nachts", () => {
    const figure = art.drawPlayer(tide === "nass" ? "swim" : "idle", { slot: 0, local: true })[0];
    if (!figure) throw new Error("Die Figur fehlt");
    for (const minute of [720, 1380]) {
      const scene = new Scene(tide, minute, { x: 38 * 16, y: 25 * 16, width: 400, height: 110 });
      for (const column of [43, 48, 53, 58]) {
        const outline = scene.outlineOf(figure, column * 16, 31 * 16 - figure.height);
        expect(share(outline), `Feld ${column} um ${minute / 60} Uhr`).toBeGreaterThan(0.8);
      }
    }
  });

  it("Absprungkanten sind hell, und auf flachem Boden fehlt die Kante nirgends lange", () => {
    for (const minute of [720, 1380]) {
      const treads = new Scene(tide, minute, { x: 40 * 16, y: 28 * 16, width: 23 * 16, height: 64 }).treads().filter(({ row }) => row === 31);
      expect(treads.length).toBeGreaterThan(200);
      expect(middle(treads.filter(({ brink }) => brink === 1).map(({ contrast }) => contrast)), `um ${minute / 60} Uhr`).toBeGreaterThan(3);
      let [longest, run, last] = [0, 0, -2];
      for (const { x, contrast } of treads) {
        run = contrast >= 2 ? 0 : x === last + 1 ? run + 1 : 1;
        [longest, last] = [Math.max(longest, run), x];
      }
      expect(longest, `um ${minute / 60} Uhr`).toBeLessThanOrEqual(64);
    }
  });

  it("nachts wird es drinnen nicht dunkler als mittags", () => {
    const view = { x: 46 * 16, y: 27 * 16, width: 160, height: 60 };
    const [noon, night] = [720, 1380].map((minute) => {
      const scene = new Scene(tide, minute, view);
      return middle(Array.from({ length: 400 }, (_, i) => luminance(scene.colorAt(view.x + ((i * 37) % 160), view.y + ((i * 13) % 60)))));
    });
    expect(night).toBeGreaterThan((noon ?? 0) * 0.8);
  });
});

/** Derselbe Block mit anderen Feldern, in Karten-Koordinaten. */
function withTiles(patch: TerrainPatch, tileAt: (column: number, row: number, tile: string | null) => string | null): TerrainPatch {
  const span = Math.sqrt(patch.tiles.length);
  const border = (span - BLOCK_TILES) / 2;
  return { ...patch, tiles: patch.tiles.map((tile, i) => tileAt(patch.column - border + (i % span), patch.row - border + Math.floor(i / span), tile)) };
}
/** Eine Halle, ringsum nur Höhlenfels, sechs Felder hoch. */
const hall = (columns: number, rows: number) => columns >= 40 && columns < 56 && rows >= 25 && rows < 31;

describe("Kalkhöhlen", () => {
  it("die Probehöhle liegt nach dem Absenken wirklich trocken", () => {
    const scene = new Scene("trocken", 720, { x: 640, y: 400, width: 16, height: 16 });
    for (let column = 40; column <= 62; column++) for (let row = 26; row <= 30; row++) expect(scene.isWet(column, row), `${column},${row}`).toBe(false);
  });

  it("Himmel, Nebel, Sterne und Dunst bleiben draußen", () => {
    const inCave = caves();
    for (const { id, offsetY } of landscape.layers.filter(({ inFront }) => inFront)) {
      const { data, width, height } = landscape.drawLayer(id);
      const top = (id === "glints-dry" || id === "mist-dry" ? 31 : map.startSurfaceY) * TILE_SIZE + offsetY;
      let most = 0;
      for (let y = Math.max(0, 24 * TILE_SIZE - top); y < height; y++) {
        for (let x = 40 * TILE_SIZE; x < Math.min(width, 63 * TILE_SIZE); x++) {
          const [column, row] = [Math.floor(x / TILE_SIZE), Math.floor((y + top) / TILE_SIZE)];
          if (isOpen(column, row) && inCave(x, y + top) > 0.9) most = Math.max(most, data[(y * width + x) * 4 + 3] ?? 0);
        }
      }
      expect(most, `Ebene ${id}`).toBeLessThan(24);
    }
  });

  it("am Rand franst kein Rifffels hinein, auch nicht an einer Leiter", () => {
    const patch = withTiles(patchAt(TERRAIN.trocken, 5, 3), (x, y) => (x === 44 && y < 31 ? "ladder" : hall(x, y) ? null : CAVE_STONE));
    const { front } = paint(patch);
    if (!front) throw new Error("Es fehlt der Fels");
    // Der äußerste Bildpunkt unter der Decke ist im Höhlenfels immer hell. Rifffels ist dort fast schwarz.
    const edge: number[] = [];
    for (let x = 0; x < SIZE; x++) {
      if (x >= 4 * TILE_SIZE - 8 && x < 5 * TILE_SIZE + 8) continue;
      for (let y = 2 * TILE_SIZE; y > 0; y--) {
        const at = (y * SIZE + x) * 4;
        if (front.data[at + 3] !== 255) continue;
        edge.push(luminance([front.data[at] ?? 0, front.data[at + 1] ?? 0, front.data[at + 2] ?? 0]));
        break;
      }
    }
    expect(edge.length).toBeGreaterThan(80);
    expect(Math.min(...edge)).toBeGreaterThan(0.05);
  });

  it("ein Stück gewöhnlicher Kalk in der Halle ändert an Wand und Dunkel fast nichts", () => {
    const tileAt = (x: number, y: number) => (x === 48 && y === 28 ? "limestone" : x > 45 && x < 49 && y === 31 ? "limestone" : hall(x, y) ? null : CAVE_STONE);
    for (let x = 40; x < 56; x++) for (let y = 25; y < 31; y++) expect(caveShare(tileAt, x, y), `${x},${y}`).toBeGreaterThan(0.7);
    // Ein Gang darüber bleibt, wie er ist, im Fels wie im Kalk.
    for (const stone of ["rock", "limestone"]) expect(caveShare((x, y) => (y >= 18 && y < 21 ? null : y < 24 ? stone : tileAt(x, y)), 48, 19), `Gang in ${stone}`).toBe(0);
  });

  it("unter Brettern und Riffblöcken hängen keine Tropfsteine, unter dünnem Fels hängen sie ganz", () => {
    const patch = patchAt(TERRAIN.trocken, 5, 3);
    const backOf = (ledge: (row: number) => string | null) => {
      const { back } = paint(withTiles(patch, (x, y) => (x >= 42 && x < 47 ? ledge(y) : null) ?? (hall(x, y) ? null : CAVE_STONE)));
      if (!back) throw new Error("Es fehlt die Rückwand");
      return area(back, 2 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 4 * TILE_SIZE, 2 * TILE_SIZE).flatMap((line) => [...line]);
    };
    const differing = (one: readonly number[], other: readonly number[]) => one.filter((value, i) => Math.abs(value - (other[i] ?? 0)) > 24).length;
    const thick = backOf((row) => (row >= 25 && row <= 27 ? CAVE_STONE : null));
    const thin = backOf((row) => (row === 27 ? CAVE_STONE : null));
    const [blocks, planks] = ["dead-coral", "planks"].map((id) => backOf((row) => (row === 27 ? id : null)));
    if (!blocks || !planks) throw new Error("Es fehlt ein Bild");
    expect(differing(thick, thin)).toBeLessThan(40);
    expect(differing(thick, blocks)).toBeGreaterThan(300);
    expect(differing(planks, blocks)).toBeLessThan(40);
  });

  it("ein Steg bleibt ohne Lampe zu erkennen", () => {
    const patch = withTiles(patchAt(TERRAIN.trocken, 5, 3), (x, y) => (y === 28 && x >= 41 && x < 47 ? "planks" : hall(x, y) ? null : CAVE_STONE));
    const { front, back } = paint({ ...patch, ambient: patch.ambient.map(() => 0) }, false);
    if (!front || !back) throw new Error("Es fehlt ein Bild");
    const lumaAt = ({ data }: PixelImage, x: number, y: number) => luminance([data[(y * SIZE + x) * 4] ?? 0, data[(y * SIZE + x) * 4 + 1] ?? 0, data[(y * SIZE + x) * 4 + 2] ?? 0]);
    const edge = Array.from({ length: 5 * TILE_SIZE }, (_, i) => (lumaAt(front, 24 + i, 4 * TILE_SIZE) + 0.05) / (lumaAt(back, 24 + i, 4 * TILE_SIZE - 4) + 0.05));
    expect(middle(edge)).toBeGreaterThan(3);
  });

  it("fern der Höhle gibt es kein Dunkel", () => {
    expect(paint(patchAt(TERRAIN.trocken, 10, 2)).shade).toBeUndefined();
  });

  it("ohne Lampe bleibt Höhlenfels dunkel, damit ihn niemand für abbaubaren Kalk hält", () => {
    const patch = patchAt(TERRAIN.trocken, 5, 3);
    const inside = (id: string) => {
      const { front } = paint({ ...patch, tiles: patch.tiles.map((tile) => (tile === CAVE_STONE || tile === VEIN ? id : tile)) }, false);
      if (!front) throw new Error("Es fehlt der Fels");
      return middle(area(front, 0, 7 * TILE_SIZE + 4, SIZE, 10).flatMap((line) => [...line].filter((_, i) => i % 4 === 0)));
    };
    expect(inside(CAVE_STONE)).toBeLessThan(inside("limestone") * 0.6);
  });
});
