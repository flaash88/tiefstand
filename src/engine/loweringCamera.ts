import type { Vec2, WaterState } from "../contracts";

export interface LoweringCamera {
  /**
   * Obere Bildkante in Feldern. `start` ist sie, wie sie der Figur folgt, `figureY` die Mitte der Figur, `rows` die Bildhöhe.
   * `shake` ist das Erzittern in Bildpunkten der Welt.
   */
  look(start: number, figureY: number, rows: number, water: WaterState, seconds: number): { readonly top: number; readonly shake: Vec2 };
}

/** So lange löst sich der Blick von der Figur, verweilt am Ende und kehrt zurück. */
const LEAVE_SECONDS = 3;
const LINGER_SECONDS = 3.5;
const RETURN_SECONDS = 3;
/** Wo die Wasserlinie im Bild liegen soll, am Anfang und am Ende, als Anteil von oben. */
const LINE_AT = [0.3, 0.78] as const;
/** So nah darf die Figur dem Bildrand kommen, als Anteil von oben. */
const FIGURE_WITHIN = [0.16, 0.8] as const;
/** Oben hält sie auch Platz für die Funkanzeige, in Feldern. Das zählt vor allem am Handy. */
const BELOW_RADIO = 5.5;
/** Stärke in Bildpunkten: der Schlag beim Öffnen und das Grollen, solange das Wasser am schnellsten fällt. */
const BLOW = 2.2;
const RUMBLE = 0.45;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (value: number) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Solange das Meer sinkt, führt die Wasserlinie den Blick, und die Figur bleibt im Bild. Danach folgt er wieder ihr. */
export function createLoweringCamera(isCalm: () => boolean): LoweringCamera {
  let settledAt = -Infinity;
  let wasLowering = false;
  return {
    look(start, figureY, rows, { surfaceY, lowering }, seconds) {
      if (wasLowering && !lowering) settledAt = seconds;
      wasLowering = lowering !== null;
      const share = lowering ? lowering.elapsedSeconds / lowering.durationSeconds : 1;
      const weight = lowering
        ? smooth(lowering.elapsedSeconds / LEAVE_SECONDS)
        : 1 - smooth((seconds - settledAt - LINGER_SECONDS) / RETURN_SECONDS);

      const strength = lowering && !isCalm() ? BLOW * Math.exp(-lowering.elapsedSeconds * 2.2) + RUMBLE * Math.sin(Math.PI * share) ** 2 : 0;
      const shake = strength === 0 ? { x: 0, y: 0 } : { x: strength * 0.6 * Math.sin(seconds * 61), y: strength * Math.sin(seconds * 47 + 1) };
      if (weight === 0) return { top: start, shake };

      const [first, last] = LINE_AT;
      const [above, below] = FIGURE_WITHIN;
      const wanted = surfaceY - (first + (last - first) * smooth(share)) * rows;
      const top = clamp(wanted, figureY - below * rows, figureY - Math.max(above * rows, BELOW_RADIO));
      return { top: start + (top - start) * weight, shake };
    },
  };
}
