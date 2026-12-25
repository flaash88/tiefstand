import type { PixelImage } from "../contracts";

/** Verschnürtes Tuch, bis src/art ein eigenes Bild liefert (M2b). Buchstaben stehen für die Farben darunter. */
const ROWS = [
  "....d..d....",
  "....ldld....",
  ".....rr.....",
  "....rrrr....",
  "...lllmmd...",
  "..lllmmmmd..",
  ".lllmmmmmmd.",
  ".llmmmmmmdd.",
  ".lmmmmmmmdd.",
  ".mmmmmmmddd.",
  "..ddddddddd.",
];
const COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  l: [255, 214, 130],
  m: [226, 154, 62],
  d: [150, 84, 38],
  r: [92, 48, 32],
};

export function drawPlainBundle(): PixelImage {
  const height = ROWS.length;
  const width = ROWS[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * height * 4);
  ROWS.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const color = COLORS[char];
      if (color) data.set([...color, 255], (y * width + x) * 4);
    });
  });
  return { width, height, data };
}

const GLOW_SIZE = 64;
/** Hellste Stelle in der Mitte, Deckkraft von 0 bis 255. */
const STRENGTH = 120;
const LEVELS = 5;
/** Schwellen eines 4 × 4 Rasters. Zwischen zwei Helligkeiten wird gepunktet, wie im übrigen Bild. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Bernsteinfarbener Schein, nach außen schwächer. Er wird zum Bild dahinter addiert. */
export function drawGlow(): PixelImage {
  const data = new Uint8ClampedArray(GLOW_SIZE * GLOW_SIZE * 4);
  const middle = (GLOW_SIZE - 1) / 2;
  for (let y = 0; y < GLOW_SIZE; y++) {
    for (let x = 0; x < GLOW_SIZE; x++) {
      const light = Math.max(0, 1 - Math.hypot(x - middle, y - middle) / (GLOW_SIZE / 2)) ** 2;
      const threshold = ((DITHER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / DITHER.length;
      const level = Math.floor(light * LEVELS + threshold);
      data.set([255, 176, 72, (level / LEVELS) * STRENGTH], (y * GLOW_SIZE + x) * 4);
    }
  }
  return { width: GLOW_SIZE, height: GLOW_SIZE, data };
}
