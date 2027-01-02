import { ALGAE, INK } from "../stilprobe/palette";
import { type Canvas, hash } from "../stilprobe/pixels";

/**
 * Was die Flut zusammenschiebt: drei kleine Haufen, jeder ein Feld groß. Man geht hindurch. Was drin ist, sagt zuerst der Umriss:
 * Holz sperrt sich spitz in alle Richtungen, Blech steht kantig und gerippt, Tuch liegt rund und weich. Die Farben sind die aus der Tasche.
 */
const FLOTSAM: ReadonlySet<string | null> = new Set(["flotsam-wood", "flotsam-metal", "flotsam-cloth"]);
/** Kein Fels: Für Gelände, Licht und Bewuchs ist das Feld leer, auch wenn ein Haufen darin liegt. */
export const clearOfFlotsam = <Tile extends string>(tile: Tile | null): Tile | null => (FLOTSAM.has(tile) ? null : tile);

const FLOOR = 15;
const BARK = { light: 0xe3bd88, middle: 0xb98955, dark: 0x7d5838, cut: 0xf0d3a2 };
const TIN = { shine: 0xd3dde2, light: 0xa9b8c1, middle: 0x7c8d99, dark: 0x4f5e6a, rust: 0xb2583a, scab: 0x7d3b2c };
const SAIL = { light: 0xf5efdd, middle: 0xdcd3ba, dark: 0xb3a98f, fold: 0x857b64 };
const ROPE = { light: 0xc09a5e, dark: 0x7a5c36 };

type Spot = readonly [x: number, y: number];

/** Ein Ast, drei Bildpunkte stark, oben hell, das letzte Stück frisch gebrochen. Der dunkle Rand trennt ihn von dem dahinter. */
function stick(canvas: Canvas, [x0, y0]: Spot, [x1, y1]: Spot): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const isSteep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const grain: (readonly [x: number, y: number, color: number])[] = [];
  for (let step = 0; step <= steps; step++) {
    const [x, y] = [Math.round(x0 + ((x1 - x0) * step) / steps), Math.round(y0 + ((y1 - y0) * step) / steps)];
    const core = step === steps ? BARK.cut : step % 5 === 2 ? BARK.dark : BARK.middle;
    for (const [side, color] of [[-1, step === steps ? BARK.cut : BARK.light], [0, core], [1, BARK.dark]] as const) grain.push(isSteep ? [x + side, y, color] : [x, y + side, color]);
  }
  for (const [x, y] of grain) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) canvas.set(x + dx, y + dy, INK);
  for (const [x, y, color] of grain) canvas.set(x, y, color);
}

/** Je Fassung von hinten nach vorn. Die Enden ragen heraus, nie gleich hoch. */
const STICKS: readonly (readonly (readonly [Spot, Spot])[])[] = [
  [[[5, 13], [12, 4]], [[11, 13], [3, 5]], [[1, 13], [14, 11]]],
  [[[10, 13], [13, 4]], [[4, 13], [6, 3]], [[14, 13], [1, 9]]],
  [[[5, 13], [2, 5]], [[6, 13], [12, 3]], [[1, 11], [14, 13]]],
  [[[7, 13], [8, 2]], [[13, 13], [2, 6]], [[1, 13], [14, 9]]],
];

export function paintWoodFlotsam(canvas: Canvas, variant: number, isWet = false): void {
  for (const [from, to] of STICKS[variant % STICKS.length] ?? []) stick(canvas, from, to);
  settle(canvas, variant, isWet);
}

/** Je Fassung das Wellblech, das hinten lehnt: linke Kante, Breite, Höhe links und rechts. Davor liegt etwas anderes. */
const SHEETS: readonly { readonly left: number; readonly width: number; readonly tops: readonly [number, number]; readonly front: readonly string[]; readonly at: Spot }[] = [
  { left: 2, width: 10, tops: [3, 6], at: [6, 9], front: [".kkkkkkk.", "kssslllmk", "kslrrlmdk", "klrrxrmdk", "kmmrrmddk", ".kkkkkkk."] },
  { left: 5, width: 9, tops: [6, 4], at: [1, 9], front: ["..kkkkk..", ".kssssmk.", "kslkkkmdk", "ksmkkkrdk", ".kmmmrxk.", "..kkkkk.."] },
  { left: 1, width: 9, tops: [5, 3], at: [7, 8], front: [".kkkkkk.", "ksslllmk", "kkkkkkkk", "kslllmdk", "kslrmmdk", "kmrxrddk", ".kkkkkk."] },
  { left: 4, width: 10, tops: [4, 7], at: [1, 10], front: [".kkkkkkkk.", "ksllllmlmk", "kmrrmmmmdk", "kdxrddrddk", ".kkkkkkkk."] },
];
const SHEET_COLORS = { k: INK, s: TIN.shine, l: TIN.light, m: TIN.middle, d: TIN.dark, r: TIN.rust, x: TIN.scab };

