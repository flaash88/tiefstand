import type { Vec2 } from "../../contracts";
import { ALGAE, CORAL, DEAD_CORAL, DRY_LIME, INK, LIME, STRAW, WOOD } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { at, TURN } from "../combat/beast";

/**
 * Was der Kalkrücken auf dem Rücken trägt. Alles liegt in eigenen Koordinaten fest, `a` nach vorn und `b` nach oben, ab der Mitte
 * der Unterkante. So wandern Bretter, Kalk und Bewuchs mit, wenn er sich neigt.
 */

/** Alte Farbe auf dem Holz, von Salz und Sonne fast weggewaschen. */
export const PAINT: Ramp = [0x16262c, 0x274148, 0x3f6163, 0x67857c, 0x9aac97];
const soaked = (ramp: Ramp): Ramp => ramp.map((color) => mix(color, 0x0f3d46, 0.3));
const WET_PAINT = soaked(PAINT);
const WET_WOOD = soaked(WOOD);
/** Grüner Belag auf Kalk und, ausgetrocknet, was davon übrig ist. */
const MOSS: Ramp = LIME.map((color, i) => mix(color, ALGAE[Math.min(5, i)] ?? 0, 0.55));
const DUSTY: Ramp = DRY_LIME.map((color, i) => mix(color, STRAW[Math.min(5, i)] ?? 0, 0.3));
/** Ausgeblichener als das Stroh im Riff, sonst sähe es nach Bernstein aus. */
const HAY: Ramp = STRAW.map((color) => mix(color, 0x9d9f9b, 0.38));
const BACK = -64;
const FRONT = 50;
const HEIGHT = 52;
const PLANKS = 7;
/** Vorn ist er abgebrochen, jedes Brett woanders. Von unten nach oben. */
const BROKEN = [43, 36, 40, 31, 37, 33, 28] as const;

export interface HullPlace {
  /** Mitte der Unterkante im Bild. */
  readonly foot: Vec2;
  /** Positiv: vorn tiefer. */
  readonly tilt: number;
}
export interface HullDress {
  /** Im Meer lebt der Bewuchs, an Land hängt er ausgebleicht herunter. */
  readonly isWet: boolean;
  /** Zeit für Halme, 0 bis 1. */
  readonly t: number;
  /** So oft ist er schon hart aufgeprallt. Fehlt es: noch nie. */
  readonly damage?: Damage;
}
/** Bei 3 hält nichts mehr zusammen. */
export type Damage = 0 | 1 | 2 | 3;

export function onHull({ foot, tilt }: HullPlace, a: number, b: number): Vec2 {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  return at(foot.x + a * cos + b * sin, foot.y + a * sin - b * cos);
}

/** Hinten läuft er spitz zu und hängt etwas durch, vorn ist er hoch und rund. */
function hullTop(a: number): number {
  const u = a < -4 ? (-4 - a) / (-4 - BACK) : (a + 4) / (FRONT + 4);
  if (u >= 1) return 0;
  return HEIGHT * (a < -4 ? (1 - u ** 2.1) ** 0.72 : (1 - u ** 3.2) ** 0.55);
}
const hullRim = (a: number) => (a < 0 ? -5 * (a / BACK) ** 2 : 0);

/** Kalkbuckel, die aus dem Rücken einen Hügel machen. `a`, `b`, Halbmesser. */
const KNOBS: readonly (readonly [number, number, number])[] = [
  // Der große Umriss, von hinten nach vorn.
  [-58, 11, 7], [-52, 23, 9], [-43, 33, 11], [-31, 42, 12], [-17, 49, 13], [-3, 51, 12], [9, 53, 10], [21, 48, 12], [32, 40, 9], [39, 29, 7],
  // Kleinere darauf und davor, damit nichts rund bleibt.
  ...Array.from({ length: 46 }, (_, i) => {
    const a = -60 + 102 * hash(i, 0, 950);
    return [a, hullTop(a) * (0.72 + 0.42 * hash(i, 1, 950)), 3 + 4.5 * hash(i, 2, 950) ** 1.6] as const;
  }),
];
/** Seepocken sitzen gern in Gruppen. */
const BARNACLES = [[-37, 20], [-33, 17], [-39, 15], [-5, 25], [-1, 28], [14, 31], [18, 28], [10, 27], [-20, 28], [-50, 9], [25, 21], [-15, 10], [-12, 12], [-26, 38], [3, 44], [16, 42]] as const;

