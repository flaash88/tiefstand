import { TILE_SIZE } from "../../contracts";
import { hash, noise, smooth } from "./pixels";

/** Was tief im Fels steckt: Schichten, Adern, alte Wasserstände, Hohlräume und Fossilien. Alles in Bildpunkten der Welt. */

const LAYER = 28;
/** So hoch stand das Grundwasser irgendwann einmal. Links hat es an derselben Stelle gestanden wie rechts. */
const WATER_TABLES = [221, 409, 503, 571] as const;
/** In jedem Feld dieses Rasters steckt höchstens ein Hohlraum. */
const HOLLOW = { width: 156, height: 108 };

/** Eine Bank im Gestein. Jede hat ihre eigene Art, keine zieht als glatte Fläche durchs ganze Bild. */
function bedAt(wx: number, bend: number): number {
  const index = Math.floor(bend / LAYER);
  const inside = bend - index * LAYER;
  const tone = (hash(index, 0, 77) - 0.35) * 0.26;
  switch (Math.floor(hash(index, 0, 851) * 5)) {
    case 1:
      // Dünne Lagen, eine für jeden Winter, in dem nichts passiert ist.
      return tone - (inside % 5 < 1 && noise(wx / 19, index * 7 + Math.floor(inside / 5), 852) > 0.4 ? 0.13 : 0);
    case 2: {
      // Kiesel, die ein Bach hier abgelegt hat.
      const [column, row] = [Math.floor(wx / 9), Math.floor(inside / 7)];
      const size = hash(column, row + index * 9, 853);
      const near = Math.hypot((wx - column * 9 - 4.5) / 3.6, (inside - row * 7 - 3.5) / 2.4);
      return size > 0.52 && near < size ? tone + (near > size - 0.32 ? -0.13 : 0.08) : tone;
    }
    case 3:
      // Schräg angewehter Sand.
      return every(wx * 0.45 + inside, 11) < 1 && noise(wx / 23, inside / 9, 854) > 0.45 ? tone + 0.13 : tone;
    case 4: {
      // Eine Muschelbank, lauter kleine Bögen.
      const [column, row] = [Math.floor(wx / 13), Math.floor(inside / 9)];
      const chance = hash(column, row + index * 9, 855);
      if (chance < 0.62) return tone;
      const [dx, dy] = [wx - column * 13 - 6, inside - row * 9 - 6];
      const away = Math.hypot(dx, dy * 1.3);
      return tone + (dy <= 0 && Math.abs(away - 2 - chance * 2) < 0.7 ? 0.16 : 0);
    }
    default:
      return tone;
  }
}

/** Helle Adern, die quer durch alles laufen. */
function veinAt(wx: number, wy: number): number {
  // Gestein reißt in Linien, nicht in Kringeln. Darum sind es zwei Scharen schräger Risse, die unterwegs zittern und abbrechen.
  const shake = noise(wx / 21, wy / 17, 861) * 26 + noise(wx / 6, wy / 6, 862) * 5;
  const steep = every(wx + wy * 0.42 + shake, 190);
  if (steep < 1.7 && noise(wx / 60, wy / 44, 863) > 0.46) return 0.26;
  const flat = every(wy - wx * 0.55 + shake, 150);
  return flat < 1.1 && noise(wx / 48, wy / 40, 864) > 0.6 ? 0.16 : 0;
}

/** Hier stand einmal Wasser. Es hat einen Rand hinterlassen wie in einer Tasse. */
function stainAt(wx: number, wy: number): number {
  for (const level of WATER_TABLES) {
    const below = wy - level - Math.round(noise(wx / 60, level, 871) * 3);
    if (below < 0 || below > 9) continue;
    if (below === 0) return noise(wx / 15, level, 872) > 0.36 ? 0.16 : 0;
    return noise(wx / 4, level, 873) > 0.5 + below * 0.03 ? -0.07 : 0;
  }
  return 0;
}

