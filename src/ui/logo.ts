import { Canvas, hash, mix } from "../art/stilprobe/pixels";
import { el, pixelArt } from "./dom";

/** Der Name des Spiels, von Hand gesetzt. Jeder Buchstabe steht auf derselben Grundlinie. */
const LETTERS: readonly (readonly string[])[] = [
  ["##########", "##########", "##..##..##", "#...##...#", ...Array.from({ length: 9 }, () => "....##...."), "...####...", "..######.."],
  [".##", ".##", "...", "...", "...", "###", "###", ...Array.from({ length: 7 }, () => ".##"), "####"],
  ["", "", "", "", "", "..####..", ".######.", "##....##", "##....##", "########", "########", "##......", "##....##", ".######.", "..####.."],
  ["..####", ".#####", ".##..#", ".##...", ".##...", "#####.", "#####.", ...Array.from({ length: 7 }, () => ".##..."), "####.."],
  ["", "", "", "", "", ".#####.", "#######", "##...##", "###....", ".#####.", "....###", "##...##", "##...##", "#######", ".#####."],
  ["", "", ".##..", ".##..", ".##..", "#####", "#####", ...Array.from({ length: 5 }, () => ".##.."), ".##.#", ".####", "..##."],
  ["", "", "", "", "", ".#####..", "#######.", "##...##.", ".....##.", ".######.", "#######.", "##...##.", "##...##.", "########", ".###.###"],
  ["", "", "", "", "", "###.###..", "########.", ".###..##.", ...Array.from({ length: 6 }, () => ".##...##."), "####.####"],
  [".....###", ".....###", "......##", "......##", "......##", "..######", ".#######", "###...##", ...Array.from({ length: 5 }, () => "##....##"), ".#######", "..###.##"],
];
const HEIGHT = 15;
const GAP = 2;
const EDGE = 2;

/** Trocken wie altes Elfenbein, nass wie alles unter Wasser. */
const DRY = [0xfcf4de, 0xf3ead4, 0xdccfae] as const;
const WET = [0x82c9b5, 0x4b9a94, 0x28767b] as const;
const FOAM = 0xffffff;
const INK = 0x08131b;
/** Bis zu dieser Zeile steht das Wasser im Namen, solange noch keine Schleuse offen ist, und danach. */
const TIDES = { high: 9, low: 13 };

/** Die Wasserlinie steht mitten im Namen und sinkt mit dem Meer. `sunk` läuft von 0 bis 1. */
export function drawLogo(sunk: number) {
  const width = LETTERS.reduce((sum, rows) => sum + widthOf(rows) + GAP, -GAP);
  const canvas = new Canvas(width + 2 * EDGE, HEIGHT + 2 * EDGE + 1, -EDGE, -EDGE);
  const line = Math.round(TIDES.high + (TIDES.low - TIDES.high) * sunk);
  const filled: { readonly x: number; readonly y: number }[] = [];
  let left = 0;
  for (const rows of LETTERS) {
    for (const [y, row] of rows.entries()) for (const [x, sign] of [...row].entries()) if (sign === "#") filled.push({ x: left + x, y });
    left += widthOf(rows) + GAP;
  }
  // Ein dunkler Saum, unten dicker: So steht der Name auch vor hellem Himmel.
  for (const { x, y } of filled) for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) canvas.set(x + dx, y + dy, INK);
  const isFilled = new Set(filled.map(({ x, y }) => `${x},${y}`));
  for (const { x, y } of filled) {
    // Die Kante schwappt um einen Bildpunkt.
    const level = line + (hash(x >> 2, 0, 71) > 0.6 ? 1 : 0);
    const [bright, middle, dark] = y < level ? DRY : WET;
    const isTop = !isFilled.has(`${x},${y - 1}`);
    const isBottom = !isFilled.has(`${x},${y + 1}`);
    const color = isTop ? bright : isBottom ? dark : middle;
    canvas.set(x, y, y === level ? FOAM : y > level ? mix(color, WET[2], ((y - level) / HEIGHT) * 0.6) : color);
  }
  return canvas.toImage();
}

const widthOf = (rows: readonly string[]) => Math.max(...rows.map(({ length }) => length));

export interface Logo {
  readonly node: HTMLElement;
  sink(sunk: number): void;
}

export function createLogo(title: string): Logo {
  const node = el("h1", "logo", pixelArt(drawLogo(0), 1));
  node.setAttribute("aria-label", title);
  let shown = 0;
  return {
    node,
    sink(sunk) {
      const step = Math.round(sunk * (TIDES.low - TIDES.high));
      if (step === shown) return;
      shown = step;
      node.replaceChildren(pixelArt(drawLogo(sunk), 1));
    },
  };
}
