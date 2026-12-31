import type { PixelImage } from "../../contracts";

/** `h`: Holz, `d`: Holz im Schatten, `s`: Panzerplatte, `r`: ihr Rand, `l`: Licht darauf, `m`: Metall, `g`: Metall im Schatten, `o`: Umriss. */
const COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  o: [0x1d, 0x1a, 0x22],
  h: [0xa8, 0x74, 0x42],
  d: [0x6e, 0x4a, 0x32],
  s: [0xc2, 0x6e, 0x4e],
  r: [0x8a, 0x40, 0x36],
  l: [0xe8, 0xa6, 0x78],
  m: [0x9a, 0xa6, 0xac],
  g: [0x5e, 0x6a, 0x74],
};

/** Zwei Panzerplatten, gegeneinander gelehnt und mit Holz verstrebt. Von beiden Seiten gleich, denn er hält von beiden. */
const UPRIGHT = [
  "......oooo......",
  ".....ollsro.....",
  ".....olssro.....",
  "....olsoosro....",
  "....olsoosro....",
  "...olso..osro...",
  "...olso..osro...",
  "..olsoooooosro..",
  "..olsohhhhosro..",
  "..olsoooooosro..",
  ".olso......osro.",
  ".olso......osro.",
  "olsohhhhhhhhosro",
  "olsoddddddddosro",
  "oooooooooooooooo",
];
/** Halb aufgerichtet. */
const HALF = [
  "......ooo.......",
  "....oolllooo....",
  "..oolssoossroo..",
  "oolssoo..oossroo",
  "olsoohhhhhhoosro",
  "oooooooooooooooo",
];
const FLAT = [
  "..oooooooooooo..",
  "oolllssssssssroo",
  "orhhrrddddrrhhro",
  "oooooooooooooooo",
];
/** Zwei Backen aus einer Schere, sie beißen nach unten in den Rand. In der Mitte die Öse für die Leine. */
const CLAMP = [
  "...oooo...",
  "..ommmmo..",
  ".omgoogmo.",
  ".olsoosro.",
  "olso..osro",
  "olso..osro",
  ".osr..rso.",
  "..oo..oo..",
];

function paint(rows: readonly string[]): PixelImage {
  const [height, width] = [rows.length, rows[0]?.length ?? 0];
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) => [...row].forEach((char, x) => COLORS[char] && data.set([...COLORS[char], 255], (y * width + x) * 4)));
  return { width, height, data };
}

/** Einfache Bilder, bis src/art eigene liefert (M21). Der Keil steht mittig auf der Unterkante seines Feldes. */
export const drawWedge = (stand: "upright" | "half" | "flat"): PixelImage => paint(stand === "upright" ? UPRIGHT : stand === "half" ? HALF : FLAT);

/** Sitzt mit der Unterkante auf dem Rand, an dem sie festbeißt. */
export const drawClamp = (): PixelImage => paint(CLAMP);
