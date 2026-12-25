import type { GameState, MapFile, TileChange, TileDef, TileId, WorldView } from "../contracts";

/** Der Blick der Spiellogik: wie `WorldView`, dazu die Eigenschaften der Kacheln. */
export interface World extends WorldView {
  isClimbable(x: number, y: number): boolean;
  /** Eigenschaften der Kachel, undefined für offenen Raum. */
  defAt(x: number, y: number): TileDef | undefined;
  isInside(x: number, y: number): boolean;
  /** Kachel aus content/, bevor jemand etwas verändert hat. */
  originalAt(x: number, y: number): TileId | null;
}

/** Zeichen, die in jeder Karte offenen Raum bedeuten. */
const OPEN = new Set([" ", "."]);

/** Liest die Karte einmal ein und liefert danach billig den Blick auf die Welt zu einem Zustand. */
export function createWorld(
  map: MapFile,
  tiles: readonly TileDef[],
): (state: Pick<GameState, "water" | "tileChanges">) => World {
  const defs = new Map(tiles.map((tile) => [tile.id, tile]));
  for (const id of Object.values(map.legend)) {
    if (!defs.has(id)) throw new Error(`Karte ${map.id}: Legende nennt unbekannte Kachel "${id}"`);
  }

  const width = map.rows[0]?.length ?? 0;
  const height = map.rows.length;
  const original: (TileId | null)[] = map.rows.flatMap((row, y) => {
    if (row.length !== width) throw new Error(`Karte ${map.id}: Zeile ${y} ist ${row.length} statt ${width} Zeichen lang`);
    return Array.from({ length: width }, (_, x) => {
      const char = row.charAt(x);
      if (OPEN.has(char)) return null;
      const id = map.legend[char];
      if (id === undefined) throw new Error(`Karte ${map.id}: Zeichen "${char}" bei x=${x}, y=${y} fehlt in der Legende`);
      return id;
    });
  });

  // Nur ein Zwischenspeicher: Aus derselben Änderungsliste entsteht immer dasselbe Raster.
  const grids = new WeakMap<readonly TileChange[], readonly (TileId | null)[]>();
  const gridFor = (changes: readonly TileChange[]) => {
    const known = grids.get(changes);
    if (known) return known;
    const grid = [...original];
    for (const { x, y, tile } of changes) grid[y * width + x] = tile;
    grids.set(changes, grid);
    return grid;
  };

  const isInside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;

  return ({ water, tileChanges }) => {
    const grid = gridFor(tileChanges);
    const tileAt = (x: number, y: number) => (isInside(x, y) ? (grid[y * width + x] ?? null) : null);
    const defAt = (x: number, y: number) => {
      const id = tileAt(x, y);
      return id === null ? undefined : defs.get(id);
    };
    const isSolid = (x: number, y: number) => !isInside(x, y) || defAt(x, y)?.solid === true;
    return {
      mapId: map.id,
      width,
      height,
      tileAt,
      defAt,
      isInside,
      isSolid,
      isClimbable: (x, y) => defAt(x, y)?.climbable === true,
      // Vorläufig: Verbindung zum Meer und Restseen kommen mit F3.
      isWet: (x, y) => y >= water.surfaceY && !isSolid(x, y),
      originalAt: (x, y) => (isInside(x, y) ? (original[y * width + x] ?? null) : null),
    };
  };
}
