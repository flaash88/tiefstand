import { TILE_SIZE, type PixelImage } from "../../contracts";
import type { World } from "../../core/world";
import type { TileArea } from "../TileLayer";

/** Weiter leuchtet nichts, egal was in den Inhalten steht. So weit ringsum muss gesucht werden, was noch ins Bild scheint. */
export const FARTHEST = 12;
/** So viel vom Licht davor bekommt die Oberfläche einer Wand ab. */
const ON_WALLS = 0.6;

export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly reach: number;
}

/** Licht einer Lampe, je Feld von 0 bis 1, in einem Quadrat mit ihr in der Mitte. */
export interface LampLight {
  readonly left: number;
  readonly top: number;
  readonly size: number;
  readonly values: Float32Array;
}

type LampWorld = Pick<World, "defAt" | "isInside" | "isSolid">;

export const shinesInto = ({ x, y, reach }: Lamp, { left, top, right, bottom }: TileArea): boolean => x >= left - reach && x <= right + reach && y >= top - reach && y <= bottom + reach;

/** Alles, was in diesen Ausschnitt leuchtet. */
export function lampsIn(world: LampWorld, { left, top, right, bottom }: TileArea): Lamp[] {
  const lamps: Lamp[] = [];
  for (let y = top - FARTHEST; y <= bottom + FARTHEST; y++) {
    for (let x = left - FARTHEST; x <= right + FARTHEST; x++) {
      const light = world.isInside(x, y) ? world.defAt(x, y)?.light : undefined;
      if (light === undefined) continue;
      const lamp = { x, y, reach: Math.min(light, FARTHEST) };
      if (shinesInto(lamp, { left, top, right, bottom })) lamps.push(lamp);
    }
  }
  return lamps;
}

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SLANTED = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/** Das Licht läuft von Feld zu Feld, um Ecken herum und nicht durch Wände. Die Wand selbst hat nur auf ihrer Seite etwas davon. */
export function spreadLamp(world: LampWorld, { x, y, reach }: Lamp): LampLight {
  const middle = Math.ceil(reach) + 1;
  const size = 2 * middle + 1;
  const [left, top] = [x - middle, y - middle];
  const ways = new Float32Array(size * size).fill(Infinity);
  const isOpen = (column: number, row: number) => !world.isSolid(left + column, top + row);
  const start = middle * size + middle;
  ways[start] = 0;
  const waiting = [start];
  for (let index = waiting.shift(); index !== undefined; index = waiting.shift()) {
    const [column, row] = [index % size, Math.floor(index / size)];
    const visit = (dx: number, dy: number, length: number) => {
      const way = (ways[index] ?? 0) + length;
      const next = (row + dy) * size + column + dx;
      if (way > reach || way >= (ways[next] ?? 0) - 1e-4) return;
      ways[next] = way;
      waiting.push(next);
    };
    for (const [dx, dy] of STRAIGHT) if (isOpen(column + dx, row + dy)) visit(dx, dy, 1);
    // Schräg nur, wo auch geradeaus nichts im Weg ist.
    for (const [dx, dy] of SLANTED) if (isOpen(column + dx, row + dy) && isOpen(column + dx, row) && isOpen(column, row + dy)) visit(dx, dy, Math.SQRT2);
  }
  const values = ways.map((way) => (way > reach ? 0 : 1 - way / (reach + 1)));
  const lit = values.slice();
  for (let row = 1; row < size - 1; row++) {
    for (let column = 1; column < size - 1; column++) {
      if (isOpen(column, row)) continue;
      const near = [...STRAIGHT, ...SLANTED].map(([dx, dy]) => values[(row + dy) * size + column + dx] ?? 0);
      lit[row * size + column] = Math.max(...near) * ON_WALLS;
    }
  }
  return { left, top, size, values: lit };
}

/** So viel ihrer Helligkeit behält eine Lampe, wenn andere zu ihr herüberscheinen: Zusammen wird es an ihr so hell wie bei einer allein. */
export function shareOf(light: LampLight, all: readonly LampLight[]): number {
  const middle = (light.size - 1) / 2;
  const [x, y] = [light.left + middle, light.top + middle];
  const sum = all.reduce((total, { left, top, size, values }) => {
    const [column, row] = [x - left, y - top];
    const isNear = column >= 0 && row >= 0 && column < size && row < size;
    return total + (isNear ? (values[row * size + column] ?? 0) : 0);
  }, 0);
  return sum > 0 ? 1 / sum : 1;
}

