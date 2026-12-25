/** Gleicht Rundungsfehler aus, damit bloßes Berühren nicht als Überlappen zählt. */
export const EPSILON = 1e-6;

/** Erstes Feld hinter einer linken oder oberen Kante. */
export const firstTile = (edge: number) => Math.floor(edge + EPSILON);
/** Letztes Feld vor einer rechten oder unteren Kante. */
export const lastTile = (edge: number) => Math.ceil(edge - EPSILON) - 1;

/** Ab dieser Auslenkung zählt der Stick als „hoch“, „runter“ oder „schräg“. */
const STICK_THRESHOLD = 0.5;
/** -1, 0 oder 1 */
export const stickDirection = (value: number) => (Math.abs(value) > STICK_THRESHOLD ? Math.sign(value) : 0);

export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Nähert sich dem Ziel um höchstens `maxChange`. */
export const approach = (value: number, target: number, maxChange: number) =>
  value + clamp(target - value, -maxChange, maxChange);
