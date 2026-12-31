import { TILE_SIZE, type GameHandle, type PlayerState, type Vec2 } from "../contracts";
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

export const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** So weit reicht das Dach über die Wohnräume hinaus, in Feldern. */
const ROOF = 3;
/** So weit reicht die Luft um die Figur, in Feldern. */
const AIR = 1.6;

/** Läge etwas an diesem Platz auf dem Haus, der Figur oder ihrer Luft? Dann soll es zurücktreten. */
export function createInTheWay({ content }: Pick<GameHandle, "content">, locate: LocateWorld | undefined): (box: Box, player: PlayerState) => boolean {
  const homes = content.map.objects.filter((object) => object.kind === "harbor");
  return (box, { position: { x, y } }) => {
    const kept = [
      ...homes.map((home) => ({ left: home.x, top: home.y - ROOF, right: home.x + home.width, bottom: home.y + home.height })),
      { left: x - AIR, top: y - content.tuning.player.height / 2 - AIR, right: x + AIR, bottom: y },
    ];
    return kept.some(({ left, top, right, bottom }) => {
      const from = toScreen(locate, { x: left, y: top });
      const to = toScreen(locate, { x: right, y: bottom });
      return from !== null && to !== null && overlaps(box, { left: from.x, top: from.y, right: to.x, bottom: to.y });
    });
  };
}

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

/** Dasselbe nach unten: So weit muss `box` hinunter. */
export function dropUnder(box: Box, obstacles: readonly (Box | null)[]): number {
  const mirrored = ({ top, bottom, ...sides }: Box): Box => ({ ...sides, top: -bottom, bottom: -top });
  return liftOver(mirrored(box), obstacles.map((obstacle) => obstacle && mirrored(obstacle)));
}

/** Auf ganze Bildpunkte des Geräts, sonst verschwimmen die Pixel. */
export const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
