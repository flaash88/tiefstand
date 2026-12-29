import { TILE_SIZE } from "../contracts";

/** Ausschnitt der Welt auf dem Bild, in Feldern. 16:9, damit es zum Bildschirm passt. */
export const PICTURE_COLUMNS = 24;
export const PICTURE_ROWS = 13.5;

/** Rechteck in Feldern. */
export interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Möglichst um `middle`, aber ganz innerhalb dessen, was zu sehen ist. */
const place = (middle: number, size: number, start: number, length: number) => Math.min(start + length - size, Math.max(start, middle - size / 2));

/** Welcher Teil der sichtbaren Welt aufs Bild kommt. `null`: Vom Hafen ist gerade nicht genug zu sehen. */
export function pictureArea(harbor: Area, shown: Area): Area | null {
  if (shown.width < PICTURE_COLUMNS || shown.height < PICTURE_ROWS) return null;
  const x = place(harbor.x + harbor.width / 2, PICTURE_COLUMNS, shown.x, shown.width);
  const y = place(harbor.y + harbor.height / 2, PICTURE_ROWS, shown.y, shown.height);
  const isComplete =
    x <= harbor.x && x + PICTURE_COLUMNS >= harbor.x + harbor.width && y <= harbor.y && y + PICTURE_ROWS >= harbor.y + harbor.height;
  return isComplete ? { x, y, width: PICTURE_COLUMNS, height: PICTURE_ROWS } : null;
}

/** Schneidet den Ausschnitt aus dem Spielbild, ein Bildpunkt je Pixel der Welt. `null`: Der Browser gibt das Bild nicht her. */
export function cutPicture(canvas: HTMLCanvasElement, area: Area, shown: Area): Promise<Blob | null> {
  const small = document.createElement("canvas");
  small.width = PICTURE_COLUMNS * TILE_SIZE;
  small.height = PICTURE_ROWS * TILE_SIZE;
  const context = small.getContext("2d");
  if (!context) return Promise.resolve(null);
  context.imageSmoothingEnabled = false;
  const scale = canvas.width / shown.width;
  const [left, top] = [(area.x - shown.x) * scale, (area.y - shown.y) * scale];
  context.drawImage(canvas, left, top, area.width * scale, area.height * scale, 0, 0, small.width, small.height);
  return new Promise((resolve) => small.toBlob(resolve, "image/png"));
}
