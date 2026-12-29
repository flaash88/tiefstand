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

/** Ein Rechteck am Bildschirm, in CSS-Bildpunkten. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** So weit muss `box` hinauf, bis sie nichts davon mehr verdeckt. 0: Sie steht schon frei. */
export function liftOver(box: Box, obstacles: readonly (Box | null)[]): number {
  let lift = 0;
  // Was höher liegt, kann erst im Weg sein, wenn man über das Untere hinaus ist.
  for (const obstacle of obstacles.filter((entry) => entry !== null).toSorted((a, b) => b.bottom - a.bottom)) {
    const lifted = { ...box, top: box.top - lift, bottom: box.bottom - lift };
    if (overlaps(lifted, obstacle)) lift = box.bottom - obstacle.top;
  }
  return lift;
}

/** Auf ganze Bildpunkte des Geräts, sonst verschwimmen die Pixel. */
export const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