const limeOf = (isWet: boolean): Ramp => (isWet ? LIME : DRY_LIME);

/** So hoch wölbt sich der Kalk an dieser Stelle zum Betrachter hin. 0: Hier ist keiner. */
function bulge(a: number, b: number): number {
  let height = 0;
  for (const [ka, kb, radius] of KNOBS) {
    const square = ((a - ka) / radius) ** 2 + ((b - kb) / (radius * 0.86)) ** 2;
    if (square < 1) height = Math.max(height, Math.sqrt(1 - square) * radius * 0.62 + 2);
  }
  // Nach unten läuft er in Zungen und Flecken aus.
  const share = (b - hullRim(a)) / (hullTop(a) - hullRim(a) + 0.01);
  if (hullTop(a) > 4 && share <= 1.02) {
    const film = noise(a / 9 + 40, b / 7 + 40, 951) * 0.72 + noise(a / 3.6 + 40, b / 3.2 + 40, 952) * 0.28 + (share - 0.66) * 1.05;
    if (film > 0.5) height = Math.max(height, 1 + Math.min(2.4, (film - 0.5) * 9));
  }
  return height === 0 ? 0 : height + (noise(a / 3 + 60, b / 2.6 + 60, 958) - 0.5) * 2.2;
}

/** Wie weit der Rumpf unter seinen Bezugspunkt reicht, wenn er so gedreht ist. */
export function reachBelow(tilt: number): number {
  const place = { foot: { x: 0, y: 0 }, tilt };
  const corners = [[BACK, -5], [FRONT, 0], [0, 0]] as const;
  return Math.max(...KNOBS.map(([a, b, radius]) => onHull(place, a, b).y + radius * 0.86), ...corners.map(([a, b]) => onHull(place, a, b).y));
}

/** Was an einer Stelle des Rumpfs zu sehen ist, ohne Licht. Das kommt erst dazu, wenn feststeht, wie er sich neigt. */
interface Cell {
  /** Gehört zum dunklen Loch vorn und liegt hinter allem, was darin wohnt. */
  readonly isInside?: boolean;
  /** Fehlt sie, gilt `flat`. */
  readonly ramp?: Ramp;
  readonly flat: number;
  readonly gain: number;
  readonly bias: number;
  /** Wohin die Fläche zeigt: nach vorn, nach oben, zum Betrachter. */
  readonly normal: readonly [number, number, number];
}

/** Wo er aufplatzt, `a`, `b` und Halbmesser. Mit jedem Aufprall kommt eine Stelle dazu, und die alten werden größer. */
const WOUNDS = [[8, 16, 8], [-24, 20, 8], [-6, 36, 9]] as const;
/** 0: heil. 1: Riss. 2: Loch. */
function woundAt(a: number, b: number, damage: Damage): 0 | 1 | 2 {
  let worst: 0 | 1 | 2 = 0;
  for (const [i, [wa, wb, radius]] of WOUNDS.entries()) {
    if (i >= damage) break;
    const size = radius * (1 + 0.22 * (damage - i - 1));
    const [da, db] = [a - wa, b - wb];
    const ragged = size * (0.75 + 0.5 * noise(Math.atan2(db, da) * 2.2 + 30, i * 7 + 30, 965));
    if (Math.hypot(da * 0.8, db) < ragged) return 2;
    // Von jedem Loch laufen drei Risse in Zacken davon.
    for (let ray = 0; ray < 3; ray++) {
      const angle = 0.5 + i * 0.8 + (ray * 2 * Math.PI) / 3;
      const along = da * Math.cos(angle) + db * Math.sin(angle);
      const across = db * Math.cos(angle) - da * Math.sin(angle);
      const zigzag = (Math.abs(((((along / 9) % 1) + 1) % 1) - 0.5) - 0.25) * 9;
      if (along > 0 && along < size * 3 && Math.abs(across - zigzag) < 1.3 - along / (size * 3)) worst = 1;
    }
  }
  return worst;
}

