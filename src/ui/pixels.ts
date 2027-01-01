import type { PixelImage } from "../contracts";
import { pixelArt } from "./dom";

/** Bilder, die nur die Oberfläche braucht: Mauszeiger und Menüzeichen. Gegenstände und Knöpfe kommen aus src/art. */

const COLORS: Readonly<Record<string, readonly [number, number, number, number]>> = {
  o: [11, 30, 42, 255],
  x: [243, 234, 212, 255],
  b: [255, 179, 71, 255],
  f: [243, 234, 212, 120],
  s: [11, 30, 42, 110],
};

function draw(rows: readonly string[]): PixelImage {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((sign, x) => data.set(COLORS[sign] ?? [0, 0, 0, 0], (y * width + x) * 4)));
  return { width, height: rows.length, data };
}

const ARROW = [
  "oo..........",
  "oxo.........",
  "oxxo........",
  "oxxxo.......",
  "oxxxxo......",
  "oxxxxxo.....",
  "oxxxxxxo....",
  "oxxxxxxxo...",
  "oxxxxooooo..",
  "oxxoxo......",
  "oxo.oxo.....",
  "oo..oxo.....",
  ".....oo.....",
];

/** `mark` ist die Farbe der vier Striche, `edge` ihr Rand. */
const cross = (mark: string, edge: string, middle: string) =>
  [
    ".....eee.....",
    ".....eme.....",
    ".....eme.....",
    ".....eme.....",
    ".....eee.....",
    "eeeee...eeeee",
    "emmme.c.emmme",
    "eeeee...eeeee",
    ".....eee.....",
    ".....eme.....",
    ".....eme.....",
    ".....eme.....",
    ".....eee.....",
  ].map((row) => row.replaceAll("m", mark).replaceAll("e", edge).replaceAll("c", middle));

const HAND = [
  "....oo.......",
  "...obbo......",
  "...obbo......",
  "...obboooo...",
  "...obbobbooo.",
  ".oooobbbbobbo",
  "obbobbbbbbbbo",
  "obbbbbbbbbbbo",
  ".obbbbbbbbbbo",
  "..obbbbbbbbo.",
  "..obbbbbbbbo.",
  "...oooooooo..",
];

const OPEN_HAND = [
  "....ooooo....",
  "..oobbobbooo.",
  ".obbobbobbobo",
  ".obbobbobbobo",
  "..obbbbbbbobo",
  "oo.obbbbbbbbo",
  "obbobbbbbbbbo",
  "obbbbbbbbbbbo",
  ".obbbbbbbbbo.",
  "..obbbbbbbbo.",
  "...obbbbbbo..",
  "...obbbbbbo..",
  "...oooooooo..",
];
const FIST = [
  ".............",
  ".............",
  ".............",
  "...oooooooo..",
  "..obbobbobboo",
  "..obbobbobbbo",
  ".oobbbbbbbbbo",
  "obbbbbbbbbbbo",
  "obbbbbbbbbbo.",
  ".obbbbbbbbbo.",
  "..obbbbbbbo..",
  "...obbbbbbo..",
  "...oooooooo..",
];

const MENU = draw([
  "oooooooooooo",
  "xxxxxxxxxxxx",
  "xxxxxxxxxxxx",
  "oooooooooooo",
  "............",
  "oooooooooooo",
  "xxxxxxxxxxxx",
  "xxxxxxxxxxxx",
  "oooooooooooo",
]);
export const drawMenu = () => MENU;

/** Gefaltetes Blatt mit einem Weg und einem Kreuz darauf. */
const CHART = draw([
  "xxx......xxx.",
  "xxxxx..xxxxxx",
  "xxxxxxxxxxbxb",
  "xooxxxxxxxxbx",
  "xxxooxxxxxbxb",
  "xxxxxoxoxxxxx",
  "xxxxxxxxoxxxx",
  "xxxxxxxxxxxxx",
  "xxx.xxxxxxxxx",
  ".....xxxx.xxx",
]);
export const drawChartSign = () => CHART;

const MOUSE = [
  "...ooooo...",
  ".oollorroo.",
  "ollllorrrro",
  "ollllorrrro",
  "ollllorrrro",
  "ooooooooooo",
  "oxxxxxxxxxo",
  "oxxxxxxxxxo",
  "oxxxxxxxxxo",
  "oxxxxxxxxxo",
  ".oxxxxxxxo.",
  "..ooxxxoo..",
  "....ooo....",
];
/** Eine Maus, bei der eine Taste in Messing leuchtet. */
export const drawMouse = (pressed: "left" | "right") =>
  draw(MOUSE.map((row) => row.replaceAll("l", pressed === "left" ? "b" : "x").replaceAll("r", pressed === "right" ? "b" : "x")));

/** Vergrößerung, damit ein Zeiger so grob wirkt wie die Welt. */
const SCALE = 2;

/** CSS-Wert für `cursor`. Auf dichten Bildschirmen mit doppelt so vielen Bildpunkten, damit die Kanten scharf bleiben. */
function cursor(rows: readonly string[], [x, y]: readonly [number, number], fallback: string): string {
  const url = (scale: number) => {
    const small = pixelArt(draw(rows), 1);
    const large = document.createElement("canvas");
    large.width = small.width * scale;
    large.height = small.height * scale;
    const context = large.getContext("2d");
    if (!context) return "";
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, large.width, large.height);
    return `url(${large.toDataURL()})`;
  };
  return `image-set(${url(SCALE)} 1x, ${url(SCALE * 2)} 2x) ${x * SCALE} ${y * SCALE}, ${fallback}`;
}

/**
 * - `far`: hier geht nichts, zu weit weg oder nichts zu tun
 * - `aim`: Abbauen oder Bauen trifft
 * - `use`: Rechtsklick benutzt
 */
export type CursorName = "far" | "aim" | "use";

/** Setzt die Zeiger als CSS-Variablen, das Stylesheet wählt daraus. */
export function defineCursors(node: HTMLElement): void {
  node.style.setProperty("--cursor-arrow", cursor(ARROW, [0, 0], "default"));
  node.style.setProperty("--cursor-far", cursor(cross("f", "s", "."), [6, 6], "crosshair"));
  node.style.setProperty("--cursor-aim", cursor(cross("x", "o", "x"), [6, 6], "crosshair"));
  node.style.setProperty("--cursor-use", cursor(HAND, [5, 0], "pointer"));
  node.style.setProperty("--cursor-grab", cursor(OPEN_HAND, [6, 6], "grab"));
  node.style.setProperty("--cursor-grabbing", cursor(FIST, [6, 6], "grabbing"));
}

/** Ein Eimer mit Deckel, zum Löschen. */
export const drawBin = () =>
  draw([
    "...oooo...",
    "oooxxxxooo",
    "oxxxxxxxxo",
    "oooooooooo",
    ".oxxxxxxo.",
    ".oxoxxoxo.",
    ".oxoxxoxo.",
    ".oxoxxoxo.",
    ".oxoxxoxo.",
    ".oxxxxxxo.",
    "..oooooo..",
  ]);

/** Flaschenpost: Das Spiel hat sich gerade gemerkt, wo man war. */
export const drawBottle = () =>
  draw([
    ".............oo.",
    "............obbo",
    "...........oxxbo",
    "....oooooooffxo.",
    "...offffffffoo..",
    "..offxxxxxffo...",
    ".offxooxoxffo...",
    ".offxxxxxxffo...",
    ".offxoxoxxfo....",
    ".offxxxxxffo....",
    "..offffffoo.....",
    "...oooooo.......",
  ]);
