import type { PixelImage, StorageColor } from "../contracts";

type Tone = readonly [number, number, number];
/** Hell, mittel, dunkel: das bemalte Holz der Truhe. */
const PAINTS: Readonly<Record<StorageColor, readonly [Tone, Tone, Tone]>> = {
  wood: [[211, 171, 120], [169, 123, 79], [125, 88, 56]],
  rust: [[216, 128, 92], [172, 80, 58], [120, 52, 44]],
  amber: [[238, 192, 104], [204, 146, 60], [144, 96, 44]],
  moss: [[146, 176, 100], [98, 130, 72], [64, 90, 58]],
  teal: [[104, 172, 168], [60, 124, 126], [40, 84, 92]],
  plum: [[180, 124, 156], [130, 80, 114], [86, 52, 82]],
};
const METAL: Readonly<Record<string, Tone>> = { k: [42, 33, 31], i: [143, 163, 165], s: [77, 88, 102], h: [226, 199, 155] };

/** Gewölbter Deckel, zwei Bänder aus Eisen, ein Schloss, das nie zu ist. */
const ROWS = [
  "..kkkkkkkkkkkk..",
  ".kllillllllilhk.",
  "kllmimmmmmmimlhk",
  "klmmimmmmmmimmdk",
  "kmddsddkkddsdddk",
  "kkkkkkkiikkkkkkk",
  "klmmimkiskmimmdk",
  "kmmmimmkkmmimmdk",
  "kdddsddddddsdddk",
  "klmmimmmmmmimmdk",
  "kmmmimmmmmmimmdk",
  "kdddsddddddsdddk",
  "kkkkkkkkkkkkkkkk",
];

export function drawChest(color: StorageColor = "wood"): PixelImage {
  const [l, m, d] = PAINTS[color];
  const tones: Readonly<Record<string, Tone>> = { ...METAL, l, m, d };
  const [height, width] = [ROWS.length, ROWS[0]?.length ?? 0];
  const data = new Uint8ClampedArray(width * height * 4);
  ROWS.forEach((row, y) => [...row].forEach((char, x) => tones[char] && data.set([...tones[char], 255], (y * width + x) * 4)));
  return { width, height, data };
}

/** Die Farbe selbst, als Fläche zum Anklicken. */
export const chestPaint = (color: StorageColor) => `rgb(${PAINTS[color][1].join(" ")})`;
