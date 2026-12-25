import type * as Phaser from "phaser";
import type { PixelImage } from "../contracts";

export function addTexture(textures: Phaser.Textures.TextureManager, key: string, image: PixelImage): void {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Dieser Browser kann keine 2D-Grafik zeichnen");
  context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  textures.addCanvas(key, canvas);
}
