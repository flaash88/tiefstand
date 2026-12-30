import type { PixelImage } from "../../contracts";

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

/** Griff links, Kopf rechts. `h`: Holz, `m`: Metall, `l`: Licht darauf, `o`: Umriss. */
const PICKAXE = [
  "..........oo.....",
  ".........ollo....",
  "..........ollo...",
  "...........omlo..",
  "............omlo.",
  ".oooooooooooomlo.",
  "ohhhhhhhhhhhhmmmo",
  "ohhhhhhhhhhhhmmmo",
  ".oooooooooooomlo.",
  "............omlo.",
  "...........omlo..",
  "..........ollo...",
  ".........ollo....",
  "..........oo.....",
];
const COLORS: Readonly<Record<string, readonly [number, number, number]>> = { o: [0x1d, 0x1a, 0x22], h: [0xa8, 0x74, 0x42], m: [0x9a, 0xa6, 0xac], l: [0xe2, 0xe8, 0xe6] };

/** Die Spitzhacke im Schwung, der Stiel waagrecht. */
export function drawPickaxe(): PixelImage {
  const width = PICKAXE[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * PICKAXE.length * 4);
  for (const [y, row] of PICKAXE.entries()) {
    for (const [x, key] of [...row].entries()) {
      const color = COLORS[key];
      if (color) data.set([...color, 255], (y * width + x) * 4);
    }
  }
  return { width, height: PICKAXE.length, data };
}