/** Ein ausgewaschener Hohlraum, `null` daneben. Innen schwarz, am Boden Kristalle, die nie jemand gesehen hat. */
function hollowAt(wx: number, wy: number, inner: number): number | null {
  const [column, row] = [Math.floor(wx / HOLLOW.width), Math.floor(wy / HOLLOW.height)];
  const chance = hash(column, row, 881);
  if (chance < 0.42) return null;
  const [rx, ry] = [11 + chance * 15, 5 + hash(column, row, 882) * 5];
  const dx = wx - (column + 0.25 + 0.5 * hash(column, row, 883)) * HOLLOW.width;
  const dy = wy - (row + 0.25 + 0.5 * hash(column, row, 884)) * HOLLOW.height;
  if (Math.abs(dx) > rx + 8 || Math.abs(dy) > ry + 8) return null;
  // Zur Oberfläche hin schrumpft er weg, statt angeschnitten zu werden.
  const away = Math.hypot(dx / rx, dy / ry) + (noise(wx / 6, wy / 5, 885) - 0.5) * 0.55 + (1 - inner) * 1.4;
  if (away > 1.22) return null;
  if (away > 1) return dy < 0 ? -0.06 : 0.14;
  const spike = hash(Math.floor(wx / 2), row, 886) * 5 * (1 - Math.abs(dx) / rx);
  const isCrystal = dy > 0 ? away > 0.92 - spike * 0.09 : away > 0.98 - spike * 0.04;
  return isCrystal ? 0.24 + 0.14 * hash(wx, wy, 887) : -1;
}

/** Wie viel heller oder dunkler es tief im Fels an dieser Stelle ist. `inner`: 0 an der Oberfläche, 1 tief drin. */
export function strataAt(wx: number, wy: number, inner: number): number {
  if (isFossil(wx, wy)) return 0.24 * inner;
  const hollow = hollowAt(wx, wy, inner);
  if (hollow !== null) return hollow * inner;
  // Gewellte Bänder, dazwischen feine helle Fugen.
  const bend = wy + noise(wx / 46, 0, 76) * 22 + noise(wx / 13, 1, 76) * 4;
  const seam = ((bend % LAYER) + LAYER) % LAYER < 1.2 && noise(wx / 17, wy / 17, 80) > 0.42 ? 0.1 : 0;
  // Um ein Fossil bleibt es ruhig, sonst sieht man es nicht.
  const calm = isNearFossil(wx, wy) ? 0.25 : 1;
  return (bedAt(wx, bend) + seam + (veinAt(wx, wy) + stainAt(wx, wy)) * calm) * inner;
}

type Shape = (dx: number, dy: number) => boolean;
interface Fossil {
  /** In Feldern. */
  readonly column: number;
  readonly row: number;
  /** Halbe Breite und Höhe, in der es liegt, in Bildpunkten. */
  readonly reach: readonly [number, number];
  readonly shape: Shape;
}

const spun = (angle: number, shape: Shape): Shape => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return (dx, dy) => shape(dx * cos + dy * sin, dy * cos - dx * sin);
};
export const every = (value: number, step: number) => ((value % step) + step) % step;

/** Ammonit. Logarithmische Spirale: Jede Windung ist um denselben Faktor größer als die davor. */
const ammonite = (radius: number): Shape => (dx, dy) => {
  const distance = Math.hypot(dx, dy);
  if (distance > radius) return false;
  const turn = Math.atan2(dy, dx);
  const rim = radius * 1.75 ** ((turn - Math.PI) / (2 * Math.PI));
  if (distance > rim || distance < 1.5) return false;
  const winding = every(Math.log(distance / rim) / Math.log(1.75), 1);
  const rib = Math.abs(((turn * 13 + winding * 2.2) / Math.PI) % 1);
  const width = distance * 0.56 * (1 - winding);
  return width < 2 || (distance > 9 && winding > 0.2 && winding < 0.8 && rib < 0.34);
};

/** Geradhorn: ein Tier, das sich das Aufrollen erspart hat. Spitze rechts, die Kammern werden zu ihr hin kürzer. */
const straightHorn: Shape = (dx, dy) => {
  const half = (34 - dx) * 0.15;
  if (dx < -34 || dx > 34 || Math.abs(dy) > half) return false;
  const bulge = dx + (1 - (dy / half) ** 2) * 2.5;
  return Math.abs(dy) > half - 1.2 || (dx > -20 && every(bulge * (1 + (dx + 34) * 0.005), 5) < 1.2) || (Math.abs(dy) < 0.7 && dx > -20);
};

