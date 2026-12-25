import { BLOCK_BORDER, BLOCK_TILES, type TerrainPatch, type TileId, type WaterState } from "../../contracts";
import type { World } from "../../core/world";
import { spreadLight } from "./light";

/** Was die Grafik über jedes Feld der Karte wissen muss, zeilenweise. */
export interface Terrain {
  /** Meeresspiegel vor dem ersten Absenken. */
  readonly startSurfaceY: number;
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly (TileId | null)[];
  readonly waterAbove: Float32Array;
  readonly sun: Float32Array;
  readonly ambient: Float32Array;
}

const DRY = -1;
const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;

export function readTerrain(world: World, water: Pick<WaterState, "surfaceY" | "pools">, startSurfaceY: number): Terrain {
  const { width, height } = world;
  const tiles: (TileId | null)[] = [];
  const solid = new Uint8Array(width * height);
  const waterAbove = new Float32Array(width * height).fill(DRY);
  const sea = world.sea();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      tiles.push(world.tileAt(x, y));
      if (world.isSolid(x, y)) solid[index] = 1;
      if (y >= water.surfaceY && (solid[index] === 1 || sea[index] === 1)) waterAbove[index] = y - water.surfaceY;
    }
  }
  for (const { surfaceY, cells } of water.pools) {
    for (const { x, y } of cells) {
      waterAbove[y * width + x] = y - surfaceY;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const index = (y + dy) * width + x + dx;
        const isShore = world.isInside(x + dx, y + dy) && solid[index] === 1 && waterAbove[index] === DRY;
        if (isShore && y + dy >= surfaceY) waterAbove[index] = y + dy - surfaceY;
      }
    }
  }
  return { startSurfaceY, width, height, tiles, waterAbove, ...spreadLight(solid, width, height) };
}

/** `column` und `row` zählen Blöcke. */
export function patchAt(terrain: Terrain, column: number, row: number): TerrainPatch {
  const { width, height } = terrain;
  const left = column * BLOCK_TILES;
  const top = row * BLOCK_TILES;
  const tiles: (TileId | null)[] = [];
  const waterAbove = new Float32Array(SPAN * SPAN).fill(DRY);
  const sun = new Float32Array(SPAN * SPAN).fill(1);
  const ambient = new Float32Array(SPAN * SPAN).fill(1);
  for (let i = 0; i < SPAN * SPAN; i++) {
    const y = top - BLOCK_BORDER + Math.floor(i / SPAN);
    if (y < 0) {
      tiles.push(null);
      continue;
    }
    const x = left - BLOCK_BORDER + (i % SPAN);
    const from = Math.min(y, height - 1) * width + Math.max(0, Math.min(x, width - 1));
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
