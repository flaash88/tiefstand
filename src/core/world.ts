import type { MapFile, TileDef, TileId, WorldView } from "../contracts";

/** Zeichen, die in jeder Karte offenen Raum bedeuten. */
const OPEN = new Set([" ", "."]);

/** Liest die Karte einmal ein und liefert danach billig den Blick auf die Welt bei einem Pegel. */
export function createWorld(map: MapFile, tiles: readonly TileDef[]): (surfaceY: number) => WorldView {
  const defs = new Map(tiles.map((tile) => [tile.id, tile]));
  for (const id of Object.values(map.legend)) {
    if (!defs.has(id)) throw new Error(`Karte ${map.id}: Legende nennt unbekannte Kachel "${id}"`);
  }

  const width = map.rows[0]?.length ?? 0;
  const height = map.rows.length;
  const grid: (TileId | null)[] = map.rows.flatMap((row, y) => {
    if (row.length !== width) throw new Error(`Karte ${map.id}: Zeile ${y} ist ${row.length} statt ${width} Zeichen lang`);
    return Array.from({ length: width }, (_, x) => {
      const char = row.charAt(x);
      if (OPEN.has(char)) return null;
      const id = map.legend[char];
      if (id === undefined) throw new Error(`Karte ${map.id}: Zeichen "${char}" bei x=${x}, y=${y} fehlt in der Legende`);
      return id;
    });
  });

  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
  const tileAt = (x: number, y: number) => (inside(x, y) ? (grid[y * width + x] ?? null) : null);
  const isSolid = (x: number, y: number) => {
    if (!inside(x, y)) return true;
    const id = tileAt(x, y);
    return id !== null && defs.get(id)?.solid === true;
  };

  return (surfaceY) => ({
    mapId: map.id,
    width,
    height,
    tileAt,
    isSolid,
    // Vorläufig: Verbindung zum Meer und Restseen kommen mit F3.
    isWet: (x, y) => y >= surfaceY && !isSolid(x, y),
  });
}
