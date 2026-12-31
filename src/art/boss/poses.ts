import type { Vec2 } from "../../contracts";
import { at, blendPoint, lerp, TURN } from "../combat/beast";
import { smooth } from "../stilprobe/pixels";
import type { HullPlace } from "./hull";
import { blendClaw, type Claw, type Face } from "./limbs";

/** Wie er im Meer lebt. */
export const PEACEFUL = ["asleep", "peek", "rise", "graze", "wander"] as const;
/** Womit der Kampf beginnt. `hammer` ist der große Schlag von oben, `sweep` fegt flach über den Boden. */
const FIRST_STAGE = ["wake", "stand", "walk", "hammer-announce", "hammer", "sweep-announce", "sweep", "recover", "open", "kneel", "rest"] as const;
export type HousedPose = (typeof PEACEFUL)[number] | (typeof FIRST_STAGE)[number];

/** Was davor war. Danach richtet sich, wo die nächste Bewegung beginnt. */
export type After = "hammer" | "sweep" | "rest";

/** So viele Bilder hat jede Haltung. Kreisläufe: `asleep`, `peek`, `graze`, `wander`, `stand`, `walk` und `rest`. */
export const FRAMES: Readonly<Record<HousedPose, number>> = {
  asleep: 16, peek: 28, rise: 10, graze: 16, wander: 16,
  wake: 18, stand: 12, walk: 16, "hammer-announce": 14, hammer: 6, "sweep-announce": 12, sweep: 6, recover: 6, open: 24, kneel: 14, rest: 16,
};

export interface Pose {
  readonly hull: HullPlace;
  readonly claw: Claw;
  readonly small: Claw;
  /** Die Scheren sind drinnen. Kommen sie heraus, dann unter dem Rand hervor. */
  readonly isTucked?: boolean;
  /** Er frisst: Die kleine Schere ist vorn, die große liegt daneben. */
  readonly isEating?: boolean;
  /** Der Bauch schaut unter dem Rand hervor, weil er sich gerade einrollt, 0 bis 1. */
  readonly belly?: number;
  /** Er trägt gerade ein Blatt zum Mund. */
  readonly morsel?: boolean;
  /** Wo die Füße stehen, zwei hinten im Schatten, dann drei vorn. Fehlt es: Er sitzt auf dem Boden und hat sie eingezogen. */
  readonly feet?: readonly Vec2[];
  /** Er steht noch zu tief: Die Beine kommen erst unter dem Rand hervor. */
  readonly isLow?: boolean;
  readonly face: Face;
  /** So stark glüht die Gefahr, 0 bis 1. */
  readonly danger: number;
  readonly glint?: number;
  /** Spur der Schere in der Luft: Mitte, Radius, von und bis Winkel. */
  readonly trail?: { readonly center: Vec2; readonly radius: number; readonly from: number; readonly to: number };
  /** Der flache Hieb zieht Striche hinter sich her. So lang sind sie. */
  readonly streaks?: number;
  /** Die Schere ist eben auf den Boden geschlagen, 0 bis 1. */
  readonly impact?: number;
  /** Sand und Kalk, die beim Aufstehen und Hinfallen vom Rand rieseln, 0 bis 1. */
  readonly crumbs?: number;
  /** Er keucht: So weit ist die Wolke vor seinem Mund, 0 bis 1. */
  readonly puff?: number;
}

const FEET = [at(-36, 0), at(6, 0), at(-66, 0), at(-22, 0), at(26, 0)] as const;
const FACE: Face = { out: 1, stalk: 10, lean: 0.25, gaze: at(0.5, 0.2), mood: "calm", feelers: 0.4 };