export function paintMetalFlotsam(canvas: Canvas, variant: number, isWet = false): void {
  const sheet = SHEETS[variant % SHEETS.length];
  if (!sheet) return;
  const { left, width, tops, front, at } = sheet;
  for (let column = 0; column < width; column++) {
    const top = Math.round(tops[0] + ((tops[1] - tops[0]) * column) / (width - 1));
    const rib = [TIN.shine, TIN.middle, TIN.dark][column % 3] ?? TIN.middle;
    for (let y = top; y <= FLOOR; y++) {
      // Rost frisst von unten und von einer Ecke her.
      const isRusty = y > 9 + hash(column, variant, 2311) * 4 || (column > width - 4 && y < top + 1 + hash(column, variant, 2312) * 3);
      canvas.set(left + column, y, isRusty ? (column % 3 === 2 ? TIN.scab : TIN.rust) : rib);
    }
  }
  canvas.outline(INK);
  canvas.sprite(at[0], at[1], front, SHEET_COLORS);
  settle(canvas, variant, isWet);
}

/** Je Fassung ein Ballen: zusammengeschoben, mit Seil umwickelt, als Rolle, mit einem Zipfel. */
const BALES: readonly (readonly string[])[] = [
  [
    ".....kkk.kk.....",
    "....klllkllk....",
    "....klmdlmdk....",
    ".....krrrsk.....",
    "....kllmdldkk...",
    "..kkllmdllmmdk..",
    ".kllmmdlllmdrsk.",
    ".klmmdllmmdlrmsk",
    "klmmdflmmdfllsdk",
    "kddffkddffkddffk",
  ],
  [
    ".........kkk....",
    "...kkkkkkllmk...",
    "..klllrslllmdk..",
    ".kllllrsllmmdk..",
    ".kllmmrsmmmddkk.",
    "kllmddrsddllllmk",
    "klmmllrsllllmmdk",
    "kmmlllrslmmdddfk",
    "kddmmmrsmddffffk",
    ".kkfffrsfffkkkk.",
  ],
  [
    "................",
    "....kkkkkkkkk...",
    "...klllllrsllk..",
    "..kllmmmmrsmmdk.",
    ".klmkkkmmrsmmdk.",
    ".klkllmkdrsddfk.",
    ".klklkmkfrsffkk.",
    "klmkllmkkkkklllk",
    "kmddkkkmmlllmmdk",
    ".kffddddmmdddfk.",
  ],
  [
    "...........kkk..",
    "..........klldk.",
    ".........krrsdk.",
    "...kkkk.kllmdk..",
    "..klllmkllmdk...",
    ".kllmmdllmdkkkk.",
    ".klmrsllmddllldk",
    "klmdrsmmdllrrmdk",
    "kmdfmrrrrrrsddfk",
    ".kffkkddffkkffk.",
  ],
];
const BALE_COLORS = { k: 0x4a4436, l: SAIL.light, m: SAIL.middle, d: SAIL.dark, f: SAIL.fold, r: ROPE.light, s: ROPE.dark };

export function paintClothFlotsam(canvas: Canvas, variant: number, isWet = false): void {
  const rows = BALES[variant % BALES.length] ?? [];
  canvas.sprite(0, FLOOR + 1 - rows.length, rows, BALE_COLORS);
  settle(canvas, variant, isWet);
}

/** Was hier liegt, liegt schon länger: Unter Wasser wächst Tang daran, trocken weht Salzsand dagegen. */
function settle(canvas: Canvas, variant: number, isWet: boolean): void {
  if (isWet) {
    const root = [13, 2, 12, 14][variant % 4] ?? 2;
    for (const [dx, height] of [[-1, 3], [0, 5], [1, 2]] as const) {
      for (let step = 0; step < height; step++) canvas.set(root + dx + (step > 2 ? 1 : 0), FLOOR - step, ALGAE[step === height - 1 ? 4 : 3] ?? 0);
    }
    return;
  }
  for (let x = 0; x <= FLOOR; x++) {
    const high = Math.round(1.4 * Math.sin((x + variant * 5) / 2.6) + hash(x, variant, 2313) * 0.8);
    for (let y = 0; y < high; y++) canvas.set(x, FLOOR - y, y === high - 1 ? 0xd8cbb0 : 0xa49680);
  }
}
