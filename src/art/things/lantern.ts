import { AMBER, GLOW, HOT, INK, IRON } from "../stilprobe/palette";
import { type Canvas } from "../stilprobe/pixels";

/** Sturmlaterne: Blechhaube mit Bügel, Glas hinter Draht, darin die Flamme. Das weite Licht macht die Engine, hier glimmt nur die Nähe. */
const ROWS = [
  "......kkkk......",
  ".....k....k.....",
  ".....k....k.....",
  "......khhk......",
  ".....klmddk.....",
  "....klmmmddk....",
  "...kkkkkkkkkk...",
  "....kgggggGk....",
  "...kgkoHHokgk...",
  "...kgkHHHHkgk...",
  "...kgkoHHokGk...",
  "...kGkaooakGk...",
  "....kkkkkkkk....",
  "....klmmmddk....",
  "...klhmmmmddk...",
  "...kkkkkkkkkk...",
];
const COLORS = { k: INK, h: 0xe2c79b, l: 0xc49a6c, m: 0x8d6a4c, d: IRON[1] ?? 0, g: GLOW, G: AMBER, o: 0xffe3a0, H: HOT, a: AMBER };

export function paintLantern(canvas: Canvas): void {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const near = 1 - Math.hypot(x - 7.5, (y - 9.5) * 0.95) / 7;
      if (near > 0) canvas.wash(x, y, GLOW, near * 0.55, 8);
    }
  }
  canvas.sprite(0, 0, ROWS, COLORS);
}
