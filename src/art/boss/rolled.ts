import type { Vec2 } from "../../contracts";
import { at, blendPoint, DANGER, lerp, point, TURN } from "../combat/beast";
import { Body } from "../combat/body";
import { INK } from "../stilprobe/palette";
import { type Canvas, mix, smooth } from "../stilprobe/pixels";
import { type HullDress, type HullPlace, onHull, paintHull, paintInside, reachBelow } from "./hull";
import { blendClaw, colorOf, paintClaw, paintFace, paintLeg, type Skin, turnClaw } from "./limbs";

/** Der zweite Abschnitt: eingerollt. Alles hängt am Drehwinkel, darum passt jedes Bild zum nächsten. */

const SECOND_STAGE = ["curl", "roll", "bump", "dazed"] as const;
export type RolledPose = (typeof SECOND_STAGE)[number];
export const ROLLED_FRAMES: Readonly<Record<RolledPose, number>> = { curl: 18, roll: 24, bump: 6, dazed: 24 };

/** Mitte der eingerollten Gestalt am Rumpf. */
const MIDDLE = at(-7, 17);
/** Was er eingerollt darunter hat, als Kreise am Rumpf: Bauch, Beine und Schere. `a`, `b`, Halbmesser. */
const UNDERSIDE = [[-46, -8, 4], [-34, -13, 5], [-18, -17, 5], [-6, -19, 4], [6, -20, 5], [22, -18, 7], [34, -12, 8], [42, -4, 5]] as const;

export interface RolledState {
  /** So weit gedreht. 0: aufrecht, eine halbe Drehung: auf dem Rücken. */
  readonly turn: number;
  readonly x: number;
  readonly danger: number;
  readonly glint?: number;
  readonly isSpinning?: boolean;
  /** Er liegt auf dem Rücken und strampelt, 0 bis 1. */
  readonly flail?: number;
  /** Eben aufgeprallt, 0 bis 1. */
  readonly impact?: number;
}

/** So viele Bilder am Anfang von `curl` zieht er alles ein, und so viele am Ende von `dazed` kommt er wieder auf die Beine. */
const TUCK_IN = 5;
const TUCK_OUT = 4;
/** Wie weit er in diesem Bild eingezogen ist, 0 bis 1. `undefined`: Er ist ganz eingerollt. */
export function tuckShare(pose: RolledPose, index: number): number | undefined {
  if (pose === "curl" && index < TUCK_IN) return smooth(0, 1, (index + 1) / (TUCK_IN + 1));
  const left = ROLLED_FRAMES.dazed - index;
  return pose === "dazed" && left <= TUCK_OUT ? smooth(0, 1, left / (TUCK_OUT + 1)) : undefined;
}

const LANDED = Math.PI + 0.16;
/** `impactFrame`: Auf diesem Bild von `roll` ist er aufgeprallt. */
export function rolledAt(pose: RolledPose, t: number, impactFrame = 7): RolledState {
  switch (pose) {
    case "curl": {
      // Er wippt zurück, wie ein Rad, das man aufzieht. Im letzten Bild geht es schon los.
      const back = smooth(0.26, 0.55, t);
      if (t > 0.93) return { turn: -0.27, x: -8, danger: 1, glint: 1 };
      const shiver = t > 0.55 ? (Math.round(t * ROLLED_FRAMES.curl) % 2 === 0 ? 0.03 : -0.03) : 0;
      return { turn: -0.42 * back + shiver - 0.12 * smooth(0.75, 0.9, t), x: -10 - 4 * back, danger: 0.5 + 0.5 * back, glint: smooth(0.6, 0.88, t) };
    }
    case "roll":
      return { turn: t * TURN, x: 0, danger: 1, isSpinning: true };
    case "bump": {
      // Der Aufprall wirft ihn herum, bis er auf dem Rücken liegt.
      const start = (impactFrame / ROLLED_FRAMES.roll) * TURN;
      return { turn: lerp(start, start > LANDED + 0.6 ? LANDED + TURN : LANDED, smooth(-0.1, 0.8, t)), x: -14 * smooth(0, 0.7, t), danger: 0, impact: t };
    }
    case "dazed": {
      // Er schaukelt aus. Zum Schluss wirft er sich mit Schwung wieder auf die Beine.
      const flail = smooth(0, 0.14, t) * (1 - smooth(0.6, 0.7, t));
      const over = smooth(0.63, 0.82, t);
      return { turn: lerp(Math.PI + 0.16 * Math.cos(t * 22) * Math.max(0.2, 1 - t * 1.6), TURN, over), x: -14 + 4 * over, danger: 0, flail };
    }
  }
}

/** Die Lage des Rumpfs, bei der die ganze Gestalt den Boden gerade berührt. */
export function placeOf({ turn, x }: RolledState): HullPlace {
  const lying = { foot: at(0, 0), tilt: turn };
  const middle = onHull(lying, MIDDLE.x, MIDDLE.y);
  const below = Math.max(reachBelow(turn), ...UNDERSIDE.map(([a, b, radius]) => onHull(lying, a, b).y + radius));
  return { foot: at(x - middle.x, 1 - below), tilt: turn };
}