const STAND: Pose = {
  hull: { foot: at(-14, -25), tilt: -0.03 },
  claw: { elbow: at(16, -4), wrist: at(25, 9), angle: 0.42, open: 0.18 },
  small: { elbow: at(9, 5), wrist: at(15, 10), angle: 0.7, open: 0.3 },
  feet: FEET,
  face: FACE,
  danger: 0,
};
/** Ein Hügel wie jeder andere. Nichts verrät ihn. */
const HILL: Pose = {
  hull: { foot: at(-14, 4), tilt: 0.02 },
  claw: { elbow: at(-18, 4), wrist: at(-35, 5), angle: 0.05, open: 0 },
  small: { elbow: at(-8, 4), wrist: at(-12, 4), angle: 0.2, open: 0 },
  isTucked: true,
  face: { ...FACE, out: 0, stalk: 3, mood: "shut" },
  danger: 0,
};
/** Hoch aufgerichtet, die Schere über allem. Der große Schlag. */
const RAISED: Pose = {
  hull: { foot: at(-20, -29), tilt: -0.24 },
  claw: { elbow: at(31, -11), wrist: at(20, -40), angle: -1.25, open: 0.85 },
  small: { elbow: at(10, 0), wrist: at(18, -4), angle: -0.3, open: 0.7 },
  feet: [at(-36, 0), at(8, 0), at(-66, 0), at(-22, 0), at(36, -12)],
  face: { ...FACE, stalk: 13, lean: -0.05, gaze: at(0.7, 0.6), mood: "wild", feelers: 0 },
  danger: 1,
};
const SLAMMED: Pose = {
  hull: { foot: at(-8, -21), tilt: 0.12 },
  claw: { elbow: at(23, -7), wrist: at(40, 10), angle: 0.3, open: 0 },
  small: { elbow: at(8, 5), wrist: at(12, 11), angle: 0.9, open: 0 },
  feet: [at(-38, 0), at(4, 0), at(-68, 0), at(-22, 0), at(30, 0)],
  face: { ...FACE, stalk: 9, lean: 0.7, mood: "wild", feelers: 0 },
  danger: 1,
};
/** Tief geduckt, die offene Schere weit zurückgezogen. Der flache Hieb. */
const COILED: Pose = {
  hull: { foot: at(-28, -17), tilt: -0.07 },
  claw: { elbow: at(5, 10), wrist: at(12, 6), angle: 0.02, open: 1.05 },
  small: { elbow: at(8, 0), wrist: at(15, -6), angle: -0.6, open: 0.8 },
  feet: [at(-46, 0), at(2, 0), at(-78, 0), at(-32, 0), at(22, 0)],
  face: { ...FACE, stalk: 12, lean: 0.05, gaze: at(0.9, 0.3), mood: "wild", feelers: 0 },
  danger: 1,
};
const LUNGED: Pose = {
  hull: { foot: at(4, -19), tilt: 0.07 },
  claw: { elbow: at(26, 4), wrist: at(46, 13), angle: 0.03, open: 0 },
  small: { elbow: at(8, 5), wrist: at(12, 11), angle: 0.9, open: 0 },
  feet: [at(-32, 0), at(14, 0), at(-66, 0), at(-16, 0), at(44, 0)],
  face: { ...FACE, stalk: 9, lean: 0.8, mood: "wild", feelers: 0 },
  danger: 1,
};
/** Ausgepumpt: Die Schere liegt schwer am Boden, die Augen hängen. */
const SPENT: Pose = {
  hull: { foot: at(-10, -11), tilt: 0.13 },
  claw: { elbow: at(20, -1), wrist: at(34, 0), angle: 0.04, open: 0.28 },
  small: { elbow: at(7, 5), wrist: at(12, 6), angle: 1.1, open: 0.1 },
  feet: [at(-42, 0), at(2, 0), at(-74, 0), at(-26, 0), at(32, 0)],
  face: { ...FACE, stalk: 7, lean: 0.95, gaze: at(0.2, 0.8), mood: "tired", feelers: 0 },
  danger: 0,
};
/** Die Beine geben nach, der Rumpf schlägt vorn auf. */
const KNELT: Pose = {
  hull: { foot: at(-4, -6), tilt: 0.2 },
  claw: { elbow: at(20, -8), wrist: at(37, -8), angle: 0.02, open: 0.3 },
  small: { elbow: at(7, 4), wrist: at(14, 4), angle: 0.8, open: 0.5 },
  feet: [at(-60, 0), at(-14, 0), at(-92, 0), at(-46, 0), at(56, 0)],
  face: { ...FACE, out: 0.93, stalk: 6, lean: 1.1, gaze: at(0, 0.6), mood: "shut", feelers: 0 },
  danger: 0,
};

/** Eingerollt, aber noch aufrecht. Genau so liegt er am Anfang von `curl`, siehe `rolled.ts`. */
const TUCKED: Pose = {
  hull: { foot: at(-3, -24), tilt: 0 },
  claw: { elbow: at(13, 11), wrist: at(5, 19), angle: 2.95, open: 0.05 },
  small: { elbow: at(2, 6), wrist: at(-4, 10), angle: 2.6, open: 0 },
  feet: [at(-30, -11), at(4, -11), at(-46, -12), at(-28, -8), at(-6, -8)],
  face: { ...FACE, out: 0, stalk: 3, mood: "shut", feelers: 0 },
  belly: 1,
  danger: 0.5,
};

