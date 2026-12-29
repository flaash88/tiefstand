import type { World } from "../../core/world";
import type { TileArea } from "../TileLayer";

/** Die Sonne wird feiner gerechnet als ein Feld, sonst sind Schattenkanten zu grob. */
const FINE = 4;
/** So weit nach rechts wandert das Licht, während es ein Feld tiefer sinkt. */
const SUN_SLOPE = 0.5;
/** So viel vom Umgebungslicht bleibt nach einem Feld übrig: gerade, schräg. */
const KEPT_IN_OPEN = [0.86, 0.86 ** Math.SQRT2] as const;
const KEPT_IN_ROCK = [0.3, 0.3 ** Math.SQRT2] as const;
/** Feine Abstufung. Sonst müsste nach jedem Abbauen auch neu gemalt werden, wo man den Unterschied nie sieht. */
const LEVELS = 32;
/** Weiter reicht kein Licht um die Ecke: Nach so vielen Feldern ist es weniger als eine halbe Stufe. */
const REACH = Math.ceil(Math.log(0.5 / LEVELS) / Math.log(KEPT_IN_OPEN[0]));

const rounded = (value: number) => Math.round(value * LEVELS) / LEVELS;

export type LitWorld = Pick<World, "left" | "top" | "width" | "height" | "indexOf" | "solids">;

export interface Light {
  readonly sun: Float32Array;
  readonly ambient: Float32Array;
}

/**
 * Sonne und Umgebungslicht in einem Ausschnitt der Karte, je Feld ein Wert von 0 bis 1, zeilenweise. Das Ergebnis ist genau
 * dasselbe, als würde die ganze Karte gerechnet, nur schaut es bloß so weit, wie Licht wirklich reicht.
 */
export function lightIn(area: TileArea, world: LitWorld): Light {
  const around = {
    left: Math.max(world.left, area.left - REACH),
    top: Math.max(world.top, area.top - REACH),
    right: Math.min(world.width - 1, area.right + REACH),
    bottom: Math.min(world.height - 1, area.bottom + REACH),
  };
  const sun = castSun(around, world);
  const ambient = scatter(sun, around, world);
  const cut = (values: Float32Array) => {
    const [columns, width] = [around.right - around.left + 1, area.right - area.left + 1];
    const inner = new Float32Array(width * (area.bottom - area.top + 1));
    for (let i = 0; i < inner.length; i++) {
      const row = area.top - around.top + Math.floor(i / width);
      inner[i] = rounded(values[row * columns + area.left - around.left + (i % width)] ?? 0);
    }
    return inner;
  };
  return { sun: cut(sun), ambient: cut(ambient) };
}

/**
 * Schräg von links oben. Links neben der Karte scheint sie überall. Je tiefer eine Reihe über dem Ausschnitt liegt, desto weniger
 * zählt von links mit: Weiter als ein Feld je Reihe wandert das Licht nicht.
 */
function castSun(area: TileArea, world: LitWorld): Float32Array {
  const solids = world.solids();
  const width = area.right - area.left + 1;
  const sun = new Float32Array(width * (area.bottom - area.top + 1));
  const firstOf = (y: number) => Math.max(world.left, area.left - (area.bottom - y) - 1);
  const start = firstOf(world.top);
  const columns = (area.right - start + 1) * FINE;
  let above = new Float32Array(columns).fill(1);
  let line = new Float32Array(columns);
  let isFull = true;
  for (let y = world.top; y <= area.bottom; y++) {
    const from = firstOf(y);
    const row = world.indexOf(from, y);
    const isShown = y >= area.top;
    if (isFull) {
      const rock = solids.indexOf(1, row);
      // Über dem ersten Fels ist überall volles Licht.
      if (rock === -1 || rock > row + area.right - from) {
        if (isShown) sun.fill(1, (y - area.top) * width, (y - area.top + 1) * width);
        continue;
      }
      isFull = false;
    }
    const base = world.indexOf(start, y);
    const [first, last] = [(from - start) * FINE, columns];
    let brightest = 0;
    for (let fine = 0; fine < FINE; fine++) {
      for (let column = first; column < last; column++) {
        if (solids[base + (column >> 2)] === 1) {
          line[column] = 0;
          continue;
        }
        const straight = above[column] ?? 0;
        const light = straight * (1 - SUN_SLOPE) + (column === 0 ? 1 : (above[column - 1] ?? 0)) * SUN_SLOPE;
        line[column] = light;
        if (light > brightest) brightest = light;
        if (!isShown) continue;
        const x = start + (column >> 2) - area.left;
        if (x < 0) continue;
        const index = (y - area.top) * width + x;
        sun[index] = (sun[index] ?? 0) + light / (FINE * FINE);
      }
      [above, line] = [line, above];
    }
    // Tief im Fels ist es dunkel und bleibt es. Nur am linken Kartenrand kommt noch Licht herein.
    if (brightest === 0 && from > world.left) break;
  }
  return sun;
}

/** Jedes Feld bekommt das hellste Licht, das zu ihm findet, abgeschwächt nach Weg und Hindernissen. */
function scatter(sun: Float32Array, { left, top, right, bottom }: TileArea, world: LitWorld): Float32Array {
  const [width, height] = [right - left + 1, bottom - top + 1];
  const solids = world.solids();
  // Ein dunkler Rand ringsum erspart bei jedem Nachbarn die Frage, ob es ihn gibt.
  const stride = width + 2;
  const light = new Float32Array(stride * (height + 2));
  const [straight, slanted] = [new Float32Array(light.length), new Float32Array(light.length)];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y + 1) * stride + x + 1;
      const kept = solids[world.indexOf(left + x, top + y)] === 1 ? KEPT_IN_ROCK : KEPT_IN_OPEN;
      light[index] = sun[y * width + x] ?? 0;
      [straight[index], slanted[index]] = kept;
    }
  }
  const spread = (index: number, way: 1 | -1) => {
    const own = light[index] ?? 0;
    const near = Math.max(light[index - way] ?? 0, light[index - way * stride] ?? 0) * (straight[index] ?? 0);
    const far = Math.max(light[index - way * (stride + 1)] ?? 0, light[index - way * (stride - 1)] ?? 0) * (slanted[index] ?? 0);
    if (near > own || far > own) light[index] = Math.max(near, far);
  };
  // Um Ecken braucht es mehrere Durchgänge.
  for (let round = 0; round < 3; round++) {
    for (let y = 1; y <= height; y++) for (let x = 1; x <= width; x++) spread(y * stride + x, 1);
    for (let y = height; y > 0; y--) for (let x = width; x > 0; x--) spread(y * stride + x, -1);
  }
  const inner = new Float32Array(width * height);
  for (let y = 0; y < height; y++) inner.set(light.subarray((y + 1) * stride + 1, (y + 1) * stride + 1 + width), y * width);
  return inner;
}
