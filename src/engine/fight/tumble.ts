import type { Vec2 } from "../../contracts";

/** So lange überschlägt sich, wen der Haken heranzieht. Er landet, wenn auch der Zug zu Ende ist. */
export const TUMBLE_SECONDS = 0.3;
/** So hoch hebt es ihn dabei, in Bildpunkten der Welt. */
const HIGH = 13;
/** So lange stemmt sich einer gegen den Haken, und so weit gibt er dabei nach, in Bildpunkten der Welt. */
export const BRACE_SECONDS = 0.4;
const GIVES = 9;
/** So weit lehnt er sich dabei zurück, und so stark zittert er, im Bogenmaß. */
const LEANS = 0.26;
const TREMBLES = 0.07;

/**
 * Wie weit er über dem Boden ist und wie weit er noch bis auf den Rücken hat, im Bogenmaß. `side`: Dorthin wird er gezogen, nach
 * rechts positiv. Er liegt für die Spielregeln sofort. Das Bild dafür zeigt ihn auf dem Rücken, darum beginnt es verkehrt herum.
 */
export function tumbleAt(age: number, side: number): { readonly lift: number; readonly turn: number } {
  if (age >= TUMBLE_SECONDS) return { lift: 0, turn: 0 };
  const share = Math.max(0, age / TUMBLE_SECONDS);
  // Erst reißt es ihn hoch, dann fällt er schneller.
  return { lift: HIGH * Math.sin(Math.PI * share ** 0.8), turn: -side * Math.PI * (1 - share) ** 1.2 };
}

/** So weit verschiebt sich die Unterkante, wenn sich ein Bild um seine Mitte dreht. `half`: halbe Höhe. */
export const turnedAround = (turn: number, half: number): Vec2 => (turn === 0 ? { x: 0, y: 0 } : { x: -Math.sin(turn) * half, y: (Math.cos(turn) - 1) * half });

/**
 * Er stemmt sich gegen den Haken: So weit rutscht er zur Figur hin, und so weit lehnt er sich von ihr weg, im Bogenmaß. `side`: Dort
 * steht die Figur. Danach steht er wieder, wo er war.
 */
export function braceAt(age: number, side: number): { readonly x: number; readonly lean: number } {
  if (age >= BRACE_SECONDS) return { x: 0, lean: 0 };
  const share = age / BRACE_SECONDS;
  const strain = Math.sin(Math.PI * share ** 0.5);
  return { x: side * GIVES * strain, lean: -side * strain * (LEANS + TREMBLES * Math.sin(age * 75)) };
}