function blend(a: Pose, b: Pose, t: number): Pose {
  const feet = a.feet && b.feet ? a.feet.map((foot, i) => blendPoint(foot, b.feet?.[i] ?? foot, t)) : (a.feet ?? b.feet);
  return {
    hull: { foot: blendPoint(a.hull.foot, b.hull.foot, t), tilt: lerp(a.hull.tilt, b.hull.tilt, t) },
    claw: blendClaw(a.claw, b.claw, t),
    small: blendClaw(a.small, b.small, t),
    ...(feet && { feet }),
    ...(a.isTucked && b.isTucked && { isTucked: true }),
    face: {
      out: lerp(a.face.out, b.face.out, t),
      stalk: lerp(a.face.stalk, b.face.stalk, t),
      lean: lerp(a.face.lean, b.face.lean, t),
      gaze: blendPoint(a.face.gaze, b.face.gaze, t),
      mood: t < 0.5 ? a.face.mood : b.face.mood,
      feelers: lerp(a.face.feelers, b.face.feelers, t),
    },
    ...((a.belly ?? b.belly) !== undefined && { belly: lerp(a.belly ?? 0, b.belly ?? 0, t) }),
    danger: lerp(a.danger, b.danger, t),
  };
}

/** Er zieht Beine, Schere und Kopf ein, `share` von 0 bis 1. Rückwärts kommt er wieder heraus. */
export function tuckedAt(share: number, after?: After): Pose {
  const pose = blend(after === "rest" ? KNELT : STAND, TUCKED, share);
  // Die Schere dreht sich über den Boden hinweg nach innen, nicht durch ihn hindurch.
  const lift = Math.sin(share * Math.PI);
  const { elbow, wrist } = pose.claw;
  // Die Füße bleiben am Boden, bis der Bauch aufliegt.
  const feet = (pose.feet ?? []).map(({ x }, i) => at(x, (TUCKED.feet?.[i]?.y ?? 0) * smooth(0.75, 1, share)));
  return { ...pose, feet, claw: { ...pose.claw, elbow: at(elbow.x, elbow.y - 12 * lift), wrist: at(wrist.x, wrist.y - 27 * lift), open: pose.claw.open * (1 - lift) } };
}

const moved = (pose: Pose, x: number, y: number, tilt = 0): Pose => ({ ...pose, hull: { foot: at(pose.hull.foot.x + x, pose.hull.foot.y + y), tilt: pose.hull.tilt + tilt } });

/** Ein Durchgang sind zwei Felder Weg. Am Boden wandert der Fuß genau so schnell zurück, wie er vorankommt. */
const STRIDE = 32;
const GROUNDED = 0.62;
/** Nie heben zwei nebeneinander zugleich. */
const PHASES = [0.5, 0, 0, 0.33, 0.66] as const;
function stepping(t: number, lift: number): readonly Vec2[] {
  const half = (STRIDE * GROUNDED) / 2;
  return FEET.map((foot, i) => {
    const phase = (t + (PHASES[i] ?? 0)) % 1;
    if (phase < GROUNDED) return at(foot.x + lerp(half, -half, phase / GROUNDED), 0);
    const swing = (phase - GROUNDED) / (1 - GROUNDED);
    return at(foot.x + lerp(-half, half, smooth(0, 1, swing)), -Math.sin(swing * Math.PI) * lift);
  });
}

const between = (t: number, keys: readonly (readonly [at: number, value: number])[]): number => {
  for (const [i, [end, value]] of keys.entries()) {
    const before = keys[i - 1];
    if (t <= end) return before ? lerp(before[1], value, smooth(before[0], end, t)) : value;
  }
  return keys.at(-1)?.[1] ?? 0;
};

