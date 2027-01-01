import type { Vec2 } from "../../contracts";
import { at, blendPoint, lerp, TURN } from "../combat/beast";
import { Body } from "../combat/body";
import { type Canvas, smooth } from "../stilprobe/pixels";
import { blendClaw, type Claw, colorOf, type Face, paintClaw, paintFace, paintLeg, type Skin } from "./limbs";
import type { After } from "./poses";

/** Der dritte Abschnitt: ohne Haus. Klein, weich und voller Angst. Alles an ihm schützt den Hinterleib. */

const THIRD_STAGE = ["bare", "bare-run", "bare-announce", "bare-attack", "bare-recover", "bare-open", "bare-cower", "bare-calm", "bare-wade"] as const;
export type BarePose = (typeof THIRD_STAGE)[number];
export const BARE_FRAMES: Readonly<Record<BarePose, number>> = { bare: 12, "bare-run": 10, "bare-announce": 10, "bare-attack": 5, "bare-recover": 5, "bare-open": 12, "bare-cower": 12, "bare-calm": 20, "bare-wade": 16 };

export interface BareState {
  readonly body: Vec2;
  readonly claw: Claw;
  readonly small: Claw;
  readonly feet: readonly Vec2[];
  readonly face: Face;
  /** Wie fest er den Hinterleib einrollt, 0 bis 1. */
  readonly curl: number;
  readonly danger: number;
  readonly glint?: number;
  readonly streaks?: number;
}

const FEET = [at(-4, 0), at(22, 0), at(-14, 0), at(12, 0)] as const;
const FACE: Face = { out: 1, stalk: 10, lean: 0, gaze: at(0.4, 0), mood: "afraid", feelers: 0.3 };
const BARE: BareState = {
  body: at(2, -19),
  claw: { elbow: at(10, 0), wrist: at(14, 6), angle: 0.16, open: 0.2 },
  small: { elbow: at(6, 3), wrist: at(10, 6), angle: 0.5, open: 0.3 },
  feet: FEET,
  face: FACE,
  curl: 0.6,
  danger: 0,
};
/** Geduckt, die offene Schere flach nach vorn. Wie beim Hieb am Boden: Wer das sieht, springt. */
const DRAWN: BareState = {
  body: at(-12, -13),
  claw: { elbow: at(-2, 6), wrist: at(5, 0), angle: -0.02, open: 1.35 },
  small: { elbow: at(6, 0), wrist: at(11, -6), angle: -0.6, open: 0.9 },
  feet: [at(-10, 0), at(16, 0), at(-22, 0), at(8, 0)],
  face: { ...FACE, stalk: 12, lean: -0.25, gaze: at(0.8, 0), mood: "wild", feelers: 0 },
  curl: 1,
  danger: 1,
};
const SNAPPED: BareState = {
  body: at(12, -18),
  claw: { elbow: at(14, 0), wrist: at(25, 5), angle: 0.05, open: 0 },
  small: { elbow: at(7, 2), wrist: at(12, 5), angle: 0.6, open: 0 },
  feet: [at(0, 0), at(30, 0), at(-14, 0), at(24, 0)],
  face: { ...FACE, stalk: 9, lean: 0.6, gaze: at(1, 0.2), mood: "wild", feelers: 0 },
  curl: 0.15,
  danger: 1,
};
const PANTING: BareState = {
  body: at(4, -13),
  claw: { elbow: at(12, 0), wrist: at(19, 2), angle: 0.02, open: 0.3 },
  small: { elbow: at(6, 3), wrist: at(11, 5), angle: 0.7, open: 0.1 },
  feet: [at(-6, 0), at(24, 0), at(-18, 0), at(16, 0)],
  face: { ...FACE, stalk: 7, lean: 0.7, gaze: at(0, 0.7), mood: "tired", feelers: 0 },
  curl: 0.1,
  danger: 0,
};

const blend = (a: BareState, b: BareState, t: number): BareState => ({
  body: blendPoint(a.body, b.body, t),
  claw: blendClaw(a.claw, b.claw, t),
  small: blendClaw(a.small, b.small, t),
  feet: a.feet.map((foot, i) => blendPoint(foot, b.feet[i] ?? foot, t)),
  face: { ...(t < 0.5 ? a.face : b.face), stalk: lerp(a.face.stalk, b.face.stalk, t), lean: lerp(a.face.lean, b.face.lean, t), gaze: blendPoint(a.face.gaze, b.face.gaze, t) },
  curl: lerp(a.curl, b.curl, t),
  danger: lerp(a.danger, b.danger, t),
});

