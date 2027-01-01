import type { SwimGaze, Vec2 } from "../../contracts";
import type { Canvas } from "../stilprobe/pixels";

const HALF = Math.SQRT1_2;
/** Richtung des Blicks und die Maske dazu: `g` Glas, `h` Glanz, `i` Rand, `r` Licht auf der Kante. Der Glanz sitzt immer oben. Nach oben ist mehr Glas zu sehen, sonst gleicht ein Blick dem anderen. */
const GAZES: Readonly<Record<SwimGaze, { readonly direction: Vec2; readonly mask: readonly string[] }>> = {
  front: { direction: { x: 1, y: 0 }, mask: ["iiir", "ighr", "iggr", "iiir"] },
  "front-up": { direction: { x: HALF, y: -HALF }, mask: ["irrr", "gghr", "iggr", ".igi"] },
  up: { direction: { x: 0, y: -1 }, mask: ["rrrr", "ghhg", "gggg", "iiii"] },
  "back-up": { direction: { x: -HALF, y: -HALF }, mask: ["rrri", "rhgg", "rggi", "igi."] },
  back: { direction: { x: -1, y: 0 }, mask: ["riii", "rhgi", "rggi", "riii"] },
  "back-down": { direction: { x: -HALF, y: HALF }, mask: [".ii.", "ihgi", "rggi", "rri."] },
  down: { direction: { x: 0, y: 1 }, mask: ["iiii", "ighi", "iggi", "rrrr"] },
  "front-down": { direction: { x: HALF, y: HALF }, mask: [".ii.", "ighi", "iggr", ".irr"] },
};
/** So weit sitzt die Maske vor der Mitte des Kopfs. */
const FORWARD = 2.3;

export const gazeOf = (gaze: SwimGaze): Vec2 => GAZES[gaze].direction;

/** Wohin der Kopf rückt: ein wenig zum Blick hin. Schaut sie über die Schulter, hebt er sich vom Rücken ab, sonst läge die Maske im Schal. */
export function headShift(gaze: SwimGaze | undefined, ahead: Vec2, spine: Vec2): Vec2 {
  if (!gaze) return { x: 0, y: 0 };
  const { direction } = GAZES[gaze];
  const away = Math.max(0, -(direction.x * ahead.x + direction.y * ahead.y));
  const toward = 0.8 * (1 - away);
  return { x: direction.x * toward + spine.x * 2.4 * away, y: direction.y * toward + spine.y * 2.4 * away };
}

export function paintMask(canvas: Canvas, gaze: SwimGaze, head: Vec2, frame: number, rim: number): void {
  const { direction, mask } = GAZES[gaze];
  canvas.sprite(Math.round(head.x + direction.x * FORWARD) - 2, Math.round(head.y + direction.y * FORWARD) - 2, mask, { g: 0x82c9b5, h: 0xe8fbe4, i: frame, r: rim });
}
