/** Zeichnet die Karte Block für Block, wie mit Tinte von Hand. Rechnet nur Bildpunkte aus, ohne Browser. */
import type { TileDef, TileId, WorldView } from "../contracts";

/** Kantenlänge eines Blocks in Feldern, wie in `ChartState.seen`. */
export const INK_BLOCK = 16;

type Color = readonly [red: number, green: number, blue: number];
const INK: Color = [31, 45, 54];
const SHALLOW: Color = [122, 171, 170];
const DEEP: Color = [70, 128, 134];
const EARTH: Color = [203, 184, 146];
const FOAM: Color = [235, 240, 220];
const WOOD: Color = [126, 84, 48];
const WEED: Color = [52, 104, 74];
const STRAW: Color = [150, 128, 70];
const CORAL: Color = [150, 72, 66];
/** Strich an der Oberfläche von Meer und Restseen. */
export const SEA_LINE: Color = [30, 92, 102];

/** So breit ist die Schraffur höchstens, in Bildpunkten. So weit muss man über den Block hinausschauen. */
const HATCH = 10;
/** Bei dieser Feldgröße zittert die Hand so stark wie im Entwurf. Kleiner gezeichnet zittert sie weniger. */
const STEADY = 6;
/** Bis hierher reicht das Meer von hell bis dunkel, in Feldern. */
const DARKENS = 22;

const PLANTS: Readonly<Record<string, Color>> = { algae: WEED, "dry-algae": STRAW, coral: CORAL, "dead-coral": CORAL };
const DECKS: ReadonlySet<TileId> = new Set(["harbor-deck", "planks"]);
type Look = "open" | "rock" | "ladder" | "deck";

export interface Terrain {
  readonly world: Pick<WorldView, "tileAt" | "isSolid" | "isWet" | "isSeen">;
  readonly tiles: readonly TileDef[];
  /** Mit Nachkommastellen, während das Meer sinkt. */
  readonly surfaceY: number;
}

export interface InkedBlock {
  /** Kantenlänge in Bildpunkten. */
  readonly size: number;
  /** RGBA. Wo nichts gezeichnet ist, scheint das Papier durch. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  /** 1, wo man offenen Raum gesehen hat. Nur dort laufen Wasserlinien. */
  readonly open: Uint8Array;
}

export function hashAt(x: number, y: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Weiches Rauschen von 0 bis 1. `size` ist die Größe der Flecken. */
export function noiseAt(px: number, py: number, size: number): number {
  const [x, y] = [px / size, py / size];
  const [a, b] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - a, y - b];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  return (hashAt(a, b) * (1 - u) + hashAt(a + 1, b) * u) * (1 - v) + (hashAt(a, b + 1) * (1 - u) + hashAt(a + 1, b + 1) * u) * v;
}

/** So weit liegt die Wasserlinie an dieser Stelle über oder unter dem Pegel, in Bildpunkten. */
export const waveAt = (px: number) => Math.round(Math.sin(px / 5) * 0.8);

const inStep = (value: number, step: number) => ((value % step) + step) % step;

/**
 * `scale`: Bildpunkte je Feld. Alles hängt an der Stelle in der Welt, darum passen Nachbarblöcke nahtlos aneinander.
 * Was niemand gesehen hat, bleibt leer, und auch an seinem Rand verrät keine Linie, was dahinter liegt.
 */
