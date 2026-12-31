/** Kleine Bilder auf der Karte und das Papier darunter. */
import type { MapSignKind } from "../contracts";
import { hashAt, noiseAt } from "./chartInk";
import type { MarkKind } from "./chartView";

type Rows = readonly string[];

/** # Tinte, o Bernstein, O hell, w Papier, r Rost, t Türkis. */
const COLORS: Readonly<Record<string, string>> = { "#": "#1f2d36", o: "#f09a2a", O: "#ffc56a", w: "#f6eed6", r: "#8a4a34", t: "#2f7d88" };
export const PAPER = "#eee5cc";

export const SIGN_PICTURES: Readonly<Record<MapSignKind, Rows>> = {
  cross: ["##.....##", "###...###", ".###.###.", "..#####..", "...###...", "..#####..", ".###.###.", "###...###", "##.....##"],
  question: ["..#####..", ".##...##.", ".##...##.", ".....##..", "....##...", "....##...", ".........", "....##...", "....##..."],
  star: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..#####..", ".##...##.", ".#.....#."],
  anchor: ["...###...", "...#.#...", "...###...", ".#######.", "....#....", "#...#...#", "##..#..##", ".#######.", "...###..."],
  bubble: ["..#####..", ".#.....#.", "#..##...#", "#.#.....#", "#.......#", "#.......#", "#.......#", ".#.....#.", "..#####.."],
  warning: ["....#....", "...###...", "...#.#...", "..##.##..", "..#.#.#..", ".##.#.##.", ".#.....#.", "##..#..##", "#########"],
};
const FIGURE: Rows = ["..####...", ".######..", ".###tt#..", ".######..", ".ooooooo.", "oo.###.oo", "...###...", "..##.##..", "..#...#.."];
const PICTURES: Readonly<Record<MarkKind, Rows>> = {
  ...SIGN_PICTURES,
  restPlace: ["......o......", ".....oOo.....", ".....oOo.....", "....oOOOo....", "....oOOOo....", ".....ooo.....", "..#########..", ".##..###..##."],
  bundle: ["....###....", "...#o.o#...", "..#ooooo#..", ".#oOOoooo#.", ".#oOooooo#.", ".#ooooooo#.", "..#######.."],
  figure: FIGURE,
};
/** Wer mit unterwegs ist, trägt auf der Karte einen anderen Schal. */
const COMPANION: Rows = FIGURE.map((row, y) => (y === 4 || y === 5 ? row.replaceAll("o", "t") : row));

const HOUSE: Rows = [
  ".................#..........",
  "..............######........",
  "...........####rrrr####.....",
  "........####rrrrrrrrrr####..",
  ".....####rrrrrrrrrrrrrrr###.",
  "..##########################",
  "....#wwwwwwwwwwwwwwwwwwww#..",
  "....#wwwwwwwwwwwwwwwwwwww#..",
  "....#ww####wwwwwww####www#..",
  "....#ww#oo#wwwwwww#ww#www#..",
  "....#ww#oo#wwwwwww#ww#www#..",
  "....#ww####wwwwwww#ww#www#..",
  "....#wwwwwwwwwwwww#ww#www#..",
];

const BOAT: Rows = [".....#.........", ".....##........", "#....#........#", "##############.", ".#rrrrrrrrrr#..", "..##########..."];

/** Ein Punkt der Bilder ist so viele Bildpunkte der Karte groß. */
const DOT = 2;

function paint(context: CanvasRenderingContext2D, rows: Rows, left: number, top: number, dot: number): void {
  for (const [y, row] of rows.entries()) {
    for (const [x, sign] of [...row].entries()) {
      const color = COLORS[sign];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(left + x * dot, top + y * dot, dot, dot);
    }
  }
}

export const pictureOf = (kind: MarkKind, isCompanion = false): Rows => (isCompanion ? COMPANION : PICTURES[kind]);
export const pictureSize = (rows: Rows) => ({ width: (rows[0]?.length ?? 0) * DOT, height: rows.length * DOT });

/** Bild mit einem Rand aus Papier, damit es auch auf Schraffur zu erkennen ist. `x` und `y` sind seine Mitte. */
export function paintMark(context: CanvasRenderingContext2D, rows: Rows, x: number, y: number): void {
  const { width, height } = pictureSize(rows);
  const [left, top] = [Math.round(x - width / 2), Math.round(y - height / 2)];
  context.fillStyle = PAPER;
  for (const [j, row] of rows.entries()) for (const [i, sign] of [...row].entries()) if (sign !== ".") context.fillRect(left + i * DOT - 2, top + j * DOT - 2, DOT + 4, DOT + 4);
  paint(context, rows, left, top, DOT);
}