const GRID = { a: -76, b: -8, width: 136, height: 86 } as const;

function plankCell(a: number, b: number, share: number, isWet: boolean): Omit<Cell, "normal"> {
  if (b - hullRim(a) < 3) return { ramp: WOOD, flat: 0, gain: 0.2, bias: b - hullRim(a) > 2 ? 0.66 : b - hullRim(a) > 1 ? 0.44 : 0.1 };
  const row = share * PLANKS;
  const plank = Math.floor(row);
  const seam = row - plank;
  const length = 26 + 9 * hash(plank, 0, 953);
  const along = (a + 200 + plank * 17) / length;
  const board = Math.floor(along);
  const [fromJoint, tone] = [Math.floor((along - board) * length), hash(plank, board, 954)];
  const isPainted = plank < 4 && noise(a / 8 + 9, b / 4 + 9, 956) + (tone - 0.5) * 0.3 > 0.44;
  let bias = (tone - 0.5) * 0.16 + (noise(a / 7 + plank * 5, b * 1.3, 955) - 0.5) * 0.24 + 0.06;
  if (seam < 0.16 || fromJoint < 1) bias -= 0.32;
  else if (seam > 0.84) bias += 0.12;
  // Nägel links und rechts der Stöße.
  if (seam > 0.4 && seam < 0.62 && (fromJoint === 3 || fromJoint === Math.floor(length) - 3)) bias -= 0.3;
  // Der Kalk darüber wirft Schatten auf das Holz.
  if (bulge(a - 1, b + 1.6) > 0) bias -= 0.26;
  return { ramp: isPainted ? (isWet ? WET_PAINT : PAINT) : isWet ? WET_WOOD : WOOD, flat: 0, gain: 0.62, bias };
}

function cellAt(a: number, b: number, isWet: boolean, damage: Damage): Cell | null {
  const [rim, top] = [hullRim(a), hullTop(a)];
  const isHull = a >= BACK && a <= FRONT && b >= rim && b <= top;
  const share = isHull ? (b - rim) / (top - rim + 0.01) : 1;
  // Unten steht die Wand fast senkrecht, oben liegt sie flach.
  const up = clamp(share ** 1.7, 0, 0.97);
  const lean = clamp((hullTop(a + 2) - hullTop(a - 2)) / -8, -1, 1) * share * 0.7;
  const wall = [lean, up, Math.sqrt(Math.max(0.04, 1 - up * up - lean * lean))] as const;
  const lime = bulge(a, b);
  const wound = woundAt(a, b, damage);
  if (wound > 0 && (isHull || lime > 0)) {
    // Am unteren Rand des Lochs fängt gesplittertes Holz das Licht.
    const isSplinter = wound === 2 && woundAt(a, b - 1.6, damage) < 2;
    const isRib = wound === 2 && Math.abs(((a + b * 0.16 + 100) % 11) - 5) < 1.2;
    return { flat: isSplinter ? (WOOD[4] ?? 0) : isRib ? (WOOD[2] ?? 0) : INK, gain: 0, bias: 0, normal: wall };
  }
  const end = BROKEN[Math.min(PLANKS - 1, Math.floor(share * PLANKS))] ?? 30;
  if (lime > 0 && (a < end + 6 || b > 24 || !isHull)) {
    const [slopeA, slopeB] = [bulge(a + 1, b) - bulge(a - 1, b), bulge(a, b + 1) - bulge(a, b - 1)];
    const normal = [wall[0] - clamp(slopeA, -3, 3) * 0.42, wall[1] * 0.75 - clamp(slopeB, -3, 3) * 0.42, wall[2] + 0.25] as const;
    const size = Math.hypot(...normal);
    const pore = hash(Math.round(a / 1.4), Math.round(b / 1.4), 957) > 0.93 ? 0.2 : 0;
    // In den Ritzen sitzt im Meer grüner Belag, an Land Staub und altes Salz.
    const crevice = noise(a / 6 + 80, b / 5 + 80, 963) - Math.min(lime, 6) * 0.05;
    const ramp = crevice > 0.42 ? (isWet ? MOSS : DUSTY) : limeOf(isWet);
    return { ramp, flat: 0, gain: isWet ? 0.92 : 0.84, bias: 0.02 - pore, normal: [normal[0] / size, normal[1] / size, normal[2] / size] };
  }
  if (!isHull) return null;
  if (a > end) {
    // Drinnen ist es dunkel, nur die Spanten fangen etwas Licht.
    const isRib = Math.abs(((a + b * 0.16 + 100) % 8) - 4) < 1;
    return { flat: isRib ? (WOOD[share > 0.5 ? 2 : 1] ?? 0) : INK, isInside: true, gain: 0, bias: 0, normal: wall };
  }
  if (a > end - 1.2) return { flat: WOOD[4] ?? 0, gain: 0, bias: 0, normal: wall };
  return { ...plankCell(a, b, share, isWet), normal: wall };
}

