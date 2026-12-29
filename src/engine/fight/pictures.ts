import type { ItemId, PixelImage } from "../../contracts";

/** Schlichte Bilder, bis src/art die Figur mit ihren Waffen malt (M13). Alles zeigt nach rechts. */
export interface HeldPicture {
  readonly image: PixelImage;
  /** Hier greift die Hand zu, in Bildpunkten von links oben. */
  readonly grip: { readonly x: number; readonly y: number };
}

const COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  w: [122, 82, 50],
  W: [164, 116, 70],
  d: [82, 54, 38],
  i: [128, 142, 150],
  I: [196, 210, 212],
  r: [150, 84, 52],
  s: [232, 236, 230],
  S: [255, 255, 255],
  t: [172, 190, 196],
  b: [206, 148, 72],
  B: [246, 200, 112],
  o: [120, 78, 40],
  g: [142, 190, 120],
  G: [206, 232, 150],
  k: [84, 128, 88],
};

function draw(rows: readonly string[]): PixelImage {
  const width = Math.max(...rows.map((row) => row.length));
  const data = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const color = COLORS[char];
      if (color) data.set([...color, 255], (y * width + x) * 4);
    });
  });
  return { width, height: rows.length, data };
}

const HELD: Readonly<Record<ItemId, HeldPicture>> = {
  "boat-hook": {
    image: draw([
      "....................................ii...",
      "...................................i..I..",
      "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWrii.i..",
      "dwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwriiiiII",
    ]),
    grip: { x: 18, y: 3 },
  },
  "salt-hammer": {
    image: draw([
      "..............tsSSs.",
      ".............tssSSSs",
      ".............tssssSs",
      "WWWWWWWWWWWWWrtssSSs",
      "dwwwwwwwwwwwwrtsssss",
      ".............ttssSss",
      ".............ttsssst",
      "..............ttstt.",
    ]),
    grip: { x: 4, y: 4 },
  },
  harpoon: {
    image: draw([
      "......................i...",
      "bbWWWWWWWWWWWWWWWrIIIIIi..",
      "oowwwwwwwwwwwwwwwriiiiiiII",
      "......................i...",
    ]),
    grip: { x: 9, y: 2 },
  },
  bucket: {
    image: draw([
      "..iiiii..",
      ".i.....i.",
      "iIIIIIIIi",
      "iIiiiiiIi",
      ".riiiiir.",
      ".iIiiiii.",
      ".iIiiiii.",
      "..iiiii..",
    ]),
    grip: { x: 4, y: 0 },
  },
};

const PLAIN: HeldPicture = { image: draw(["WWWWWWWWWWWWWWWW", "dwwwwwwwwwwwwwww"]), grip: { x: 4, y: 1 } };

/** Was noch niemand gezeichnet hat, ist ein Stock. */
export const heldPicture = (id: ItemId): HeldPicture => HELD[id] ?? PLAIN;

export const drawSpit = (): PixelImage => draw(["..kkk..", ".kgggk.", "kgGGggk", "kgGgggk", "kgggggk", ".kgggk.", "..kkk.."]);

/** Farbe der Gefahr, dieselbe wie bei den Gestrandeten: kaltes, helles Weiß. */
const DANGER = [0xf2, 0xfa, 0xff] as const;
const GLOW_RADIUS = 11;

/** Schein um etwas Gefährliches, nach außen in groben Stufen dünner. */
export function drawGlow(): PixelImage {
  const size = GLOW_RADIUS * 2 + 1;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const distance = Math.hypot((i % size) - GLOW_RADIUS, Math.floor(i / size) - GLOW_RADIUS);
    const alpha = distance <= 4.6 ? 0.95 : distance <= 7 ? 0.42 : distance <= 9 ? 0.22 : distance <= GLOW_RADIUS ? 0.1 : 0;
    data.set([...DANGER, alpha * 255], i * 4);
  }
  return { width: size, height: size, data };
}
