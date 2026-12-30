/** Ein Ring aus Grafikpunkten, der im Uhrzeigersinn abläuft. Ohne Browser, damit es sich testen lässt. */
import type { PixelImage } from "../contracts";

type Color = readonly [red: number, green: number, blue: number];
const SIZE = 24;
const OUTER = 11.6;
const INNER = 9.6;

/** Alle Punkte des Rings, von oben an im Uhrzeigersinn. */
const POINTS: readonly number[] = Array.from({ length: SIZE * SIZE }, (_, at) => {
  const [x, y] = [(at % SIZE) + 0.5 - SIZE / 2, Math.floor(at / SIZE) + 0.5 - SIZE / 2];
  const turn = Math.atan2(x, -y) / (2 * Math.PI);
  return { at, far: Math.hypot(x, y), turn: turn < 0 ? turn + 1 : turn };
})
  .filter(({ far }) => far <= OUTER && far >= INNER)
  .toSorted((a, b) => a.turn - b.turn)
  .map(({ at }) => at);

/** Mehr Bilder braucht es nicht, dazwischen ändert sich kein Punkt. */
export const RING_STEPS = POINTS.length;

/** So viele Punkte leuchten noch. Der letzte geht erst aus, wenn es vorbei ist. */
export const ringStep = (left: number, whole: number): number => (whole <= 0 ? 0 : Math.ceil(Math.min(1, Math.max(0, left / whole)) * RING_STEPS));

/** Was schon um ist, verschwindet von oben an. */
export function drawRing(lit: number, on: Color, off: Color): PixelImage {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (const [index, at] of POINTS.entries()) data.set([...(index >= RING_STEPS - lit ? on : off), 255], at * 4);
  return { width: SIZE, height: SIZE, data };
}
