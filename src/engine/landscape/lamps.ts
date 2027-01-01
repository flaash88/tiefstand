import { TILE_SIZE, type PixelImage } from "../../contracts";
import type { World } from "../../core/world";
import type { TileArea } from "../TileLayer";

/** Weiter leuchtet nichts, egal was in den Inhalten steht. So weit ringsum muss gesucht werden, was noch ins Bild scheint. */
const FARTHEST = 12;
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

/** Abstufungen im Bild. Dazwischen wird gepunktet, wie überall. */
const STEPS = 8;
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Bernsteinfarbener Schein. Die Deckkraft ist die Helligkeit, zwischen den Mitten der Felder geht sie weich über. */
export function drawLampLight({ size, values }: LampLight): PixelImage {
  const width = size * TILE_SIZE;
  const data = new Uint8ClampedArray(width * width * 4);
  const valueAt = (column: number, row: number) => (column < 0 || row < 0 || column >= size || row >= size ? 0 : (values[row * size + column] ?? 0));
  for (let y = 0; y < width; y++) {
    const fromTop = (y + 0.5) / TILE_SIZE - 0.5;
    const row = Math.floor(fromTop);
    const down = fromTop - row;
    for (let x = 0; x < width; x++) {
      const fromLeft = (x + 0.5) / TILE_SIZE - 0.5;
      const column = Math.floor(fromLeft);
      const along = fromLeft - column;
      const light =
        (valueAt(column, row) * (1 - along) + valueAt(column + 1, row) * along) * (1 - down) +
        (valueAt(column, row + 1) * (1 - along) + valueAt(column + 1, row + 1) * along) * down;
      if (light <= 0) continue;
      const threshold = ((DITHER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / DITHER.length;
      const level = Math.min(STEPS, Math.floor(light * STEPS + threshold));
      data.set([255, 176, 72, (level / STEPS) * 255], (y * width + x) * 4);
    }
  }
  return { width, height: width, data };
}
