import type { EffectKind, Vec2 } from "../../contracts";

/** So lange zittert das Bild nach einem schweren Schlag. */
export const SHAKE_SECONDS = 0.2;
/** So oft in der Sekunde wechselt die Figur beim Flackern zwischen blass und voll. */
const FLICKERS = 14;
const FLICKER_ALPHA = 0.45;
const CALM_ALPHA = 0.65;

// `isCalm`: ohne Wackeln und Blitze. Was Gefahr ankündigt, fragt hier nicht nach und bleibt, wie es ist.

/** Ausschlag des Bilds in Bildpunkten der Welt, wenn es noch `left` Sekunden zittert. */
export function jitterAt(left: number, strength: number, isCalm: boolean): Vec2 {
  const size = isCalm ? 0 : strength * (left / SHAKE_SECONDS) ** 2;
  return { x: size * 0.6 * Math.sin(left * 170), y: size * Math.cos(left * 210) };
}

/** So deckend ist die Figur, solange ihr noch `graceSeconds` lang nichts geschehen kann. */
export function paleness(graceSeconds: number, isCalm: boolean): number {
  if (graceSeconds <= 0) return 1;
  if (isCalm) return CALM_ALPHA;
  return Math.floor(graceSeconds * FLICKERS) % 2 === 0 ? FLICKER_ALPHA : 1;
}

/** So deckend ist ein gedämpfter Effekt. */
export const MUTED_ALPHA = 0.5;

/** Im ruhigen Bild blitzt nur noch auf, was etwas sagt: das Zeichen für die Schwachstelle. */
export const isMuted = (kind: EffectKind, isCalm: boolean): boolean => isCalm && kind !== "weak";
