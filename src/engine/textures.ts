import type * as Phaser from "phaser";
import { TILE_SIZE, TILE_VARIANTS, type ArtProvider, type PixelImage, type TileDef } from "../contracts";

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Dieser Browser kann keine 2D-Grafik zeichnen");
  return [canvas, context];
}

const toImageData = (image: PixelImage) => new ImageData(image.data, image.width, image.height);

export function addTexture(textures: Phaser.Textures.TextureManager, key: string, image: PixelImage): void {
  const [canvas, context] = createCanvas(image.width, image.height);
  context.putImageData(toImageData(image), 0, 0);
  textures.addCanvas(key, canvas);
}

/** Ein Bild, das sich laufend ändert. Alle sind so groß wie das erste. */
export class LiveTexture {
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: Phaser.Textures.CanvasTexture | null;

  constructor(textures: Phaser.Textures.TextureManager, readonly key: string, { width, height }: PixelImage) {
    const [canvas, context] = createCanvas(width, height);
    this.context = context;
    this.texture = textures.addCanvas(key, canvas);
  }

  paint(image: PixelImage): void {
    this.context.putImageData(toImageData(image), 0, 0);
    this.texture?.refresh();
  }
}

/** Gleich große Bilder nebeneinander in einer Textur. Das erste ist Bild 0. */
export function addSheet(textures: Phaser.Textures.TextureManager, key: string, images: readonly PixelImage[]): void {
  const [width, height] = [images[0]?.width ?? 1, images[0]?.height ?? 1];
  const [canvas, context] = createCanvas(width * images.length, height);
  images.forEach((image, index) => context.putImageData(toImageData(image), index * width, 0));
  const texture = textures.addCanvas(key, canvas);
  images.forEach((_, index) => texture?.add(index, 0, index * width, 0, width, height));
}

/** Platz einer Kachel im Sammelbild: ringsum ein Pixel Rand, sonst schimmert beim Scrollen die Nachbarkachel durch. */
const CELL = TILE_SIZE + 2;
/** Der Rand wiederholt die äußersten Pixel: erst schräg, dann gerade versetzt, zuletzt die Kachel selbst. */
const EXTRUDE = [[0, 0], [2, 0], [0, 2], [2, 2], [1, 0], [0, 1], [2, 1], [1, 2], [1, 1]] as const;

export const TILE_TEXTURE = "tiles";
export const tileFrame = (tile: string, wet: boolean, variant: number) => `${tile}-${wet ? "wet" : "dry"}-${variant}`;

/** Alle Kacheln in einem einzigen Bild. So zeichnet die Grafikkarte die ganze Welt in einem Rutsch. */
export function addTileTexture(textures: Phaser.Textures.TextureManager, tiles: readonly TileDef[], art: ArtProvider): void {
  const [canvas, context] = createCanvas(2 * TILE_VARIANTS * CELL, tiles.length * CELL);
  const frames: [string, number, number][] = [];
  for (const [row, tile] of tiles.entries()) {
    for (const wet of [false, true]) {
      for (let variant = 0; variant < TILE_VARIANTS; variant++) {
        const x = (variant + (wet ? TILE_VARIANTS : 0)) * CELL;
        const y = row * CELL;
        const image = toImageData(art.drawTile(tile, wet, variant));
        for (const [dx, dy] of EXTRUDE) context.putImageData(image, x + dx, y + dy);
        frames.push([tileFrame(tile.id, wet, variant), x + 1, y + 1]);
      }
    }
  }
  const texture = textures.addCanvas(TILE_TEXTURE, canvas);
  for (const [name, x, y] of frames) texture?.add(name, 0, x, y, TILE_SIZE, TILE_SIZE);
}