/** Je Zustand ändert sich der Rumpf nie. Ihn für jedes Bild neu auszurechnen, wäre das Teuerste am ganzen Tier. */
type Grid = readonly (Cell | null)[];
const grids = new Map<string, Grid>();
function* makeGrid(isWet: boolean, damage: Damage): Generator<undefined, Grid> {
  const key = `${isWet} ${damage}`;
  const known = grids.get(key);
  if (known) return known;
  const made: (Cell | null)[] = [];
  for (let row = 0; row < GRID.height; row++) {
    for (let column = 0; column < GRID.width; column++) made.push(cellAt(GRID.a + column, GRID.b + row, isWet, damage));
    if (row % 3 === 2) yield;
  }
  grids.set(key, made);
  return made;
}
function gridOf(isWet: boolean, damage: Damage): Grid {
  const steps = makeGrid(isWet, damage);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Rechnet jeden Zustand des Rumpfs vorab aus, in kleinen Schritten von wenigen Millisekunden. */
export function* prepareHull(): Generator<undefined, void> {
  yield* makeGrid(true, 0);
  for (const damage of [0, 1, 2, 3] as const) yield* makeGrid(false, damage);
  piecesOf(gridOf(false, 3));
}

/** In diese Stücke bricht er. Jede Stelle gehört zum nächsten. */
const CHUNKS = [[-50, 12], [-34, 34], [-26, 8], [-10, 48], [-2, 20], [18, 46], [22, 14], [40, 28]] as const;
function chunkAt(a: number, b: number): number {
  let [best, nearest] = [0, Number.POSITIVE_INFINITY];
  for (const [i, [ca, cb]] of CHUNKS.entries()) {
    const distance = (a - ca) ** 2 + ((b - cb) * 1.2) ** 2;
    if (distance < nearest) [best, nearest] = [i, distance];
  }
  return best;
}
/** Zu welchem Stück jede Stelle gehört, je Raster einmal ausgerechnet. 255: ein loser Krümel, der sonst neben seinem Stück schweben würde. */
const pieces = new WeakMap<Grid, Uint8Array>();
function piecesOf(grid: Grid): Uint8Array {
  const known = pieces.get(grid);
  if (known) return known;
  const isOutside = (i: number) => grid[i] !== null && grid[i]?.isInside !== true;
  const made = Uint8Array.from(grid, (_, i) => (isOutside(i) ? chunkAt(GRID.a + (i % GRID.width), GRID.b + Math.floor(i / GRID.width)) : 255));
  const seen = new Set<number>();
  for (const start of made.keys()) {
    if (made[start] === 255 || seen.has(start)) continue;
    const together = [start];
    seen.add(start);
    for (const i of together) {
      const column = i % GRID.width;
      for (const next of [column > 0 ? i - 1 : -1, column < GRID.width - 1 ? i + 1 : -1, i - GRID.width, i + GRID.width]) {
        if (made[next] !== made[start] || seen.has(next)) continue;
        seen.add(next);
        together.push(next);
      }
    }
    if (together.length < 60) for (const i of together) made[i] = 255;
  }
  pieces.set(grid, made);
  return made;
}

function paintCells(canvas: Canvas, place: HullPlace, { isWet, damage = 0 }: HullDress, isInside: boolean, chunk?: number): void {
  const [cos, sin] = [Math.cos(place.tilt), Math.sin(place.tilt)];
  const grid = gridOf(isWet, damage);
  const parts = chunk === undefined ? undefined : piecesOf(grid);
  // Nur rund um den Rumpf oder das eine Stück, nicht über die ganze Fläche.
  const [middle, reach] = chunk === undefined ? [onHull(place, -8, 34), 82] : [onHull(place, CHUNKS[chunk]?.[0] ?? 0, CHUNKS[chunk]?.[1] ?? 0), 36];
  const paint = (x: number, y: number): void => {
    const [dx, dy] = [x - place.foot.x, y - place.foot.y];
    const [column, row] = [Math.round(dx * cos + dy * sin) - GRID.a, Math.round(dx * sin - dy * cos) - GRID.b];
    if (column < 0 || row < 0 || column >= GRID.width || row >= GRID.height) return;
    const cell = grid[row * GRID.width + column];
    if (!cell || (cell.isInside ?? false) !== isInside) return;
    if (parts && parts[row * GRID.width + column] !== chunk) return;
    if (!cell.ramp) {
      canvas.set(x, y, cell.flat);
      return;
    }
    const [forward, up, out] = cell.normal;
    const [nx, ny] = [forward * cos + up * sin, forward * sin - up * cos];
    const level = clamp(0.4 + 0.6 * (nx * -0.42 + ny * -0.76 + out * 0.42));
    canvas.set(x, y, pick(cell.ramp, level * cell.gain + cell.bias, x, y, 0.34));
  };
  const [left, top] = [Math.round(middle.x) - reach, Math.round(middle.y) - reach];
  for (let y = top; y <= Math.min(-1, top + 2 * reach); y++) for (let x = left; x <= left + 2 * reach; x++) paint(x, y);
}

function paintBarnacles(canvas: Canvas, place: HullPlace, { isWet, damage = 0 }: HullDress): void {
  const lime = limeOf(isWet);
  for (const [i, [a, b]] of BARNACLES.entries()) {
    if (woundAt(a, b, damage) > 0) continue;
    const { x, y } = onHull(place, a, b);
    const large = hash(i, 0, 960) > 0.45;
    canvas.sprite(Math.round(x) - 2, Math.round(y) - 2, large ? [".hh..", "hkkm.", "hmmmd", "mmmdd"] : [".h..", "hkm.", "mmd."], { h: lime[6] ?? 0, m: lime[4] ?? 0, d: lime[2] ?? 0, k: INK });
  }
}

/** Oberkante des Hügels an dieser Stelle. */
const crestAt = (a: number) => KNOBS.reduce((best, [ka, kb, radius]) => (Math.abs(a - ka) < radius ? Math.max(best, kb + radius * 0.86 * Math.sqrt(1 - ((a - ka) / radius) ** 2)) : best), hullTop(a));

/** Kurze Halme obenauf. Sie wiegen sich im Wasser und liegen an Land flach. */
const TURF_AT = [-52, -47, -40, -34, -29, -18, -12, -7, 5, 10, 15, 27, 31] as const;
function paintTurf(canvas: Canvas, place: HullPlace, { isWet, t }: HullDress): void {
  const ramp = isWet ? ALGAE : HAY;
  for (const [i, a] of TURF_AT.entries()) {
    const root = onHull(place, a, crestAt(a) - 1);
    for (let blade = 0; blade < 3; blade++) {
      const length = (isWet ? 6 : 4) + Math.round(hash(i, blade, 961) * (isWet ? 7 : 3));
      const lean = (blade - 1) * 0.5;
      for (let up = 0; up < length; up++) {
        const share = up / length;
        const sway = isWet ? Math.sin(t * TURN + i * 0.9 - share * 2) * share * 2.4 : 0;
        const [x, y] = isWet ? [root.x + blade * 1.6 - 2 + lean * up * 0.4 + sway, root.y - up] : [root.x + blade * 2 - 2 + (blade - 1) * up * 0.8, root.y - Math.sin(share * 2.6) * 3 + share * 2];
        canvas.set(x, y, ramp[share > 0.7 ? 4 : share > 0.3 ? 3 : 2] ?? 0);
      }
    }
  }
}

/** Zwei Korallen, damit man ihn wiedererkennt, wenn er morgen woanders liegt. */
function paintCorals(canvas: Canvas, place: HullPlace, isWet: boolean): void {
  const ramp = isWet ? CORAL : DEAD_CORAL;
  const branch = (from: Vec2, angle: number, length: number, depth: number, seed: number): void => {
    const to = at(from.x + Math.cos(angle) * length, from.y + Math.sin(angle) * length);
    canvas.line(from.x, from.y, to.x, to.y, ramp[2] ?? 0, depth > 1 ? 2 : 1);
    canvas.line(from.x - 0.5, from.y, to.x - 0.5, to.y, ramp[depth > 1 ? 3 : 4] ?? 0);
    if (depth === 0) {
      canvas.set(to.x, to.y, ramp[4] ?? 0);
      return;
    }
    for (const side of [-1, 1]) branch(to, angle + side * (0.35 + 0.3 * hash(seed, side, 962)), length * 0.74, depth - 1, seed * 2 + (side > 0 ? 1 : 0));
  };
  branch(onHull(place, -26, crestAt(-26) - 2), -Math.PI / 2 - 0.16 + place.tilt, 5.5, 3, 1);
  branch(onHull(place, 23, crestAt(23) - 2), -Math.PI / 2 + 0.24 + place.tilt, 4, 2, 3);
}

export function paintHull(canvas: Canvas, place: HullPlace, dress: HullDress): void {
  paintCorals(canvas, place, dress.isWet);
  paintTurf(canvas, place, dress);
  paintCells(canvas, place, dress, false);
  paintBarnacles(canvas, place, dress);
}

/** Das dunkle Loch vorn. Kommt vor allem, was darin steckt, und das vor `paintHull`. */
export const paintInside = (canvas: Canvas, place: HullPlace, dress: HullDress): void => paintCells(canvas, place, dress, true);

/** Er bricht auseinander. `age` läuft von 0 bis 1: Die Stücke fliegen davon, drehen sich und bleiben liegen. */
export function paintWreck(canvas: Canvas, place: HullPlace, dress: HullDress, age: number): void {
  for (const [i, [a, b]] of CHUNKS.entries()) {
    const middle = onHull(place, a, b);
    const start = onHull(place, -6, 24);
    const side = Math.sign(middle.x - start.x) || 1;
    const [away, rise] = [side * (24 + 44 * hash(i, 0, 966)) + (middle.x - start.x) * 0.5, 26 + 30 * hash(i, 1, 966)];
    // Wurf mit Boden: Was unten ankommt, rutscht nur noch ein Stück.
    const height = middle.y - rise * 4 * age * (1 - age * 0.9);
    const now = at(middle.x + away * (1 - (1 - age) ** 2), Math.min(-5, height + (age > 0.5 ? (age - 0.5) * 2 * -Math.min(0, height + 5) : 0)));
    const tilt = place.tilt + side * age * (1.2 + 2 * hash(i, 2, 966));
    // Die Lage des ganzen Rumpfs so wählen, dass genau dieses Stück an seiner Stelle liegt.
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    paintCells(canvas, { foot: at(now.x - (a * cos + b * sin), now.y - (a * sin - b * cos)), tilt }, dress, false, i);
  }
}

/** Schatten unter dem Rumpf, damit Beine darunter nicht im Leeren hängen. */
export function paintBelow(canvas: Canvas, place: HullPlace): void {
  for (let a = -44; a < 40; a += 0.5) {
    const depth = 7 * smooth(-44, -20, a) * smooth(40, 24, a);
    for (let down = 0; down < depth; down += 0.5) {
      const { x, y } = onHull(place, a, hullRim(a) - down);
      if (y < 0) canvas.set(x, y, INK);
    }
  }
}