const PHASES = [0.5, 0, 0.25, 0.75] as const;
/** Ein Durchgang sind immer zwei Felder Weg. `grounded`: So lange bleibt ein Fuß stehen. */
const stepping = (t: number, grounded: number, lift: number): readonly Vec2[] =>
  FEET.map((foot, i) => {
    const phase = (t + (PHASES[i] ?? 0)) % 1;
    const half = 16 * grounded;
    if (phase < grounded) return at(foot.x + lerp(half, -half, phase / grounded), 0);
    const swing = (phase - grounded) / (1 - grounded);
    return at(foot.x + lerp(-half, half, swing), -lift * Math.sin(swing * Math.PI));
  });

/** `after`: Für `bare-recover`. Er kommt aus dem Angriff zurück, oder bei `rest` aus dem Kauern hoch. */
export function bareAt(pose: BarePose, t: number, after?: After): BareState {
  const wave = Math.sin(t * TURN);
  switch (pose) {
    case "bare": {
      // Er zittert und schaut sich immer wieder um, wo sein Haus ist.
      const shiver = Math.round(t * 12) % 2 === 0 ? 0.5 : -0.5;
      const look = t < 0.4 ? 0.8 : t < 0.8 ? -1 : 0;
      return { ...BARE, body: at(2 + shiver, -19), curl: 0.6 + 0.1 * wave, face: { ...FACE, gaze: at(look, -0.1), lean: look * 0.25 } };
    }
    case "bare-run": {
      // Ein Durchgang sind zwei Felder Weg, die Beine wirbeln.
      const feet = stepping(t, 0.5, 6);
      return { ...BARE, body: at(4, -18 - Math.abs(Math.sin(t * TURN * 2)) * 2), feet, claw: { ...BARE.claw, wrist: at(15, 3 + wave * 2), angle: -0.1 }, curl: 0.35 + 0.15 * wave, face: { ...FACE, lean: 0.35, gaze: at(0.9, 0) } };
    }
    case "bare-announce": {
      const back = blend(BARE, DRAWN, smooth(0, 0.3, t));
      const shiver = t > 0.3 ? (Math.round(t * BARE_FRAMES["bare-announce"]) % 2 === 0 ? 1 : -1) : 0;
      return { ...back, body: at(back.body.x + shiver - smooth(0.7, 1, t) * 3, back.body.y), danger: Math.max(0.6, back.danger), glint: smooth(0.55, 0.9, t) };
    }
    case "bare-attack":
      return t < 0.2 ? { ...blend(DRAWN, SNAPPED, 0.6), danger: 1, streaks: 16 } : t < 0.6 ? { ...SNAPPED, streaks: 34 } : { ...SNAPPED, danger: 0.5 };
    case "bare-recover":
      return { ...blend(after === "rest" ? bareAt("bare-cower", 0) : SNAPPED, BARE, smooth(0, 1, t + 1 / BARE_FRAMES["bare-recover"])), face: FACE, danger: 0 };
    case "bare-open": {
      const pant = Math.sin(t * TURN * 4);
      const low = { ...PANTING, body: at(4, -13 + pant), curl: 0.1 + pant * 0.05 };
      return t > 0.7 ? blend(low, BARE, smooth(0.7, 1, t)) : { ...blend(SNAPPED, low, smooth(0, 0.3, t + 0.05)), danger: 0 };
    }
    case "bare-cower": {
      // Er macht sich ganz klein und hält die Schere vor sich.
      const shiver = Math.round(t * 12) % 2 === 0 ? 0.6 : -0.6;
      return {
        ...BARE,
        body: at(-2 + shiver, -12),
        claw: { elbow: at(12, 0), wrist: at(19, 4), angle: -1.35, open: 0 },
        small: { elbow: at(6, 0), wrist: at(12, -3), angle: -0.9, open: 0 },
        feet: [at(-6, 0), at(12, 0), at(-14, 0), at(6, 0)],
        face: { ...FACE, stalk: 5, lean: -0.3, gaze: at(0.7, 0.3), mood: t > 0.5 && t < 0.75 ? "shut" : "afraid", feelers: 0 },
        curl: 1,
      };
    }
    case "bare-wade": {
      // Im Wasser hat er es nicht mehr eilig.
      const bob = Math.sin(t * TURN * 2);
      return { ...BARE, body: at(3, -16 + bob * 0.8), feet: stepping(t, 0.68, 4), curl: 0.3 + 0.06 * wave, claw: { ...BARE.claw, wrist: at(15, 3 + bob * 0.8), angle: 0.04 }, face: { ...FACE, lean: 0.25, gaze: at(0.8, 0.1), mood: t > 0.5 && t < 0.62 ? "shut" : "calm", feelers: 0.7 } };
    }
    case "bare-calm": {
      // Das Wasser tut ihm gut. Er atmet, blinzelt langsam und schaut einen an.
      const breath = 0.5 - 0.5 * Math.cos(t * TURN);
      return { ...BARE, body: at(2, -14 - breath), curl: 0.3 + 0.1 * breath, claw: { elbow: at(12, 0), wrist: at(19, 3 + breath), angle: 0.02, open: 0.12 + 0.1 * breath }, face: { ...FACE, lean: 0.2, gaze: at(0.6, 0.1), mood: t > 0.78 && t < 0.9 ? "shut" : "calm", feelers: 0.6 + 0.3 * breath } };
    }
  }
}