export function poseOf(pose: HousedPose, t: number, after: After = "hammer"): Pose {
  const struckOut = after === "sweep" ? LUNGED : SLAMMED;
  const wave = Math.sin(t * TURN);
  switch (pose) {
    case "asleep":
      return moved(HILL, 0, -0.5 + 0.5 * wave);
    case "peek": {
      // Erst ein Stück, dann ganz. Er schaut zurück, nach vorn, blinzelt und verschwindet wieder.
      const out = between(t, [[0.08, 0], [0.2, 0.55], [0.28, 0.55], [0.38, 1], [0.84, 1], [0.94, 0], [1, 0]]);
      const isBlink = t > 0.58 && t < 0.63;
      const look = between(t, [[0.38, 0.6], [0.44, -1], [0.54, -1], [0.62, 1], [0.8, 1]]);
      return {
        ...HILL,
        claw: { elbow: at(lerp(-18, 10, out), lerp(4, -7, out)), wrist: at(lerp(-35, 17, out), lerp(5, -11, out)), angle: 0.05, open: 0.2 * out },
        face: { out, stalk: 4 + out * 9, lean: 0.12 + look * 0.16, gaze: at(look, -0.3 * out), mood: isBlink ? "shut" : "calm", feelers: out },
      };
    }
    case "rise": {
      // Im Meer steht er ohne Hast auf. Rückwärts legt er sich wieder hin.
      const up = smooth(0, 0.95, t);
      const { feet: _, ...hidden } = blend(HILL, STAND, up);
      const out = smooth(0.1, 0.75, t);
      return { ...(up > 0.18 ? blend(HILL, STAND, up) : hidden), isLow: up < 0.6, isTucked: up < 0.5, face: { ...FACE, out, stalk: 4 + out * 6, mood: "calm" } };
    }
    case "graze": {
      // Er zupft vom Boden und schiebt es sich in den Mund, ganz ohne Eile.
      const up = 0.5 - 0.5 * Math.cos(t * TURN);
      const low = moved(STAND, 0, 6 + wave * 0.6, 0.05);
      const isNear = up > 0.8;
      return {
        ...low,
        isEating: true,
        // Der Arm greift weit nach vorn an der großen Schere vorbei und kommt in einem Bogen zurück.
        small: { elbow: at(lerp(20, 17, up), lerp(-8, 4, up)), wrist: at(lerp(33, 24, up), lerp(4, -5, up)), angle: lerp(1.25, -2.5, up), open: isNear || up < 0.12 ? 0.6 : 0.05 },
        claw: { elbow: at(6, 5), wrist: at(12, 11), angle: 0.25, open: 0.05 },
        face: { ...FACE, lean: 0.3 + 0.15 * (1 - up), gaze: at(0.7, lerp(0.9, 0.3, up)), mood: isNear && t > 0.5 ? "shut" : "calm", feelers: 0.5 },
        morsel: !isNear && t < 0.5 && t > 0.06,
      };
    }
    case "wander": {
      const bob = Math.sin(t * TURN * 2);
      return { ...moved(STAND, 0, 2 + bob, 0.012 * wave), claw: { ...STAND.claw, wrist: at(25, 8 + bob) }, feet: stepping(t, 6), face: { ...FACE, gaze: at(0.9, -0.1), feelers: 0.7, mood: t > 0.45 && t < 0.52 ? "shut" : "calm" } };
    }
    case "wake": {
      // Der Hügel zittert, dann stemmt er sich hoch. Zuletzt gehen die Augen auf.
      const shake = t < 0.3 ? (Math.round(t * FRAMES.wake) % 2 === 0 ? 1 : -1) : 0;
      const up = between(t, [[0.22, 0], [0.5, 0.75], [0.6, 0.62], [0.86, 1]]);
      const rising = moved(blend(HILL, STAND, up), shake, 0, t > 0.3 && t < 0.7 ? 0.04 * Math.sin(t * 20) : 0);
      const out = smooth(0.42, 0.7, t);
      const { feet: _, ...hidden } = rising;
      return { ...(up > 0.18 ? rising : hidden), isLow: up < 0.55, isTucked: up < 0.62 && t < 0.55, face: { ...FACE, out, stalk: 4 + out * 8, mood: t < 0.72 ? "shut" : t < 0.86 ? "tired" : "cross", gaze: at(0.9, 0.3) }, crumbs: Math.min(1, t * 6) * smooth(1, 0.7, t) };
    }
    case "stand": {
      const breath = 0.5 - 0.5 * Math.cos(t * TURN);
      return { ...moved(STAND, 0, breath * 1.6), claw: { ...STAND.claw, wrist: at(25, 9 + breath), open: 0.18 + 0.14 * breath }, face: { ...FACE, gaze: at(0.8, 0.4), mood: t > 0.9 ? "shut" : "cross" } };
    }
    case "walk": {
      const bob = Math.sin(t * TURN * 2) * 1.4;
      return { ...moved(STAND, 0, bob, 0.02 * wave), claw: { ...STAND.claw, wrist: at(26, 5 + bob), angle: 0.2, open: 0.35 }, feet: stepping(t, 6), face: { ...FACE, lean: 0.4, gaze: at(0.9, 0.4), mood: "cross" } };
    }
    case "hammer-announce": {
      // Kurz einknicken, dann in einem Zug nach oben. Dort steht die Schere und zittert, bis sie fällt.
      if (t < 0.08) return { ...blend(STAND, SPENT, 0.5), face: { ...FACE, mood: "wild" }, danger: 0.5 };
      const up = blend(STAND, RAISED, smooth(0.04, 0.3, t));
      const shiver = t > 0.34 ? (Math.round(t * FRAMES["hammer-announce"]) % 2 === 0 ? 1 : -1) : 0;
      const cocked = smooth(0.7, 1, t);
      const claw = { ...up.claw, wrist: at(up.claw.wrist.x - cocked * 5 + shiver * 0.7, up.claw.wrist.y - cocked * 2), angle: up.claw.angle - cocked * 0.22 };
      return { ...moved(up, -cocked * 3, 0, -cocked * 0.03), claw, danger: Math.max(0.6, up.danger), glint: smooth(0.6, 0.92, t) };
    }
    case "hammer": {
      const trail = { center: at(14, -34), radius: 78 };
      if (t < 0.17) return { ...blend(RAISED, SLAMMED, 0.45), danger: 1, trail: { ...trail, from: -1.5, to: -0.6 } };
      const impact = (t - 0.16) / 0.84;
      return t < 0.6 ? { ...SLAMMED, impact, trail: { ...trail, from: -1.2, to: 0.28 } } : { ...moved(SLAMMED, 0, 1.5), impact, danger: 0.5 };
    }
    case "sweep-announce": {
      if (t < 0.09) return { ...blend(STAND, LUNGED, 0.2), face: { ...FACE, mood: "wild" }, danger: 0.5 };
      const back = blend(STAND, COILED, smooth(0.05, 0.32, t));
      const shiver = t > 0.36 ? (Math.round(t * FRAMES["sweep-announce"]) % 2 === 0 ? 1 : -1) : 0;
      const cocked = smooth(0.7, 1, t);
      return { ...moved(back, -cocked * 4 + shiver * 0.6, cocked), danger: Math.max(0.6, back.danger), glint: smooth(0.6, 0.92, t) };
    }
    case "sweep": {
      if (t < 0.17) return { ...blend(COILED, LUNGED, 0.55), danger: 1, streaks: 34 };
      return t < 0.6 ? { ...LUNGED, streaks: 74 } : { ...moved(LUNGED, 0, 1), danger: 0.5 };
    }
    case "recover": {
      // Der Angriff ist vorbei, er holt die Schere zurück.
      const back = blend(struckOut, STAND, smooth(0, 1, t + 1 / FRAMES.recover));
      return { ...back, face: { ...back.face, mood: "cross" }, danger: 0 };
    }
    case "open": {
      // Drei tiefe Atemzüge lang ist er wehrlos. Der ganze Rumpf hebt und senkt sich damit, und vor dem Mund steht jedes Mal eine Wolke.
      const breath = t * 3.2;
      const pant = Math.sin(breath * TURN);
      const down = smooth(0, after === "sweep" ? 0.24 : 0.12, t + 0.03);
      const spent = moved(blend(struckOut, SPENT, down), 0, pant * 2.4 * down, pant * 0.016 * down);
      const out = (breath % 1) * 1.6 - 0.2;
      const slumped = { ...spent, claw: { ...spent.claw, open: spent.claw.open + 0.1 * pant * down }, danger: 0, ...(down === 1 && out > 0 && out < 1 && t < 0.86 && { puff: out }) };
      return t > 0.86 ? blend(slumped, STAND, smooth(0.86, 1.04, t)) : slumped;
    }
    case "kneel": {
      // Er schwankt, die Vorderbeine rutschen weg, der Aufschlag federt nach. Dann liegt er.
      const sway = t < 0.3 ? Math.sin(t * 26) * 3 : 0;
      const fall = between(t, [[0.24, 0], [0.46, 1.08], [0.56, 0.9], [0.66, 1], [1, 1]]);
      return { ...moved(blend(STAND, KNELT, fall), sway, 0), face: { ...blend(STAND, KNELT, fall).face, mood: t < 0.3 ? "tired" : "shut" }, crumbs: smooth(0.4, 0.46, t) * smooth(1, 0.6, t) };
    }
    case "rest": {
      // Er liegt da und atmet schwer, bis er weitermacht.
      const breath = 0.5 - 0.5 * Math.cos(t * TURN * 2);
      return { ...moved(KNELT, 0, -breath * 1.6, -0.006 * breath), claw: { ...KNELT.claw, wrist: at(37, -8 + breath * 1.6), open: 0.3 + 0.08 * breath } };
    }
  }
}