const FOLDED = [[-34, -14, -48, -4], [-14, -19, -30, -10], [6, -20, -10, -13]] as const;

/** Bauch unter dem Rand. `share`: wie weit er herausschaut, `open`: Er liegt hell und offen da. */
export function paintBelly(canvas: Canvas, skin: Skin, place: HullPlace, share: number, open = 0): void {
  const belly = new Body().dome(onHull(place, -6, -3), 47 * (0.7 + 0.3 * share), 19 * share, place.tilt);
  belly.paint(
    canvas,
    (spot) => {
      const folded = mix(colorOf(skin, spot, 992), INK, 0.35);
      return open === 0 ? folded : mix(folded, colorOf({ ...skin, crust: "none" }, spot, 992, Math.round(Math.abs(spot.along)) % 9 > 1), open);
    },
    0.45,
  );
}

export function paintRolled(canvas: Canvas, skin: Skin, state: RolledState, dress: HullDress, t: number): HullPlace {
  const place = placeOf(state);
  const { turn, flail = 0 } = state;
  const to = (a: number, b: number): Vec2 => onHull(place, a, b);
  const folded = turnClaw({ elbow: at(6, 13), wrist: at(-2, 21), angle: 2.95, open: 0.05 }, turn);
  paintBelly(canvas, skin, place, 1, flail);
  if (flail > 0) {
    // Auf dem Rücken: Die Beine rudern in der Luft, der weiche Bauch liegt offen.
    const kick = (i: number) => Math.sin(t * TURN * 5 + i * 2.1) * flail;
    for (const [i, a] of [-42, -24, 18].entries()) {
      const hip = to(a, -14);
      const reach = flail * 34;
      paintLeg(canvas, skin, hip, at(hip.x + (i > 1 ? -16 : 14) * flail + kick(i) * 9, hip.y - reach - 8 - Math.abs(kick(i + 1)) * 6), i > 1 ? -1 : 1, { thigh: 18, shin: 28, thick: 5 }, i === 1 ? 0.5 : 0, 970 + i * 5);
    }
    // Der Kopf taucht hinter dem Rand auf und wieder ab.
    const neck = to(2, -17);
    paintFace(canvas, skin, at(neck.x, neck.y - 2 + (1 - flail) * 26), { out: 1, stalk: 9 * flail, lean: 0.35 * kick(4), gaze: at(kick(5) * 0.8, kick(6) * 0.6), mood: Math.sin(t * 40) > 0.4 ? "shut" : "tired", feelers: 0 }, t);
    paintInside(canvas, place, dress);
    paintHull(canvas, place, dress);
    const limp = { elbow: at(-15, -7 + kick(2) * 3), wrist: at(-27, -9 + kick(3) * 5), angle: Math.PI + 0.35 + kick(3) * 0.15, open: 0.5 + 0.3 * kick(1) };
    paintClaw(canvas, skin, blendPoint(to(36, 8), to(26, -10), flail), blendClaw(folded, limp, flail), { size: 2.7, arm: 5.5 }, 985);
    return place;
  }
  // Eingerollt: Beine und Schere liegen dicht an und machen die offene Seite rund.
  paintInside(canvas, place, dress);
  paintHull(canvas, place, dress);
  for (const [i, [a, b, footA, footB]] of FOLDED.entries()) {
    const part = new Body().bone(to(a + 14, b + 9), to(a, b), 5, 4.6).bone(to(a, b), to(footA, footB), 4.2, 1.5, 20);
    part.paint(canvas, (spot) => colorOf(skin, spot, 970 + i * 5), 0.6);
  }
  paintClaw(canvas, skin, to(36, 8), folded, { size: 2.7, arm: 5.6 }, 985);
  return place;
}

/** Ein Kranz aus Schlieren, der sich mitdreht, und Striche dahinter. */
export function paintSpin(glow: Canvas, state: RolledState, place: HullPlace): void {
  const middle = onHull(place, MIDDLE.x, MIDDLE.y);
  for (const offset of [0, TURN / 2]) {
    for (let i = 0; i < 120; i++) {
      for (let thick = 0; thick < 3; thick++) {
        const spot = point(middle, state.turn + offset - i * 0.0104, 71 - thick);
        if (spot.y < -1) glow.wash(spot.x, spot.y, DANGER, 0.55 * (1 - i / 124), 6);
      }
    }
  }
  for (const [y, length] of [[-26, 30], [-8, 44], [12, 34], [28, 22]] as const) {
    for (let i = 0; i < length; i++) for (const thick of [0, 1]) if (middle.y + y + thick < -1) glow.wash(middle.x - 74 - i, middle.y + y + thick, DANGER, 0.8 * (1 - i / length), 6);
  }
}
