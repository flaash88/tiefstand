import { TILE_SIZE, type PlayerState, type Vec2 } from "../contracts";
import type { LocateWorld } from "../contracts/modules";

/** Ein Punkt der Welt am Bildschirm und die Größe eines Felds, beides in CSS-Bildpunkten. */
export interface ScreenPoint extends Vec2 {
  readonly tile: number;
}

/** Rechnet Stellen der Welt auf den Bildschirm um. `null`: Die Engine weiß es noch nicht. */
export function toScreen(locate: LocateWorld | undefined, { x, y }: Vec2): ScreenPoint | null {
  const place = locate?.();
  return place ? { x: place.left + x * place.tile, y: place.top + y * place.tile, tile: place.tile } : null;
}

/** Mitte der Figur. Ohne Auskunft der Engine: Die Kamera hält die eigene Figur in der Mitte. */
export const figureOnScreen = (locate: LocateWorld | undefined, { position: { x, y } }: PlayerState, height: number): ScreenPoint =>
  toScreen(locate, { x, y: y - height / 2 }) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2, tile: 3 * TILE_SIZE };

/** Auf ganze Bildpunkte des Geräts, sonst verschwimmen die Pixel. */
export const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
