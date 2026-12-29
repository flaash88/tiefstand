import type { PixelImage } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { Canvas } from "../stilprobe/pixels";

/**
 * Eine Attrappe, an der sich messen lässt, ob man Geschosse sieht, solange es noch keine gibt. Sie gehört nicht ins Spiel.
 * Gefahr ist kaltes, helles Weiß: Bernstein gehört dem Menschen, und Rot allein erkennt nicht jeder.
 */
const DANGER = 0xf2faff;

/** Ein Geschoss: heller Kern, dunkle Haut. So hebt es sich vor Hellem wie vor Dunklem ab, auch mit fünf Bildpunkten. */
export function drawDummyShot(): PixelImage {
  const canvas = new Canvas(7, 5);
  canvas.sprite(1, 1, [".www.", "wwwww", ".www."], { w: DANGER });
  canvas.outline(INK, true);
  return canvas.toImage();
}
