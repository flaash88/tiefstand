import { BLOCK_BORDER, BLOCK_TILES, TILE_SIZE, TILE_VARIANTS, type PixelImage, type TerrainPatch, type TileId } from "../../contracts";
import { paintBlock } from "./block";

/** Was man selbst hinbaut. Kennungen wie in content/kacheln.json. */
const BUILT: readonly TileId[] = ["planks", "ladder", "dead-coral"];
export const isBuilt = (tile: TileId) => BUILT.includes(tile);

const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;
/** Je Sorte eine Zeile, je Fassung eine Spalte. Dazwischen ist Platz, sonst hielten sie einander für Nachbarn, und Äste wüchsen ins nächste Bild. */
const rowOf = (kind: number) => kind * 3;
const columnOf = (variant: number) => variant * 2;
/** So tief unter Wasser wie das, was man meistens baut: nah an der Oberfläche, mit vollem Licht. */
const DEPTH = 2;

/** Ein Block mit allen Sorten, jede frei in Luft oder Wasser. So kostet alles zusammen nur zwei Blöcke. */
function patch(isWet: boolean): TerrainPatch {
  const tiles = Array.from({ length: SPAN * SPAN }, (): TileId | null => null);
  for (const [kind, tile] of BUILT.entries()) {
    for (let variant = 0; variant < TILE_VARIANTS; variant++) tiles[(rowOf(kind) + BLOCK_BORDER) * SPAN + columnOf(variant) + BLOCK_BORDER] = tile;
  }
  const startSurfaceY = -DEPTH - BLOCK_BORDER;
  const waterAbove = Float32Array.from(tiles, (_, i) => (isWet ? Math.floor(i / SPAN) - BLOCK_BORDER - startSurfaceY : -1));
  const lit = new Float32Array(SPAN * SPAN).fill(1);
  return { column: 0, row: 0, tiles, startSurfaceY, waterAbove, sun: lit, ambient: lit };
}

const painted = new Map<boolean, PixelImage>();

/**
 * Gebautes sieht als einzelne Kachel genauso aus wie später im Gelände, denn beides malt dieselbe Routine. Damit zeigt die
 * Vorschau beim Bauen das echte Stück.
 */
export function drawBuilt(tile: TileId, isWet: boolean, variant: number): PixelImage {
  const block = painted.get(isWet) ?? paintBlock(patch(isWet)).front;
  const data = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
  if (block) {
    painted.set(isWet, block);
    const [left, top] = [columnOf(variant % TILE_VARIANTS) * TILE_SIZE, rowOf(BUILT.indexOf(tile)) * TILE_SIZE];
    for (let y = 0; y < TILE_SIZE; y++) {
      const start = ((top + y) * block.width + left) * 4;
      data.set(block.data.subarray(start, start + TILE_SIZE * 4), y * TILE_SIZE * 4);
    }
  }
  return { width: TILE_SIZE, height: TILE_SIZE, data };
}