/** Das Pegelhaus, etwa so breit wie in der Welt. `x` ist seine Mitte, `y` sein Boden. */
export function paintHouse(context: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  const dot = Math.max(1, Math.round(width / 28));
  paint(context, HOUSE, Math.round(x - 14 * dot), Math.round(y) - HOUSE.length * dot, dot);
}

/** Das Boot, `y` ist der Wasserspiegel. */
export function paintBoat(context: CanvasRenderingContext2D, x: number, y: number): void {
  const { width, height } = pictureSize(BOAT);
  paint(context, BOAT, Math.round(x - width / 2), Math.round(y) + DOT * 2 - height, DOT);
}

/** Die eigenen Farben der Zeichen in der Auswahl, als Bild ohne Rand. */
export function paintSign(canvas: HTMLCanvasElement, kind: MapSignKind): void {
  const rows = SIGN_PICTURES[kind];
  canvas.width = rows[0]?.length ?? 0;
  canvas.height = rows.length;
  const context = canvas.getContext("2d");
  if (context) paint(context, rows, 0, 0, 1);
}

/* ---- Papier ---- */

/** So groß ist ein Stück Papierstruktur. Danach wiederholt sie sich, ohne sichtbaren Rand. */
const FIBRE = 192;
/** So breit dunkelt der Rand des Blatts nach. */
const EDGE = 26;

function fibre(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = FIBRE;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const image = context.createImageData(FIBRE, FIBRE);
  /** Rauschen, das an den Kanten des Stücks wieder von vorn beginnt. */
  const looped = (x: number, y: number, size: number) => {
    const count = FIBRE / size;
    const [a, b] = [Math.floor(x / size), Math.floor(y / size)];
    const [f, g] = [x / size - a, y / size - b];
    const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
    const at = (i: number, j: number) => hashAt(i % count, (j % count) + size * 7);
    return (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v;
  };
  for (let y = 0; y < FIBRE; y++) {
    for (let x = 0; x < FIBRE; x++) {
      const age = Math.max(0, looped(x, y, 64) * 0.5 + looped(x, y, 8) * 0.25 - 0.42) * 0.5;
      image.data.set([236 - 31 * age, 226 - 40 * age, 200 - 54 * age, 255], (y * FIBRE + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

let fibres: HTMLCanvasElement | null = null;

/** Ein gebrauchtes Blatt: nachgedunkelter Rand, zwei Falze und der Abdruck einer Tasse. */
export function paintPaper(canvas: HTMLCanvasElement, width: number, height: number): void {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = context.createPattern((fibres ??= fibre()), "repeat") ?? PAPER;
  context.fillRect(0, 0, width, height);

  const speck = (x: number, y: number, color: string, alpha: number) => {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  };
  for (let y = 0; y < height; y++) {
    const isMiddle = y >= EDGE && y < height - EDGE;
    for (let x = 0; x < width; x++) {
      if (isMiddle && x === EDGE) x = Math.max(EDGE, width - EDGE);
      const inset = Math.min(x, y, width - 1 - x, height - 1 - y);
      const age = Math.max(0, 1 - inset / EDGE) * 0.42 * (0.6 + noiseAt(x, y, 11));
      if (age > 0.02) speck(x, y, "#c4ab78", age);
    }
  }
  for (const fold of [Math.round(width / 3), Math.round((width * 2) / 3)]) {
    context.globalAlpha = 0.35;
    context.fillStyle = "#b4a07a";
    context.fillRect(fold, 0, 1, height);
    context.globalAlpha = 0.4;
    context.fillStyle = "#fffae8";
    context.fillRect(fold + 1, 0, 1, height);
  }
  const cup = { x: Math.round(width * 0.86), y: Math.round(height * 0.84), radius: 40 };
  for (let y = cup.y - 48; y < cup.y + 48; y++) {
    for (let x = cup.x - 48; x < cup.x + 48; x++) {
      const gap = Math.hypot(x - cup.x, y - cup.y) - cup.radius - noiseAt(x, y, 18) * 2;
      if (Math.abs(gap) < 1.6 || Math.abs(gap + 5) < 0.7) speck(x, y, "#96703e", 0.26 * noiseAt(x + 7, y, 22) + 0.06);
    }
  }
  context.globalAlpha = 1;
}
