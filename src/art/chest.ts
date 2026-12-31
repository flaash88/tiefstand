import type { PixelImage, StorageColor } from "../contracts";
import { drown } from "./things/wet";
import { INK, IRON } from "./stilprobe/palette";
import { Canvas, mix } from "./stilprobe/pixels";

/** Hell, mittel, dunkel: das bemalte Holz der Truhe. */
const PAINTS: Readonly<Record<StorageColor, readonly [number, number, number]>> = {
  wood: [0xd3ab78, 0xa97b4f, 0x7d5838],
  rust: [0xd8805c, 0xac503a, 0x78342c],
  amber: [0xeec068, 0xcc923c, 0x90602c],
  moss: [0x92b064, 0x628248, 0x405a3a],
  teal: [0x68aca8, 0x3c7c7e, 0x28545c],
  plum: [0xb47c9c, 0x825072, 0x563452],
};
const [WIDTH, HEIGHT] = [18, 22];
/** So hoch steht der Kasten ohne Deckel, und so breit ist er. */
const BOX = { left: 1, width: 16, height: 8 };
const STEEL = { h: 0xc8d6d0, i: 0x8fa3a5, s: IRON[2] ?? 0 };

/** Kasten aus drei Brettern mit Eisenecken und zwei Bändern. */
const FRONT = [
  "kllllllllllllllk",
  "khimmimmmmimmihk",
  "kiimmimmmmimmisk",
  "kddddsddddsdddsk",
  "klllllilllilllsk",
  "khimmimmmmimmihk",
  "ksiddsddddsddisk",
  "kkkkkkkkkkkkkkkk",
];
/** Gewölbter Deckel, geschlossen. */
const LID = [
  "..kkkkkkkkkkkk..",
  ".kllhilllllhilk.",
  "klmmimmmmmmimmdk",
  "khmmimmmmmmimmsk",
  "kidddsddddddsdsk",
  "kkkkkkkkkkkkkkkk",
];
/** Halb offen: Man sieht ihn von vorn unten, er ist schon nach hinten gekippt. */
const LID_HALF = [
  "..kkkkkkkkkkkk..",
  ".kdddsddddddsdk.",
  "kkkkkkkkkkkkkkkk",
];
/** Offen steht er senkrecht dahinter, innen ist er unbemalt. */
const LID_OPEN = [
  "..kkkkkkkkkkkk..",
  ".kllhilllllhilk.",
  "kwwwwwwwwwwwwwwk",
  "kvvwvvvvwvvvvwvk",
  "kwwwwwwwwwwwwwwk",
  "kvvvvwvvvvvwvvvk",
  "kvvvvvvvvvvvvvvk",
];
const INSIDE = { w: 0x8a6643, v: 0x5f432f };
const LOCK = ["ki.ik", "khiik", "kikik", ".kkk."];

/** Wie weit der Deckel offen ist: zu, halb, ganz. */
export type Lid = 0 | 1 | 2;

/** Steht mittig auf der Unterkante. Der Deckel ragt offen über den Kasten hinaus, darum ist das Bild höher als sie selbst. */
export function drawChest(color: StorageColor = "wood", lid: Lid = 0, isWet = false): PixelImage {
  const [l, m, d] = PAINTS[color];
  const canvas = new Canvas(WIDTH, HEIGHT);
  const colors = { ...STEEL, ...INSIDE, k: INK, l, m, d };
  const top = HEIGHT - BOX.height;
  const { left } = BOX;
  if (lid === 0) {
    canvas.sprite(left, top - LID.length + 1, LID, colors);
  } else {
    canvas.sprite(left, top - (lid === 1 ? LID_HALF.length + 2 : LID_OPEN.length + 1), lid === 1 ? LID_HALF : LID_OPEN, colors);
    // Der dunkle Bauch, darin liegt etwas.
    canvas.rect(left, top - 2, BOX.width, 2, INK);
    if (lid === 2) for (const [x, tone] of [[3, 0xcfc89f], [4, 0xa5a886], [7, l], [8, m], [11, 0x82c9b5], [12, 0x43787a]] as const) canvas.set(left + x, top - 1, tone);
  }
  canvas.sprite(left, top, FRONT, colors);
  if (lid === 0) canvas.sprite(left + 6, top - 1, LOCK, colors);
  else canvas.sprite(left + 6, top, ["khik", "kkkk"], colors);
  // Kanten im Licht, damit sie auch nachts vor dunklem Holz steht.
  if (lid === 0) for (let x = 3; x < 13; x++) canvas.set(left + x, top - LID.length + 2, mix(l, 0xfaf0d6, 0.35));
  return isWet ? drown(canvas) : canvas.toImage();
}

const css = (color: number) => `rgb(${color >> 16} ${(color >> 8) & 255} ${color & 255})`;
/** Die Farbe selbst, als Fläche zum Anklicken. */
export const chestPaint = (color: StorageColor) => css(PAINTS[color][1]);
