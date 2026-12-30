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