/** Seelilie: Stiel aus Scheiben, oben eine Krone aus Armen. Eine Blume war sie nie. */
const seaLily: Shape = (dx, dy) => {
  if (dy > 2) return dy < 46 && Math.abs(dx - Math.sin(dy / 13) * 5) < 1.8 && every(dy, 4) < 2.6;
  if (dy > -5) return Math.abs(dx) < 4 + dy * 0.3;
  for (let arm = -3; arm <= 3; arm++) {
    const up = (-dy - 5) / 24;
    if (up > 1 - Math.abs(arm) * 0.07) continue;
    const at = arm * (1.2 + 5.6 * up ** 0.8) + Math.sin(up * 5 + arm) * 1.2;
    if (Math.abs(dx - at) < 0.8 || (up > 0.3 && every(dy, 4) < 1 && Math.abs(dx - at) < 2.4)) return true;
  }
  return false;
};

/** Trilobit: Kopfschild, zwölf Ringe, drei Streifen. */
const trilobite: Shape = (dx, dy) => {
  const half = 14 * Math.sqrt(Math.max(0, 1 - (dy / 22) ** 2));
  if (Math.abs(dx) > half) return false;
  if (Math.abs(dx) > half - 1.4) return true;
  if (dy < -8) return Math.hypot(dx, dy + 13) < 5 ? Math.hypot(dx, dy + 13) > 3.6 : Math.hypot(Math.abs(dx) - 8, dy + 11) < 1.5 || dy > -9.4;
  return every(dy + Math.abs(dx) * 0.35, 4) < 1.2 || Math.abs(Math.abs(dx) - 4.5) < 0.6;
};

/** Ein Ammonit, der es sich anders überlegt hat: erst eine Spirale, dann ein langer Haken. */
const hook: Shape = (dx, dy) => {
  const coil = Math.hypot(dx + 12, dy + 8);
  if (coil < 11) return Math.abs(every(coil - (Math.atan2(dy + 8, dx + 12) / (2 * Math.PI)) * 4.4, 4.4) - 2) < 0.8;
  const shaft = dy > -10 && dy < 12 ? Math.abs(dx) : dy >= 12 ? Math.abs(Math.hypot(dx - 9, dy - 12) - 9) : 99;
  if (dx > 24 || shaft > 3.4 || (dx > 9 && dy < 4)) return false;
  return shaft > 2.2 || every(dy + dx * 0.3, 4) < 1.2;
};

/** Seeigel mit fünf Nähten. Seine Stacheln liegen noch daneben, als hätte er sie nur abgelegt. */
const urchin: Shape = (dx, dy) => {
  const away = Math.hypot(dx, dy);
  const turn = Math.atan2(dy, dx);
  if (away > 12) return away < 26 && hash(Math.floor((turn / Math.PI) * 9), 0, 891) > 0.45 && away > 15 && Math.abs(every((turn / Math.PI) * 9, 1) - 0.5) * away < 1.6;
  if (away > 10.6 || away < 1.6) return true;
  const star = Math.abs(every((turn / (2 * Math.PI)) * 5, 1) - 0.5) * away;
  return star < 2.6 && star > 1.2 && every(away, 3) < 1.8;
};

/** Ein kleiner Fisch. Er schaut dem großen Skelett nach. */
const littleFish: Shape = (dx, dy) => {
  if (dx < -22 || dx > 24) return false;
  if (dx > 15) return Math.abs(Math.abs(dy) - (dx - 15) * 0.8) < 0.9;
  const half = 7.5 * Math.sin(((dx + 22) / 40) * Math.PI) ** 0.8;
  if (Math.abs(dy) > half + (dx > -6 && dx < 4 && dy < 0 ? 4 - Math.abs(dx + 1) * 0.6 : 0)) return false;
  if (Math.hypot(dx + 15, dy + 1) < 1.6 || Math.abs(dy) < 0.6 || Math.abs(dx + 11 - dy * dy * 0.05) < 0.7) return true;
  return dx > -9 && every(dx - Math.abs(dy) * 0.6, 3.4) < 1 && Math.abs(dy) < half;
};

/** Kammmuschel, aufgeklappt wie ein Fächer. */
const scallop: Shape = (dx, dy) => {
  const away = Math.hypot(dx, dy - 10);
  const turn = Math.atan2(10 - dy, dx) / Math.PI;
  if (dy > 7) return dy < 11 && Math.abs(dx) < 7 && (dy < 8.2 || dy > 9.8);
  if (away > 23 || turn < 0.12 || turn > 0.88) return false;
  return away > 21.4 + Math.sin(turn * 60) || every(turn * 17, 1) < 0.34;
};

