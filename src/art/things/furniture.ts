import { TILE_SIZE } from "../../contracts";
import { ALGAE, CORAL, DRY_LIME, INK, IRON, SPAR, WOOD } from "../stilprobe/palette";
import { type Canvas, hash, mix, noise, pick } from "../stilprobe/pixels";
import { slab } from "./stations";

/**
 * Die ersten eigenen Möbel, jedes genau ein Feld groß. Der Umriss sagt, was es ist, und was danebensteht, schließt sauber an: Regal und
 * Herdwand laufen an beiden Seiten weiter.
 */
const SIZE = TILE_SIZE;
const ROPE = { light: 0xdccda9, dark: 0x8f8263 };
const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };

/** Ein dickes Stück Planke auf drei Beinen. Das mittlere steht weiter hinten. */
export function paintStool(canvas: Canvas): void {
  canvas.rect(7, 9, 2, 6, WOOD[2] ?? 0);
  for (const [from, to] of [[4, 2], [11, 13]] as const) {
    canvas.line(from, 9, to, 15, WOOD[3] ?? 0, 2);
    canvas.line(from, 9, to, 15, WOOD[4] ?? 0);
  }
  canvas.rect(4, 12, 9, 1, WOOD[2] ?? 0);
  slab(canvas, 2, 6, 13, 3, WOOD, 0.74);
  canvas.rect(3, 6, 11, 1, 0xe9cd9c);
  // Blank gesessen.
  canvas.rect(6, 6, 4, 1, 0xf3e0b8);
  canvas.outline(INK);
}

/** Was so darauf landet. Je Fassung etwas anderes, immer höchstens acht Bildpunkte hoch. */
const KEEPSAKES: readonly (readonly [readonly string[], Readonly<Record<string, number>>])[] = [
  [["..........", "..kkk.....", ".kgGgk....", ".kGggk.kk.", "kgggGgkcCk", "kgGgggkCck", "kggggGkccC"], { k: INK, g: 0x4f8a8c, G: 0x9fd0c4, c: CORAL[4] ?? 0, C: CORAL[3] ?? 0 }],
  [["..........", ".k.k......", "kAkAk..kk.", ".kAk..khhk", "kkakk.khsh", "kcccdkkshk", "kcccdkkhsk"], { k: INK, A: ALGAE[4] ?? 0, a: ALGAE[3] ?? 0, c: 0xb2583a, d: 0x7a3a2a, h: 0xf0e2c2, s: 0xa48d70 }],
  [["..........", "...kkkk...", "..krrrrk..", ".krkkkkrk.", ".krk..krk.", ".krrrrrrk.", "..kkkkkk.."], { k: INK, r: 0xbfa87c }],
  [["kkk.......", "kbk.kkk...", "kbkkrRrk..", "kbBkrRrkkk", "kbBkrRrBbk", "kbBkrRrBbk", "kbBkrRrBbk"], { k: INK, b: 0x43787a, B: 0x7fc0b4, r: 0xa4503c, R: 0xe0a880 }],
];

/** Ein Brett an zwei Seilen, die an einem Nagel hängen. */
export function paintShelf(canvas: Canvas, variant: number): void {
  for (const end of [1, 14]) {
    canvas.line(7.5, 1, end, 11, INK, 2);
    canvas.line(7.5, 1, end, 11, ROPE.light);
  }
  canvas.rect(6, 0, 3, 3, INK);
  canvas.rect(7, 1, 2, 1, STEEL.light);
  const [rows, colors] = KEEPSAKES[variant % KEEPSAKES.length] ?? [[], {}];
  canvas.sprite(3, 11 - rows.length, rows, colors);
  for (let x = 0; x < SIZE; x++) {
    canvas.set(x, 11, pick(WOOD, 0.86 - (noise(x / 5, variant, 2201) - 0.5) * 0.2, x, 0, 0.1));
    canvas.set(x, 12, pick(WOOD, 0.62 + (noise(x / 4, variant, 2202) - 0.5) * 0.25, x, 1, 0.15));
    canvas.set(x, 13, WOOD[2] ?? 0);
    canvas.set(x, 14, INK);
  }
  // Der Knoten unter dem Brett hält alles.
  for (const end of [1, 14]) {
    canvas.rect(end - (end > 8 ? 1 : 0), 11, 2, 3, ROPE.light);
    canvas.set(end, 14, ROPE.dark);
  }
}

