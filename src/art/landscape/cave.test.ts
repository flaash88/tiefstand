import { describe, expect, it, vi } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type PixelImage, type TerrainBlock, type TerrainPatch } from "../../contracts";
import { createWorld } from "../../core/world";
import { loadContent } from "../../engine/content";
import { patchAt, readTerrain } from "../../engine/landscape/terrain";
import { art } from "../index";
import { CAVE_STONE, VEIN } from "./cave";
import { landscape } from "./index";
import { luminance, Scene, share, type Tide } from "./testScene";

vi.setConfig({ testTimeout: 60_000 });

/** Eine Probehöhle unter dem Riff: ein Schacht, ein Gang, der nach dem Absenken trocken liegt, und darunter einer, der nass bleibt. */
const { VEINS } = vi.hoisted(() => ({ VEINS: [[45, 31], [52, 25], [60, 31], [48, 38]] as const }));
vi.mock("../../../content/kacheln.json", async (original) => {
  const { default: file } = await original<{ readonly default: { readonly tiles: readonly object[] } }>();
  const rest = file.tiles.filter((tile) => !["cave-stone", "calcite-vein"].includes((tile as { readonly id: string }).id));
  return { default: { ...file, tiles: [...rest, { id: "cave-stone", solid: true, climbable: false }, { id: "calcite-vein", solid: true, climbable: false }] } };
});
vi.mock("../../../content/karten/riff.json", async (original) => {
  const { default: file } = await original<{ readonly default: { readonly legend: object; readonly rows: readonly string[] } }>();
  const isHollow = (x: number, y: number) => (y >= 23 && y <= 30 && x >= 40 && x <= 42) || (y >= 26 && y <= 30 && x >= 40 && x <= 62) || (y >= 31 && y <= 37 && x >= 54 && x <= 56) || (y >= 34 && y <= 37 && x >= 44 && x <= 56);
  const isNear = (x: number, y: number) => [-3, -2, -1, 0, 1, 2, 3].some((dy) => [-3, -2, -1, 0, 1, 2, 3].some((dx) => isHollow(x + dx, y + dy)));
  const rows = file.rows.map((row, y) => [...row].map((sign, x) => (y < 23 ? sign : isHollow(x, y) ? "." : VEINS.some(([vx, vy]) => vx === x && vy === y) ? "V" : y > 23 && isNear(x, y) ? "S" : x > 30 && x < 72 && y > 23 ? "#" : sign)).join(""));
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

  it("nachts wird es drinnen nicht dunkler als mittags", () => {
    const view = { x: 46 * 16, y: 27 * 16, width: 160, height: 60 };
    const [noon, night] = [720, 1380].map((minute) => {
      const scene = new Scene(tide, minute, view);
      return middle(Array.from({ length: 400 }, (_, i) => luminance(scene.colorAt(view.x + ((i * 37) % 160), view.y + ((i * 13) % 60)))));
    });
    expect(night).toBeGreaterThan((noon ?? 0) * 0.8);
  });
});

describe("Kalkhöhlen", () => {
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
