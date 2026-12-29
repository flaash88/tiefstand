import type { RemnantPool } from "../contracts";
import type { World } from "./world";

const DRY = 0;
const WET = 1;
const VISITED = 2;
const DRAINED = 3;

/**
 * Senkt jedes Becken so weit, dass nichts mehr ausläuft. Wasser wird dabei nie mehr, was wegläuft, versickert.
 *
 * Ein Feld läuft leer, wenn das Wasser von ihm aus einen Abfluss erreicht, ohne je über seine eigene Reihe zu steigen. Gesucht wird
 * andersherum, von den Abflüssen aus und vom tiefsten zum höchsten. So kommt jedes Feld nur einmal dran.
 */
export function settle(world: World, wet: readonly number[]): readonly RemnantPool[] {
  if (wet.length === 0) return [];
  const tight = world.tight();
  const columns = world.width - world.left;
  const lastRow = world.height - world.top - 1;
  const cells = new Uint8Array(tight.length);
  for (const index of wet) cells[index] = WET;
  const isOpen = (index: number) => tight[index] === 0 && cells[index] === DRY;

  /** Je Reihe die Felder, von denen aus das Wasser bis hierher sinken kann. */
  const drains: number[][] = Array.from({ length: lastRow + 1 }, () => []);
  for (const index of wet) {
    const column = index % columns;
    const row = (index - column) / columns;
    // Am Kartenrand beginnt das offene Meer.
    if (column === 0 || column === columns - 1 || isOpen(index - 1) || isOpen(index + 1) || (row < lastRow && isOpen(index + columns))) drains[row]?.push(index);
    else if (row > 0 && isOpen(index - columns)) drains[row - 1]?.push(index);
  }

  for (let level = lastRow; level >= 0; level--) {
    const reached = drains[level] ?? [];
    for (let index = reached.pop(); index !== undefined; index = reached.pop()) {
      if (cells[index] !== WET) continue;
      const column = index % columns;
      const row = (index - column) / columns;
      cells[index] = row <= level ? DRAINED : VISITED;
      const spread = (next: number, nextRow: number) => {
        if (cells[next] === WET) drains[Math.min(level, nextRow)]?.push(next);
      };
      if (column > 0) spread(index - 1, row);
      if (column < columns - 1) spread(index + 1, row);
      if (row > 0) spread(index - columns, row - 1);
      if (row < lastRow) spread(index + columns, row + 1);
    }
  }
  return poolsOf(world, cells, wet);
}

/** Teilt, was stehen bleibt, in zusammenhängende Seen, von links oben nach rechts unten. Gleiche Welten ergeben gleiche Spielstände. */
function poolsOf(world: World, cells: Uint8Array, wet: readonly number[]): readonly RemnantPool[] {
  const columns = world.width - world.left;
  const stays = (index: number) => cells[index] === WET || cells[index] === VISITED;
  const pools: RemnantPool[] = [];
  for (const start of Int32Array.from(wet).toSorted()) {
    if (!stays(start)) continue;
    const pool: number[] = [start];
    const take = (index: number) => {
      if (!stays(index)) return;
      cells[index] = DRAINED;
      pool.push(index);
    };
    cells[start] = DRAINED;
    for (const index of pool) {
      const column = index % columns;
      if (column > 0) take(index - 1);
      if (column < columns - 1) take(index + 1);
      take(index - columns);
      take(index + columns);
    }
    // Das erste Feld liegt am weitesten oben, denn gezählt wird zeilenweise.
    pools.push({ surfaceY: world.tileOf(start).y, cells: Array.from(Int32Array.from(pool).toSorted(), world.tileOf) });
  }
  return pools;
}