/** Zwei Lagen Bruchstein im Ruß, darüber ein Balken als Sims. Nach unten wird es dunkler: Dort brennt das Feuer davor. */
export function paintHearthWall(canvas: Canvas, variant: number): void {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (y < 4) {
        const grain = (noise((x + variant * 3) / 5, y * 1.5, 2211) - 0.5) * 0.22;
        canvas.set(x, y, y === 3 ? INK : pick(WOOD, (y === 0 ? 0.92 : y === 1 ? 0.7 : 0.48) + grain, x, y, 0.15));
        continue;
      }
      const row = Math.floor((y - 4) / 4);
      // Halb versetzt, und am Rand läuft jeder Stein in den nächsten hinein.
      const shifted = (x + (row % 2) * 4) % 8;
      const isJoint = (y - 4) % 4 === 3 || shifted === 7;
      const stone = hash(Math.floor((x + (row % 2) * 4) / 8) % 2, row, 2212 + (shifted === x % 8 ? variant : 0));
      const level = isJoint ? 0.2 : 0.6 + (stone - 0.5) * 0.12 + ((y - 4) % 4 === 0 ? 0.14 : 0) - (shifted === 6 ? 0.1 : 0);
      // Der Ruß zieht in Fahnen herauf. Nach der Seite ist er überall gleich dicht, sonst sähe man jedes Feld einzeln.
      const soot = ((y - 5) / 11) ** 1.3 + (noise(x / 2.5 + variant * 11, y / 5, 2213) - 0.5) * 0.3 * Math.min(1, x / 3, (15 - x) / 3);
      canvas.set(x, y, mix(pick(DRY_LIME, level, x, y, 0.25), 0x241a1f, Math.max(0, Math.min(0.78, soot * 0.85))));
    }
  }
  // Der Balken wirft einen Schatten, und zwei Eisen halten ihn.
  for (let x = 0; x < SIZE; x++) canvas.wash(x, 4, INK, 0.5, 8);
  for (const x of [2, 13]) canvas.sprite(x - 1, 1, ["sS", "s."], { s: STEEL.middle, S: STEEL.dark });
}

/** Ein heller Fuß: oben so breit wie das Feld, damit etwas darauf passt, in der Mitte ein Band aus Koralle. */
export function paintPedestal(canvas: Canvas, variant: number): void {
  const block = (x: number, y: number, width: number, height: number, level: number) => {
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const edge = (dy === 0 ? 0.22 : dy === height - 1 ? -0.2 : 0) + (dx === 0 ? 0.1 : 0) - (dx / width) * 0.22;
        canvas.set(x + dx, y + dy, pick(DRY_LIME, level + edge + (noise((x + dx) / 3, (y + dy) / 2 + variant * 7, 2221) - 0.5) * 0.14, x + dx, y + dy, 0.2));
      }
    }
  };
  block(4, 4, 8, 9, 0.66);
  for (let x = 4; x < 12; x++) for (const y of [7, 8]) canvas.set(x, y, pick(CORAL, (y === 7 ? 0.86 : 0.66) - (x - 4) * 0.035, x, y, 0.2));
  // Zwei Splitter Kalkspat in der Koralle.
  canvas.rect(6, 7, 1, 2, SPAR[4] ?? 0);
  canvas.rect(9, 7, 1, 2, SPAR[3] ?? 0);
  block(2, 13, 12, 3, 0.72);
  block(1, 1, 14, 3, 0.84);
  canvas.outline(INK);
}

/** Wege der Ader durchs Bild, je Fassung einer. */
const VEINS = [
  [[3, 12], [6, 9], [7, 6], [12, 3]],
  [[3, 4], [6, 6], [8, 10], [12, 12]],
  [[3, 9], [6, 10], [9, 6], [12, 7]],
  [[5, 12], [6, 8], [10, 7], [11, 3]],
] as const;

/** Ein Stück Höhle im Rahmen. Die Ecken sind mit Blech beschlagen, auf dem Glas liegt ein Streif Licht. */
export function paintDisplayCase(canvas: Canvas, variant: number): void {
  slab(canvas, 1, 1, 14, 14, WOOD, 0.66);
  canvas.rect(1, 1, 14, 1, WOOD[5] ?? 0);
  canvas.rect(1, 14, 14, 1, WOOD[2] ?? 0);
  for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) canvas.set(x, y, y === 3 || x === 3 ? 0x11131d : pick([0x1a1c29, 0x232637, 0x30334a], 0.2 + noise(x / 3 + variant * 5, y / 3, 2231) * 0.7, x, y, 0.3));
  const path = VEINS[variant % VEINS.length] ?? VEINS[0];
  path.slice(1).forEach(([x, y], i) => {
    const [fx, fy] = path[i] ?? [x, y];
    canvas.line(fx, fy + 1, x, y + 1, SPAR[2] ?? 0);
    canvas.line(fx, fy, x, y, SPAR[4] ?? 0);
  });
  // Wo sie sich knickt, sitzt ein ganzer Kristall.
  const [cx, cy] = path[1];
  canvas.sprite(cx - 1, cy - 2, [".l.", "hlm", "hmd", ".d."], { h: SPAR[5] ?? 0, l: SPAR[5] ?? 0, m: SPAR[3] ?? 0, d: SPAR[2] ?? 0 });
  for (let i = 0; i < 6; i++) canvas.wash(8 + i * 0.7, 9 - i, 0xe8efe6, 0.2, 10);
  const corner = { s: STEEL.light, m: STEEL.middle, d: STEEL.dark };
  canvas.sprite(1, 1, ["ssm", "sd.", "m.."], corner);
  canvas.sprite(12, 1, ["ssm", ".dm", "..m"], corner);
  canvas.sprite(1, 12, ["s..", "sd.", "smm"], corner);
  canvas.sprite(12, 12, ["..m", ".dm", "mmd"], corner);
  canvas.outline(INK, true);
}
