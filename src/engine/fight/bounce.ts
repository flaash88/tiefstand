import type { HarpoonState, ItemId, Vec2 } from "../../contracts";

/** So lange überschlägt sich die Harpune, wenn sie an der Kruste abprallt. */
export const BOUNCE_SECONDS = 0.36;
/** So lange holt die Leine danach auf, was sie zurückgesprungen ist. */
const CATCH_UP_SECONDS = 0.7;
/** So hoch und so weit zurück springt sie, in Bildpunkten der Welt. */
const HIGH = 15;
const BACK = 26;

export interface Bounce {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
}

/** Langsamer als so viele Felder pro Sekunde sagt ihr Weg nicht, wohin sie zeigt. */
const DRIFTING = 0.5;
/** So schnell schwenkt sie auf dem Rückweg höchstens herum, im Bogenmaß pro Sekunde. */
const SWING = 9;

/** Prallt sie bei diesem Treffer ab? Mit anderen Waffen nicht, auch wenn sie noch unterwegs ist, und nicht, wenn sie jemanden hält. */
export const bouncesOff = (harpoon: Pick<HarpoonState, "weapon" | "caught"> | undefined, weapon: ItemId, crusted: boolean): boolean =>
  crusted && harpoon?.weapon === weapon && harpoon.caught === null;

/**
 * Wohin sie zeigt. Auf dem Rückweg wird sie rückwärts gezogen und zeigt weiter nach vorn. Steckt sie oder kommt sie kaum vom Fleck,
 * bleibt sie, wie sie war: `before`. Läuft die Figur an ihr vorbei, zieht die Leine plötzlich andersherum, dann schwenkt sie nach.
 */
export function headingOf({ velocity: { x, y }, isReturning }: Pick<HarpoonState, "velocity" | "isReturning">, before: number, seconds: number): number {
  if (Math.hypot(x, y) <= DRIFTING) return before;
  if (!isReturning) return Math.atan2(y, x);
  const wanted = Math.atan2(-y, -x) - before;
  const shortest = Math.atan2(Math.sin(wanted), Math.cos(wanted));
  return before + Math.sign(shortest) * Math.min(Math.abs(shortest), SWING * seconds);
}

export interface Pose {
  readonly tip: Vec2;
  readonly middle: Vec2;
  /** Hier hängt die Leine: an der Spitze und, solange sie sich überschlägt, an der Mitte. */
  readonly leash: Vec2;
  readonly rotation: number;
}

/** Wie sie dabei liegt, von der Stelle aus gemessen, an der ihre Spitze ohne Abprallen wäre. `arm`: von der Mitte bis zur Spitze. */
export function poseOf({ x, y, turn }: Bounce, heading: number, arm: number): Pose {
  // Sie dreht sich um ihre Mitte. Würde nur der Drehpunkt umgeschaltet, ruckte sie am Anfang und am Ende.
  const middle = { x: x - Math.cos(heading) * arm, y: y - Math.sin(heading) * arm };
  const rotation = heading + turn;
  const tip = { x: middle.x + Math.cos(rotation) * arm, y: middle.y + Math.sin(rotation) * arm };
  return { tip, middle, leash: turn === 0 ? tip : middle, rotation };
}

/**
 * So weit ist sie neben ihrem Weg an der Leine. `side`: Seite, zu der sie abprallt. `age`: Zeit seit dem Treffer, ohne den
 * Stillstand. `room`: Abstand zur Figur in Bildpunkten der Welt, weiter als bis zur Hälfte springt sie nicht.
 */
export function bounceAt(age: number, side: number, room: number): Bounce {
  const share = age / BOUNCE_SECONDS;
  const back = side * Math.min(BACK, room / 2);
  if (age <= 0 || age >= BOUNCE_SECONDS + CATCH_UP_SECONDS) return { x: 0, y: 0, turn: 0 };
  if (share >= 1) return { x: back * (1 - (age - BOUNCE_SECONDS) / CATCH_UP_SECONDS), y: 0, turn: 0 };
  // Der Schlag kommt am Anfang, danach trudelt sie aus.
  const eased = 1 - (1 - share) ** 2;
  return { x: back * eased, y: -HIGH * 4 * share * (1 - share), turn: side * 2 * Math.PI * eased };
}

/** So fein wird gesucht: Drehung im Bogenmaß und Abstand am Schaft in Bildpunkten der Welt. */
const NUDGE = 0.02;
const ALONG = 2;

/**
 * Steckt sie in einem Tier, das hinfällt, dann schiebt der Boden ihr hinteres Ende hoch: So weit dreht sie sich um die Spitze `tip`,
 * bis der Schaft nirgends mehr im Fels steckt. `length`: von der Spitze bis zum hinteren Ende. Ist nirgends Platz, bleibt sie, wie sie war.
 */
export function clearOf(heading: number, tip: Vec2, length: number, isFree: (at: Vec2) => boolean): number {
  const side = Math.cos(heading) < 0 ? -1 : 1;
  const fits = (angle: number) => {
    for (let along = length; along > length / 4; along -= ALONG) if (!isFree({ x: tip.x - Math.cos(angle) * along, y: tip.y - Math.sin(angle) * along })) return false;
    return true;
  };
  for (let turn = 0; turn < Math.PI; turn += NUDGE) if (fits(heading + side * turn)) return heading + side * turn;
  return heading;
}