/** Farn. Früher war hier also einmal Land. */
const fern: Shape = (dx, dy) => {
  const along = (dx + 30) / 60;
  if (along < 0 || along > 1) return false;
  const stem = dy + Math.sin(along * 2.6) * 12 - 6;
  if (Math.abs(stem) < 0.8) return true;
  const reach = 11 * Math.sin(Math.min(1, along * 1.15 + 0.12) * Math.PI) ** 0.7;
  return Math.abs(stem) < reach && every(dx - Math.abs(stem) * 0.7, 5) < 2.2 - Math.abs(stem) * 0.1;
};

/** Etwas Großes, das hier schon schwamm, als noch niemand Pegel gemessen hat: Schädel mit langer Schnauze, Wirbel, Rippen, Flossen und eine halbe Schwanzflosse. */
const skeleton: Shape = (left, dy) => {
  const dx = left + 100;
  if (dx < 0 || dx > 200) return false;
  const spine = -14 * Math.sin((dx / 200) * Math.PI) + 5;
  const off = dy - spine;
  if (dx < 46) {
    const jaw = dx < 24 ? 1 + dx * 0.12 : 4 + 9 * Math.sin(((dx - 24) / 22) * Math.PI * 0.8);
    const eye = Math.hypot(dx - 33, off + 2);
    if (eye < 5) return eye > 3.2;
    return Math.abs(off) < jaw && (Math.abs(off) > jaw - 1.6 || (Math.abs(off) < 0.8 && dx < 27) || (dx < 24 && Math.abs(off) < 2 && dx % 3 < 1));
  }
  if (Math.abs(off) < 2.4) return dx % 5 < 3.6;
  const belly = (dx - 50) / 82;
  if (belly > 0 && belly < 1 && off > 0) {
    const reach = 6 + 20 * Math.sin(Math.min(1, belly * 1.25) * Math.PI) ** 0.7;
    return off < reach && every(dx - off * 0.32, 6) < 1.5;
  }
  for (const [at, from, size] of [[70, 25, 20], [139, 3, 17]] as const) {
    const [u, v] = [dx - at - (off - from) * 0.7, off - from];
    if (v > 0 && v < size && Math.abs(u) < 5 - v * 0.14) return v % 4 < 2.8 && Math.abs(u % 3) < 2;
  }
  return dx > 176 && Math.abs(Math.abs(off) - (dx - 176) * 1.1) < 1.6;
};

/** Keines gleicht dem anderen. */
export const FOSSILS: readonly Fossil[] = [
  { column: 51.5, row: 14.6, reach: [40, 40], shape: ammonite(40) },
  { column: 43.25, row: 30.4, reach: [100, 42], shape: skeleton },
  { column: 22.5, row: 29.6, reach: [36, 18], shape: spun(-0.35, straightHorn) },
  { column: 69.4, row: 26.8, reach: [22, 50], shape: spun(0.25, seaLily) },
  { column: 88.4, row: 33.4, reach: [24, 24], shape: spun(0.6, trilobite) },
  { column: 57.6, row: 27.6, reach: [26, 26], shape: spun(-0.2, littleFish) },
  { column: 78.6, row: 31.4, reach: [30, 30], shape: hook },
  { column: 29.5, row: 35, reach: [26, 26], shape: urchin },
  { column: 69.2, row: 17.4, reach: [26, 26], shape: spun(-0.4, scallop) },
  { column: 61.5, row: 34.6, reach: [32, 26], shape: spun(0.15, fern) },
];

const isIn = (wx: number, wy: number, { column, row, reach }: Fossil, extra: number) =>
  Math.abs(wx - column * TILE_SIZE) <= reach[0] + extra && Math.abs(wy - row * TILE_SIZE) <= reach[1] + extra;

const isFossil = (wx: number, wy: number) => FOSSILS.some((fossil) => isIn(wx, wy, fossil, 0) && fossil.shape(wx - fossil.column * TILE_SIZE, wy - fossil.row * TILE_SIZE));
const isNearFossil = (wx: number, wy: number) => FOSSILS.some((fossil) => isIn(wx, wy, fossil, 5));

/** Ab dieser Tiefe beginnt das Innere, in Bildpunkten. */
export const INNER = 14;
export const innerAt = (depth: number) => smooth(INNER, 24, depth);
