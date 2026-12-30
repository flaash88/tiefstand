import type { PixelImage, Vec2 } from "../../contracts";
import type { Surface } from "../../art/opening/scene";

type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

const stored = new WeakMap<PixelImage, OffscreenCanvas>();
/** Jedes Bild kommt nur einmal auf die Grafikkarte. */
function bitmapOf(image: PixelImage): OffscreenCanvas {
  const known = stored.get(image);
  if (known) return known;
  const bitmap = new OffscreenCanvas(image.width, image.height);
  bitmap.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width), 0, 0);
  stored.set(image, bitmap);
  return bitmap;
}

const cssColor = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** Malt Bildpunkte der Welt auf eine Fläche in echten Bildschirmpunkten. `zoom` ist immer ganzzahlig. */
export function createSurface(context: Context, zoom: number, shift: Vec2 = { x: 0, y: 0 }): Surface {
  context.imageSmoothingEnabled = false;
  const at = (x: number, y: number) => [Math.round(x * zoom + shift.x), Math.round(y * zoom + shift.y)] as const;
  return {
    draw(image, x, y, { alpha = 1, part, isLight = false, isHole = false } = {}) {
      if (alpha <= 0) return;
      context.globalAlpha = Math.min(1, alpha);
      context.globalCompositeOperation = isHole ? "destination-out" : isLight ? "lighter" : "source-over";
      const { x: fromX, y: fromY, width, height } = part ?? { x: 0, y: 0, width: image.width, height: image.height };
      context.drawImage(bitmapOf(image), fromX, fromY, width, height, ...at(x, y), width * zoom, height * zoom);
    },
    rect(x, y, width, height, color, alpha = 1) {
      if (alpha <= 0) return;
      context.globalAlpha = Math.min(1, alpha);
      context.globalCompositeOperation = "source-over";
      context.fillStyle = cssColor(color);
      const [left, top] = at(x, y);
      const [right, bottom] = at(x + width, y + height);
      context.fillRect(left, top, right - left, bottom - top);
    },
    fade(amount) {
      if (amount <= 0) return;
      context.globalAlpha = Math.min(1, amount);
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "#000";
      context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    },
  };
}
