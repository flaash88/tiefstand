import type { Vec2 } from "../contracts";
import { glide } from "./caveCamera";
import type { Rect } from "./landscape/backdrop";

/** So viel näher ist das Bild bei der Arbeit. Ganzzahlig, damit die Pixel scharf bleiben. */
export const NEAR = 2;
/** Hier liegt die Arbeit dann im Bild, als Anteil von links und oben. Darüber ist Platz für den erhobenen Hammer. */
const SPOT_AT = { x: 0.5, y: 0.6 } as const;
/** So viel schneller als sonst gleitet das Bild dabei. Nach gut einer Sekunde ist es da, noch bevor das Eisen heiß ist. */
const HASTE = 1.6;
/** Ab hier sieht man keinen Unterschied mehr. Erst ganz am Ziel sind die Pixel wieder alle gleich groß. */
const ARRIVED = 0.001;

export interface NearCamera {
  /** Wie nah das Bild ist: 0 wie immer, 1 ganz nah. `seconds` ist die Zeit der Simulation: Steht sie, steht auch das Bild. */
  follow(isBusy: boolean, seconds: number): number;
}

/** Wer an der Esse steht, soll das Eisen sehen und nicht den halben Hafen. Hört er auf, geht das Bild zurück. */
export function createNearCamera(isCalm: () => boolean): NearCamera {
  let share = 0;
  let speed = 0;
  let last: number | null = null;
  return {
    follow(isBusy, seconds) {
      const target = isBusy ? 1 : 0;
      if (last === null || isCalm()) [share, speed] = [target, 0];
      else {
        [share, speed] = glide(share, target, speed, HASTE * Math.max(0, Math.min(0.1, seconds - last)));
        if (Math.abs(share - target) < ARRIVED) [share, speed] = [target, 0];
      }
      last = seconds;
      return share;
    },
  };
}

/** Mal so viel größer ist die Welt dabei. Jeder Schritt dorthin wirkt gleich groß. */
export const closerBy = (share: number): number => NEAR ** share;

/** Der Ausschnitt auf dem Weg von `far` ganz nah an `spot`. Dabei wandert die Stelle im Bild auf geradem Weg an ihren Platz. */
export function closeUp(far: Rect, spot: Vec2, share: number): Rect {
  if (share === 0) return far;
  const [width, height] = [far.width / closerBy(share), far.height / closerBy(share)];
  const along = (at: number, start: number, before: number, now: number, wanted: number) => {
    const usual = (at - start) / before;
    return at - (usual + (wanted - usual) * share) * now;
  };
  return { x: along(spot.x, far.x, far.width, width, SPOT_AT.x), y: along(spot.y, far.y, far.height, height, SPOT_AT.y), width, height };
}