/** So hell ist es an dieser Stelle, von 0 bis 1. `x` und `y` in Feldern, die Mitte eines Felds liegt bei einem halben. */
export function brightnessAt({ left, top, size, values }: LampLight, x: number, y: number): number {
  const [fromLeft, fromTop] = [x - 0.5 - left, y - 0.5 - top];
  const [column, row] = [Math.floor(fromLeft), Math.floor(fromTop)];
  const [along, down] = [fromLeft - column, fromTop - row];
  const at = (dx: number, dy: number) => {
    const isInside = column + dx >= 0 && row + dy >= 0 && column + dx < size && row + dy < size;
    return isInside ? (values[(row + dy) * size + column + dx] ?? 0) : 0;
  };
  return (at(0, 0) * (1 - along) + at(1, 0) * along) * (1 - down) + (at(0, 1) * (1 - along) + at(1, 1) * along) * down;
}

/**
 * So viel ihrer Helligkeit behält eine Lampe an der Figur. `standing`: wie hell es dort schon durch feste Lampen ist. `carried`:
 * dasselbe durch andere Figuren. Die festen behalten ihr Licht, sonst flackerten sie, sobald jemand vorbeigeht.
 */
export const carriedShare = (standing: number, carried: number): number => Math.max(0, 1 - standing) / (1 + carried);

/** So stark kommt der warme Schein dazu: in der Sonne kaum, nachts und in Höhlen deutlich. */
const GLOW = { bright: 0.12, dark: 0.4 };
/** So viel nimmt eine Lampe der Nacht weg. Ganz hell wie am Tag wird es nicht. */
const OPENING = 0.82;
/** Die Flamme atmet ein wenig. */
const BREATH = 0.05;
const BREATH_SECONDS = 3.4;

/** Wie ihr Bild gerade deckt: als Schein auf der Welt und als Loch im Schleier. `dark`: wie dunkel es ohne sie wäre. */
export function lampAlpha(dark: number, share: number, seconds: number, phase: number, isCalm: boolean): { readonly glow: number; readonly hole: number } {
  const strength = share * (isCalm ? 1 : 1 + BREATH * Math.sin((seconds / BREATH_SECONDS + phase) * 2 * Math.PI));
  return { glow: (GLOW.bright + (GLOW.dark - GLOW.bright) * dark) * strength, hole: OPENING * dark * strength };
}

/** Abstufungen im Bild. Dazwischen wird gepunktet, wie überall. */
const STEPS = 8;
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Bernsteinfarbener Schein. Die Deckkraft ist die Helligkeit, zwischen den Mitten der Felder geht sie weich über. `into`: ein
 * gleich großes Bild, das übermalt wird. Das Licht an der Figur entsteht in jedem Bild neu, da soll kein Abfall liegen bleiben.
 */
export function drawLampLight({ size, values }: LampLight, into?: PixelImage): PixelImage {
  const width = size * TILE_SIZE;
  const data = into?.data ?? new Uint8ClampedArray(width * width * 4);
  /** Eine Zeile Helligkeit, je Feld, mit einem dunklen Feld davor und dahinter. */
  const line = new Float32Array(size + 2);
  for (let y = 0; y < width; y++) {
    const fromTop = (y + 0.5) / TILE_SIZE - 0.5;
    const row = Math.floor(fromTop);
    const down = fromTop - row;
    for (let column = 0; column < size; column++) {
      const above = row < 0 ? 0 : (values[row * size + column] ?? 0);
      const below = row + 1 >= size ? 0 : (values[(row + 1) * size + column] ?? 0);
      line[column + 1] = above * (1 - down) + below * down;
    }
    for (let x = 0; x < width; x++) {
      const fromLeft = (x + 0.5) / TILE_SIZE + 0.5;
      const column = Math.floor(fromLeft);
      const along = fromLeft - column;
      const light = (line[column] ?? 0) * (1 - along) + (line[column + 1] ?? 0) * along;
      const threshold = ((DITHER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / DITHER.length;
      const level = light <= 0 ? 0 : Math.min(STEPS, Math.floor(light * STEPS + threshold));
      const at = (y * width + x) * 4;
      data[at] = 255;
      data[at + 1] = 176;
      data[at + 2] = 72;
      data[at + 3] = (level / STEPS) * 255;
    }
  }
  return into ?? { width, height: width, data };
}
