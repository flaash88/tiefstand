import hollows from "../../../content/karten/kalkhoehlen.json";
import riff from "../../../content/karten/riff.json";
import { TILE_SIZE, type TileId } from "../../contracts";
import { clamp } from "../stilprobe/pixels";
import { clearOfFlotsam } from "../things/flotsam";
import { caveShare, VEIN } from "./cave";

/** Was sich aus der Karte ablesen lässt: Alles, was vor der Welt liegt, muss wissen, wo Fels ist und wo Luft. */

const LEGEND: Readonly<Record<string, TileId>> = riff.legend;
const LOWER: Readonly<Record<string, TileId>> = hollows.legend;

/** Das Riff und die Kalkhöhlen darunter, jeder Abschnitt dort, wo er selbst sagt. Ringsum setzt sich die unterste Reihe des Riffs fort, wie in `joinSections`. */
const TILES: readonly (readonly (TileId | null)[])[] = Array.from({ length: Math.max(riff.rows.length, hollows.y + hollows.rows.length) }, (_, row) =>
  Array.from(riff.rows[Math.min(row, riff.rows.length - 1)] ?? "", (above, column) => {
    const below = hollows.rows[row - hollows.y]?.[column - hollows.x];
    return clearOfFlotsam((below === undefined ? LEGEND[above] : LOWER[below]) ?? null);
  }),
);
export const COLUMNS = TILES[0]?.length ?? 0;
export const ROWS = TILES.length;

/** Was auf einem Feld der Karte steht, wie sie am Anfang ist. Treibgut zählt nicht, es ist kein Gelände. */
export const tileAt = (column: number, row: number): TileId | null => TILES[row]?.[column] ?? null;

const OPEN: ReadonlySet<TileId | null> = new Set([null, "ladder", "algae"]);
export const isOpen = (column: number, row: number) => row < 0 || (column >= 0 && column < COLUMNS && row < ROWS && OPEN.has(tileAt(column, row)));

/** Liest ein grobes Raster weich gemischt an jedem Bildpunkt. */
export function sampler(values: Float32Array, columns: number, cell: number): (x: number, y: number) => number {
  const rows = values.length / columns;
  return (x, y) => {
    const [u, v] = [clamp(x / cell - 0.5, 0, columns - 1), clamp(y / cell - 0.5, 0, rows - 1)];
    const [left, top] = [Math.floor(u), Math.floor(v)];
    const [right, bottom] = [Math.min(left + 1, columns - 1), Math.min(top + 1, rows - 1)];
    const across = u - left;
    const upper = (values[top * columns + left] ?? 0) * (1 - across) + (values[top * columns + right] ?? 0) * across;
    const lower = (values[bottom * columns + left] ?? 0) * (1 - across) + (values[bottom * columns + right] ?? 0) * across;
    return upper + (lower - upper) * (v - top);
  };
}

export const LOOSE = 0.35;
const DIGGABLE: ReadonlySet<TileId | null> = new Set(["limestone", "coral", VEIN]);
export const isDiggable = (column: number, row: number) => DIGGABLE.has(tileAt(column, row));

/**
 * Wie fest es an einer Stelle ist, 0 bis 1. `loose`: was abbaubarer Boden zählt. Dieses Bild ändert sich nicht, wenn man
 * abbaut, darum darf Farbe dort nur schwach liegen, sonst bleibt sie als Umriss in der Luft stehen.
 */
export function ground(loose = 1): (x: number, y: number) => number {
  const firmness = (column: number, row: number) => (isOpen(column, row) ? 0 : isDiggable(column, row) ? loose : 1);
  return sampler(Float32Array.from({ length: COLUMNS * ROWS }, (_, i) => firmness(i % COLUMNS, Math.floor(i / COLUMNS))), COLUMNS, TILE_SIZE);
}

/** Wie sehr eine Stelle zu den Kalkhöhlen gehört, 0 bis 1. */
export function caves(): (x: number, y: number) => number {
  return sampler(Float32Array.from({ length: COLUMNS * ROWS }, (_, i) => caveShare(tileAt, i % COLUMNS, Math.floor(i / COLUMNS))), COLUMNS, TILE_SIZE);
}

/** Wie viel Himmel ein Feld abbekommt, 0 bis 1. Fällt in Höhlen und in den Fels hinein ab. */
export function skylight(): (x: number, y: number) => number {
  const light = Float32Array.from({ length: COLUMNS * ROWS }, () => 0);
  for (let column = 0; column < COLUMNS; column++) for (let row = 0; row < ROWS && isOpen(column, row); row++) light[row * COLUMNS + column] = 1;
  const at = (column: number, row: number) => (row < 0 ? 1 : (light[Math.min(row, ROWS - 1) * COLUMNS + clamp(column, 0, COLUMNS - 1)] ?? 0));
  for (let pass = 0; pass < 12; pass++) {
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const near = Math.max(at(column - 1, row), at(column + 1, row), at(column, row - 1), at(column, row + 1));
        const own = row * COLUMNS + column;
        light[own] = Math.max(light[own] ?? 0, near - (isOpen(column, row) ? 0.1 : 0.34));
      }
    }
  }
  return sampler(light, COLUMNS, TILE_SIZE);
}
