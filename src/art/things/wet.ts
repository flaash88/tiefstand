import type { PixelImage } from "../../contracts";
import { WATER } from "../stilprobe/palette";
import { type Canvas, dither, mix } from "../stilprobe/pixels";

/** Was unter Wasser steht, bekommt dessen Farbe, so stark wie das Gelände daneben knapp unter der Oberfläche. */
const DEEP = WATER[5] ?? 0;
const [STEPS, AMOUNT] = [12, 0.34];

/** `shines`: Diese Farben leuchten selbst und bleiben, wie sie sind. */
export function drown(canvas: Canvas, shines: ReadonlySet<number> = new Set()): PixelImage {
  const image = canvas.toImage();
  const { width, data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const color = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
    if (shines.has(color)) continue;
    const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
    const step = Math.floor(AMOUNT * STEPS + dither(x, y) * 0.8) / STEPS;
    const next = mix(color, DEEP, step);
    data.set([next >> 16, (next >> 8) & 255, next & 255], i);
  }
  return image;
}