export function inkBlock({ world, tiles, surfaceY }: Terrain, column: number, row: number, scale: number): InkedBlock {
  const size = INK_BLOCK * scale;
  const [left, top] = [column * INK_BLOCK, row * INK_BLOCK];

  /* ---- Felder nachschlagen, mit Rand ---- */

  const margin = Math.ceil((HATCH + 3) / scale) + 1;
  const span = INK_BLOCK + 2 * margin;
  const seen = new Uint8Array(span * span);
  const rock = new Uint8Array(span * span);
  const wet = new Uint8Array(span * span);
  const defs = new Map(tiles.map((tile) => [tile.id, tile]));
  const lookOf = (id: TileId | null, isSolid: boolean): Look => {
    if (id !== null && DECKS.has(id)) return "deck";
    if (id !== null && defs.get(id)?.climbable) return "ladder";
    return isSolid ? "rock" : "open";
  };
  const cellOf = (x: number, y: number) => (y - top + margin) * span + x - left + margin;
  for (let y = top - margin; y < top + INK_BLOCK + margin; y++) {
    for (let x = left - margin; x < left + INK_BLOCK + margin; x++) {
      if (!world.isSeen?.(x, y)) continue;
      const cell = cellOf(x, y);
      seen[cell] = 1;
      if (lookOf(world.tileAt(x, y), world.isSolid(x, y)) === "rock") rock[cell] = 1;
      else if (world.isWet(x, y)) wet[cell] = 1;
    }
  }

  /* ---- Weiche Kanten statt Kästchen ---- */

  const wide = size + 2 * HATCH;
  const known = new Float32Array(wide * wide);
  const solid = new Uint8Array(wide * wide);
  const watery = new Uint8Array(wide * wide);
  const wobble = Math.min(1, scale / STEADY) * 4;
  for (let j = 0; j < wide; j++) {
    for (let i = 0; i < wide; i++) {
      const [px, py] = [left * scale + i - HATCH, top * scale + j - HATCH];
      const x = (px + 0.5 + (noiseAt(px, py, 9) - 0.5) * wobble) / scale - 0.5;
      const y = (py + 0.5 + (noiseAt(px + 99, py, 9) - 0.5) * wobble * 0.75) / scale - 0.5;
      const [a, b] = [Math.floor(x), Math.floor(y)];
      const [f, g] = [x - a, y - b];
      const own = Math.floor(py / scale);
      let share = 0;
      let rocky = 0;
      let isWater = false;
      for (let corner = 0; corner < 4; corner++) {
        const [dx, dy] = [corner & 1, corner >> 1];
        const cell = cellOf(a + dx, b + dy);
        // Nur Gesehenes zählt mit. So entsteht am Rand des Bekannten nie eine Kante.
        if (seen[cell] !== 1) continue;
        const weight = (dx ? f : 1 - f) * (dy ? g : 1 - g);
        share += weight;
        if (rock[cell] === 1) rocky += weight;
        if (wet[cell] === 1 && b + dy <= own) isWater = true;
      }
      const at = j * wide + i;
      known[at] = share;
      if (share > 0 && rocky / share > 0.5) solid[at] = 1;
      if (isWater) watery[at] = 1;
    }
  }

  /* ---- Abstand zur nächsten offenen Stelle, in vier Richtungen ---- */

  const depth = new Uint8Array(wide * wide).fill(HATCH);
  const sweep = (start: number, step: number) => {
    let distance = HATCH;
    for (let k = 0, at = start; k < wide; k++, at += step) {
      distance = (known[at] ?? 0) > 0 && solid[at] === 0 ? 0 : Math.min(HATCH, distance + 1);
      if (distance < (depth[at] ?? 0)) depth[at] = distance;
    }
  };
  for (let k = 0; k < wide; k++) {
    sweep(k * wide, 1);
    sweep(k * wide + wide - 1, -1);
    sweep(k, wide);
    sweep((wide - 1) * wide + k, -wide);
  }

  /* ---- Tinte und Farbe ---- */

  const data = new Uint8ClampedArray(size * size * 4);
  const open = new Uint8Array(size * size);
  /** Legt eine Farbe über das, was schon da ist. */
  const lay = (at: number, color: Color, strength: number) => {
    const under = (data[at + 3] ?? 0) / 255;
    const alpha = under + strength * (1 - under);
    if (alpha <= 0) return;
    for (let k = 0; k < 3; k++) data[at + k] = ((data[at + k] ?? 0) * under * (1 - strength) + (color[k] ?? 0) * strength) / alpha;
    data[at + 3] = alpha * 255;
  };
  const surface = Math.round(surfaceY * scale);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const cell = (j + HATCH) * wide + i + HATCH;
      const share = known[cell] ?? 0;
      if (share === 0) continue;
      const [px, py] = [left * scale + i, top * scale + j];
      // Franst nach außen aus.
      if (share < 0.95 && hashAt(px, py) > (share - 0.12) * 1.5) continue;
      const at = (j * size + i) * 4;
      if (solid[cell] === 1) {
        const deep = depth[cell] ?? HATCH;
        lay(at, EARTH, deep < HATCH ? 0.75 : 0.3);
        if (deep <= 1) lay(at, INK, 0.95);
        else if (deep === 2 && noiseAt(px + 40, py, 6) > 0.55) lay(at, INK, 0.8);
        else if (deep < 4 + noiseAt(px, py, 5) * 6 && inStep(px + py, 5) === 0) lay(at, INK, 0.42);
        continue;
      }
      open[j * size + i] = 1;
      if (watery[cell] !== 1) continue;
      // Restseen liegen oft über dem Meer. Sie sind flach und bleiben hell.
      const dark = Math.max(0, Math.min(1, (py - surface) / (DARKENS * scale)));
      const tone: Color = [SHALLOW[0] + (DEEP[0] - SHALLOW[0]) * dark, SHALLOW[1] + (DEEP[1] - SHALLOW[1]) * dark, SHALLOW[2] + (DEEP[2] - SHALLOW[2]) * dark];
      lay(at, tone, 0.5 + 0.22 * dark);
      const isCrest = py > surface + 6 && inStep(py, 11) === 5 && inStep(px + inStep(py, 2) * 9 + Math.floor(noiseAt(px, py, 30) * 6), 34) < 6;
      if (isCrest && hashAt(Math.floor(px / 34), py) > 0.55) lay(at, FOAM, 0.5);
    }
  }

  /* ---- Wasserlinien der Restseen. Die des Meeres wandert und kommt darum in `chart.ts` dazu. ---- */

  const isAir = (x: number, y: number) => seen[cellOf(x, y)] === 1 && rock[cellOf(x, y)] !== 1 && wet[cellOf(x, y)] !== 1;
  for (let y = top - 1; y <= top + INK_BLOCK; y++) {
    if (y >= surfaceY && y < surfaceY + 1) continue;
    for (let x = left - 1; x <= left + INK_BLOCK; x++) {
      if (wet[cellOf(x, y)] !== 1 || !isAir(x, y - 1)) continue;
      // Am schrägen Ufer reicht das gemalte Wasser über sein Feld hinaus, die Linie geht mit.
      for (let px = Math.floor((x - 0.5) * scale); px < (x + 1.5) * scale; px++) {
        const [i, j] = [px - left * scale, (y - top) * scale];
        if (i < 0 || i >= size || watery[(j + HATCH + 1) * wide + i + HATCH] !== 1) continue;
        for (let line = j + waveAt(px); line < j + waveAt(px) + 2; line++) {
          if (line >= 0 && line < size && open[line * size + i] === 1) lay((line * size + i) * 4, SEA_LINE, 1);
        }
      }
    }
  }

  /* ---- Leitern, Stege, Pflanzen ---- */

  const dot = (px: number, py: number, color: Color, strength: number) => {
    const [i, j] = [px - left * scale, py - top * scale];
    if (i < 0 || j < 0 || i >= size || j >= size || (known[(j + HATCH) * wide + i + HATCH] ?? 0) < 0.4) return;
    lay((j * size + i) * 4, color, strength);
  };
  const plank = scale >= 5 ? 3 : 2;
  for (let y = top - 1; y <= top + INK_BLOCK; y++) {
    for (let x = left - 1; x <= left + INK_BLOCK; x++) {
      if (seen[cellOf(x, y)] !== 1) continue;
      const id = world.tileAt(x, y);
      if (id === null) continue;
      const [px, py] = [x * scale, y * scale];
      const look = lookOf(id, world.isSolid(x, y));
      if (look === "ladder") {
        const [near, far] = [scale >= 5 ? 1 : 0, scale >= 5 ? scale - 2 : scale - 1];
        for (let j = 0; j < scale; j++) {
          dot(px + near, py + j, INK, 0.85);
          dot(px + far, py + j, INK, 0.85);
          if (inStep(py + j, 3) === 1) for (let i = near + 1; i < far; i++) dot(px + i, py + j, INK, 0.7);
        }
      } else if (look === "deck") {
        for (let i = 0; i < scale; i++) {
          for (let j = 0; j < plank; j++) dot(px + i, py + j, j === 1 ? WOOD : INK, 0.92);
        }
        if (id === "harbor-deck" && inStep(x, 3) === 0) for (let j = plank; j < scale; j++) dot(px + Math.floor(scale / 3), py + j, INK, 0.6);
      }
      const plant = PLANTS[id];
      if (!plant) continue;
      const tall = Math.max(3, Math.min(9, scale - 1));
      const [stem, foot] = [px + Math.floor(scale / 3), look === "rock" ? py - 1 : py + scale - 1];
      for (let j = 0; j < tall; j++) dot(stem + (inStep(j + x, 3) === 0 ? 1 : 0), foot - j, plant, 0.95);
      dot(stem + 2, foot - Math.floor(tall / 2), plant, 0.95);
      dot(stem + 3, foot - Math.floor(tall / 2) - 1, plant, 0.95);
      dot(stem - 1, foot - 1, plant, 0.95);
    }
  }
  return { size, data, open };
}
