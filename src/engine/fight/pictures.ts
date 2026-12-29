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
