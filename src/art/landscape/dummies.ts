import type { PixelImage } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { Canvas } from "../stilprobe/pixels";

/**
 * Zwei Attrappen, an denen sich vor dem ersten Kampf messen lässt, ob man Gegner und Geschosse sieht. Sie gehören nicht ins
 * Spiel. Gefahr ist kaltes, helles Weiß: Bernstein gehört dem Menschen, und Rot allein erkennt nicht jeder.
 */
const DANGER = 0xf2faff;
const SHELL = { c: 0x222c3a, d: INK, h: 0x3a4a5c, e: DANGER, k: 0x141b26 };

const CRAB = [
  "..cc..........cc..",
  ".chc.e......e.chc.",
  ".cc..k......k..cc.",
  "..c.chhhhhhhhc.c..",
  "..cchhcccccchhcc..",
  "...ccccddddcccc...",
  "..c.dccccccccd.c..",
  ".c..c..c..c..c..c.",
  ".c.c...c..c...c.c.",
];

/** Eine dunkle Krabbe am Boden, von vorn. Beim Ausholen leuchtet ihr Umriss auf. */
export function drawDummyCrab(isWindingUp = false): PixelImage {
  const canvas = new Canvas(20, 10);
  canvas.sprite(1, 1, CRAB, SHELL);
  canvas.outline(isWindingUp ? 0xffffff : 0xd8e8f0);
  return canvas.toImage();
}

/** Ein Geschoss: heller Kern, dunkle Haut. So hebt es sich vor Hellem wie vor Dunklem ab, auch mit fünf Bildpunkten. */
export function drawDummyShot(): PixelImage {
  const canvas = new Canvas(7, 5);
  canvas.sprite(1, 1, [".www.", "wwwww", ".www."], { w: DANGER });
  canvas.outline(INK, true);
  return canvas.toImage();
}