const LEG = { thigh: 13, shin: 21, thick: 3.4 };
const HIPS = [[-2, 1, -1, true], [9, 1, 1, true], [-5, 2, -1, false], [7, 2, 1, false]] as const;
export const BARE_CLAW = { size: 2.05, arm: 3.9 };
export const bareShoulder = ({ body }: BareState): Vec2 => at(body.x + 9, body.y + 1);

/** `overTail`: Was er auf dem Hinterleib trägt, gehört hinter Kopf, Scheren und vordere Beine. */
export function paintBare(canvas: Canvas, glow: Canvas, skin: Skin, state: BareState, t: number, overTail?: () => void): void {
  const { body, claw, small, feet, face, curl, danger } = state;
  const legs = (far: boolean) => {
    for (const [i, [x, y, side, isFar]] of HIPS.entries()) {
      const foot = feet[i];
      if (foot && isFar === far) paintLeg(canvas, skin, at(body.x + x, body.y + y), at(foot.x, foot.y - 1), side, LEG, far ? 0.45 : 0, 970 + i * 5);
    }
  };
  legs(true);
  // Der Hinterleib: weich, blass und geringelt. Je mehr Angst, desto enger.
  const tail = new Body();
  let [spot, angle] = [at(body.x - 6, body.y + 1), Math.PI + 0.5 - curl * 0.1];
  for (let i = 0; i < 9; i++) {
    const radius = 9.4 - i * 0.85;
    const next = at(spot.x + Math.cos(angle) * 5.2, Math.min(-radius * 0.9 - 1, spot.y + Math.sin(angle) * 5.2));
    tail.bone(spot, next, radius, radius - 0.85, i * 5.2);
    [spot, angle] = [next, angle - 0.13 - curl * 0.4];
  }
  const soft: Skin = { ...skin, crust: "none" };
  tail.paint(canvas, (place) => colorOf(soft, { ...place, level: place.level * (((place.along % 5.2) + 5.2) % 5.2 < 1.1 ? 0.62 : 1) }, 993, true), 0.45);
  overTail?.();
  paintClaw(canvas, skin, at(body.x + 8, body.y), small, { size: 0.95, arm: 2.4 }, 990);
  new Body().dome(body, 12.5, 9, 0.1).paint(canvas, (place) => colorOf(skin, place, 994), 0.5);
  const paintHead = () => paintFace(canvas, skin, at(body.x + 9, body.y - 6), face, t, danger > 0.4 ? glow : undefined);
  paintHead();
  legs(false);
  paintClaw(canvas, skin, bareShoulder(state), claw, BARE_CLAW, 985, danger, glow);
  // Hebt er sie über den Kopf, bleibt der Blick davor.
  if (claw.wrist.y < -10) paintHead();
}
