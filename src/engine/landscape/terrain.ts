import { BLOCK_BORDER, BLOCK_TILES, type TerrainPatch, type TileDef, type TileId, type WaterState } from "../../contracts";
import type { World } from "../../core/world";
import type { TileArea } from "../TileLayer";
import { lampsIn, spreadLamp } from "./lamps";
import { lightIn } from "./light";

/** Was die Grafik über jedes Feld in einem Ausschnitt der Karte wissen muss, zeilenweise. */
export interface Terrain {
  /** Meeresspiegel vor dem ersten Absenken. */
  readonly startSurfaceY: number;
  readonly area: TileArea;
  /** Oberste Reihe der ganzen Karte. Darüber ist alles offen. */
  readonly top: number;
  readonly tiles: readonly (TileId | null)[];
  readonly waterAbove: Float32Array;
  readonly sun: Float32Array;
  readonly ambient: Float32Array;
}

const DRY = -1;
/** So hell wird es gleich neben einer Laterne, gemessen am Tageslicht. */
const LAMP_AMBIENT = 0.9;
const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;

/**
 * Ohne `wanted` die ganze Karte. In einer großen Welt dauert das zu lange, dann genügt, was gleich gemalt wird. Was `isPiece` nennt,
 * steht als eigenes Bild davor: Sein Feld malt das Gelände wie ein leeres, Schatten wirft es trotzdem.
 */
export function readTerrain(world: World, water: Pick<WaterState, "surfaceY" | "pools">, startSurfaceY: number, wanted?: TileArea, isPiece: (tile: TileDef) => boolean = () => false): Terrain {
  const whole = { left: world.left, top: world.top, right: world.width - 1, bottom: world.height - 1 };
  const area = wanted ? intersect(whole, wanted) : whole;
  const width = area.right - area.left + 1;
  const height = area.bottom - area.top + 1;
  const indexOf = (x: number, y: number) => (y - area.top) * width + x - area.left;
  const isShown = (x: number, y: number) => x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
  const tiles: (TileId | null)[] = [];
  const waterAbove = new Float32Array(width * height).fill(DRY);
  const [sea, solids] = [world.sea(), world.solids()];
  for (let y = area.top; y <= area.bottom; y++) {
    for (let x = area.left; x <= area.right; x++) {
      const def = world.defAt(x, y);
      tiles.push(def && isPiece(def) ? null : world.tileAt(x, y));
      const index = world.indexOf(x, y);
      if (y >= water.surfaceY && (solids[index] === 1 || sea[index] === 1)) waterAbove[indexOf(x, y)] = y - water.surfaceY;
    }
  }
  for (const { surfaceY, cells } of water.pools) {
    for (const { x, y } of cells) {
      if (isShown(x, y)) waterAbove[indexOf(x, y)] = y - surfaceY;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const [column, row] = [x + dx, y + dy];
        if (row < surfaceY || !isShown(column, row) || solids[world.indexOf(column, row)] !== 1) continue;
        const index = indexOf(column, row);
        if (waterAbove[index] === DRY) waterAbove[index] = row - surfaceY;
      }
    }
  }
  const { sun, ambient } = lightIn(area, world);
  for (const lamp of lampsIn(world, area)) {
    const { left, top, size, values } = spreadLamp(world, lamp);
    values.forEach((value, i) => {
      const [x, y] = [left + (i % size), top + Math.floor(i / size)];
      if (value > 0 && isShown(x, y)) ambient[indexOf(x, y)] = Math.max(ambient[indexOf(x, y)] ?? 0, value * LAMP_AMBIENT);
    });
  }
  return { startSurfaceY, area, top: world.top, tiles, waterAbove, sun, ambient };
}

const intersect = (a: TileArea, b: TileArea): TileArea => ({
  left: Math.max(a.left, Math.min(b.left, a.right)),
  top: Math.max(a.top, Math.min(b.top, a.bottom)),
  right: Math.min(a.right, Math.max(b.right, a.left)),
  bottom: Math.min(a.bottom, Math.max(b.bottom, a.top)),
});

/** Felder, die das Gelände kennen muss, um alle Blöcke von `first` bis `last` zu malen. */
export const areaOfBlocks = (first: { readonly column: number; readonly row: number }, last: { readonly column: number; readonly row: number }): TileArea => ({
  left: first.column * BLOCK_TILES - BLOCK_BORDER,
  top: first.row * BLOCK_TILES - BLOCK_BORDER,
  right: (last.column + 1) * BLOCK_TILES + BLOCK_BORDER - 1,
  bottom: (last.row + 1) * BLOCK_TILES + BLOCK_BORDER - 1,
});

/** `column` und `row` zählen Blöcke, links und über (0,0) negativ. */
export function patchAt(terrain: Terrain, column: number, row: number): TerrainPatch {
  const { area } = terrain;
  const width = area.right - area.left + 1;
  const left = column * BLOCK_TILES;
  const top = row * BLOCK_TILES;
  const tiles: (TileId | null)[] = [];
  const waterAbove = new Float32Array(SPAN * SPAN).fill(DRY);
  const sun = new Float32Array(SPAN * SPAN).fill(1);
  const ambient = new Float32Array(SPAN * SPAN).fill(1);
  for (let i = 0; i < SPAN * SPAN; i++) {
    const y = top - BLOCK_BORDER + Math.floor(i / SPAN);
    if (y < terrain.top) {
      tiles.push(null);
      continue;
    }
    const x = left - BLOCK_BORDER + (i % SPAN);
    // Neben und unter der Karte setzen sich ihre Randfelder fort.
    const from = (Math.min(y, area.bottom) - area.top) * width + Math.max(area.left, Math.min(x, area.right)) - area.left;
    tiles.push(terrain.tiles[from] ?? null);
    waterAbove[i] = terrain.waterAbove[from] ?? DRY;
    sun[i] = terrain.sun[from] ?? 0;
    ambient[i] = terrain.ambient[from] ?? 0;
  }
  return { column: left, row: top, startSurfaceY: terrain.startSurfaceY, tiles, waterAbove, sun, ambient };
}

/** Gleicher Ausschnitt, gleiches Bild: Dann muss nichts neu gemalt werden. */
export function samePatch(a: TerrainPatch, b: TerrainPatch): boolean {
  return a.tiles.every(
    (tile, i) =>
      tile === b.tiles[i] && a.waterAbove[i] === b.waterAbove[i] && a.sun[i] === b.sun[i] && a.ambient[i] === b.ambient[i],
  );
}
