import type { PixelImage, TerrainBlock } from "../../contracts";

/** Bild ohne durchsichtige Ränder. Jeder Bildpunkt, der nicht gezeichnet wird, spart der Grafikkarte Arbeit. */
export interface Cutout {
  readonly image: PixelImage;
  /** Stelle der linken oberen Ecke im ursprünglichen Bild. */
  readonly x: number;
  readonly y: number;
  readonly isOpaque: boolean;
}

export interface CutBlock {
  readonly back: Cutout | null;
  readonly front: Cutout | null;
  /** `null`: Hier ist nichts dunkel. */
  readonly shade: Cutout | null;
}

/** `null`, wenn gar nichts zu sehen ist. */
export function cutOut(image: PixelImage): Cutout | null {
  const { width, height, data } = image;
  let [left, right, top, bottom, opaque] = [width, -1, height, -1, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3] ?? 0;
      if (alpha === 0) continue;
      if (alpha === 255) opaque++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (bottom < 0) return null;
  const [cutWidth, cutHeight] = [right - left + 1, bottom - top + 1];
  return {
    image: cutWidth === width && cutHeight === height ? image : crop(image, left, top, cutWidth, cutHeight),
    x: left,
    y: top,
    isOpaque: opaque === cutWidth * cutHeight,
  };
}

/** Behält die volle Breite, damit sich das Bild weiter ohne Naht wiederholt. */
export function cutRows(image: PixelImage): Cutout | null {
  const cut = cutOut(image);
  if (!cut || cut.image.width === image.width) return cut;
  return { image: crop(image, 0, cut.y, image.width, cut.image.height), x: 0, y: cut.y, isOpaque: false };
}

export function cutBlock({ back, front, shade }: TerrainBlock): CutBlock {
  const cut = front && cutOut(front);
  const hidesAll = cut?.isOpaque && cut.image.width === front?.width && cut.image.height === front.height;
  return { back: back && !hidesAll ? cutOut(back) : null, front: cut, shade: shade ? cutOut(shade) : null };
}

function crop({ width, data }: PixelImage, left: number, top: number, cutWidth: number, cutHeight: number): PixelImage {
  const cut = new Uint8ClampedArray(cutWidth * cutHeight * 4);
  for (let y = 0; y < cutHeight; y++) {
    const from = ((top + y) * width + left) * 4;
    cut.set(data.subarray(from, from + cutWidth * 4), y * cutWidth * 4);
  }
  return { width: cutWidth, height: cutHeight, data: cut };
}
