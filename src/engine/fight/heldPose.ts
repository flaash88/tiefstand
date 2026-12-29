import type { AttackAction, FighterAction, GadgetDef, Vec2, WeaponDef } from "../../contracts";
import { clamp } from "../../core/geometry";

/** So liegt etwas in der Hand, gesehen mit Blick nach rechts. */
export interface HeldPose {
  /** 0 zeigt nach vorn, positiv nach unten, in Bogenmaß. */
  readonly angle: number;
  /** So weit ist es entlang seiner Richtung vorgeschoben, in Bildpunkten der Welt. */
  readonly push: number;
}

const DEGREE = Math.PI / 180;
const mix = (from: number, to: number, t: number) => from + (to - from) * clamp(t, 0, 1);
/** Schnell los, sanft an. */
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
/** Kommt langsam in Gang und läuft sanft aus. */
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Winkel der Zielrichtung mit Blick nach rechts. */
const angleOf = ({ x, y }: Vec2) => Math.atan2(y, Math.abs(x));

const REST = { spear: -62 * DEGREE, hammer: -142 * DEGREE, shot: -24 * DEGREE, bucket: 62 * DEGREE } as const;

type Style = keyof typeof REST;
function styleOf(def: WeaponDef | GadgetDef): Style {
  if (def.kind === "gadget") return "bucket";
  if (def.light.kind === "shot") return "shot";
  return def.heavy.kind === "strike" && def.heavy.knocksDown ? "hammer" : "spear";
}

/** `null`: Es ist gerade nicht in der Hand. */
export function heldPose(def: WeaponDef | GadgetDef, action: FighterAction | null): HeldPose | null {
  const style = styleOf(def);
  const rest = { angle: REST[style], push: 0 };
  if (!action) return rest;
  if (action.kind === "attack" && def.kind === "weapon") {
    if (style === "shot") return aimShot(def, action, rest);
    return style === "hammer" ? swingHammer(def, action, rest) : thrustSpear(def, action, rest);
  }
  if (action.kind === "pour" && def.kind === "gadget") {
    const aim = angleOf(action.aim);
    const { windupSeconds, recoverSeconds } = def.use;
    if (action.phase === "windup") {
      const t = smooth(action.elapsedSeconds / windupSeconds);
      return { angle: mix(rest.angle, 125 * DEGREE, t), push: -5 * t };
    }
    const t = action.elapsedSeconds / recoverSeconds;
    return { angle: mix(aim - 20 * DEGREE, rest.angle, smooth(t)), push: 6 * (1 - smooth(t)) };
  }
  if (action.kind === "fill") return { angle: 95 * DEGREE, push: 6 + 2 * Math.sin(action.elapsedSeconds * 18) };
  return rest;
}

function thrustSpear(def: WeaponDef, { phase, elapsedSeconds, heavy, aim }: AttackAction, rest: HeldPose): HeldPose {
  const target = angleOf(aim);
  const attack = def[heavy ? "heavy" : "light"];
  if (phase === "windup") {
    const t = easeOut(elapsedSeconds / def.light.windupSeconds);
    // Wer weiter hält, zieht noch ein Stück nach und zittert vor Spannung.
    const more = clamp((elapsedSeconds - def.light.windupSeconds) / (def.heavy.windupSeconds - def.light.windupSeconds), 0, 1);
    return { angle: mix(rest.angle, target, t), push: -5 * t - 4 * more + (more > 0.5 ? 0.6 * Math.sin(elapsedSeconds * 80) : 0) };
  }
  if (attack.kind !== "strike") return rest;
  // So weit, dass die Hand am Schaft bleibt und die Spitze zeigt, wie weit er trifft.
  const FAR = heavy ? 18 : 16;
  if (phase === "strike") return { angle: target, push: mix(-5, FAR, easeOut((elapsedSeconds + 1 / 60) / (attack.activeSeconds * 0.6))) };
  const t = elapsedSeconds / attack.recoverSeconds;
  // Schwer: erst ein Ruck zurück, der heranholt, dann zur Ruhe.
  const back = heavy ? mix(FAR, -8, easeOut(t * 2.2)) : mix(FAR, 0, smooth(t * 1.3));
  const settled = smooth((t - 0.45) / 0.55);
  return { angle: mix(target, rest.angle, settled), push: back * (1 - settled) };
}

function swingHammer(def: WeaponDef, { phase, elapsedSeconds, heavy, aim }: AttackAction, rest: HeldPose): HeldPose {
  const target = angleOf(aim);
  const top = target / 2 - 158 * DEGREE;
  const attack = def[heavy ? "heavy" : "light"];
  if (phase === "windup") {
    const t = smooth(elapsedSeconds / def.light.windupSeconds);
    const more = clamp((elapsedSeconds - def.light.windupSeconds) / (def.heavy.windupSeconds - def.light.windupSeconds), 0, 1);
    return { angle: mix(rest.angle, top, t) - 18 * DEGREE * more + (more > 0.4 ? 0.04 * Math.sin(elapsedSeconds * 75) : 0), push: 2 * t };
  }
  if (attack.kind !== "strike") return rest;
  // Leicht endet er knapp unter dem Ziel, schwer auf dem Boden.
  const bottom = heavy ? 58 * DEGREE : target + 28 * DEGREE;
  if (phase === "strike") {
    const t = clamp((elapsedSeconds + 1 / 60) / attack.activeSeconds, 0, 1);
    return { angle: mix(top, bottom, t ** 0.8), push: 4 };
  }
  // Er bleibt einen Moment unten, bevor man ihn wieder hochhebt.
  const t = smooth((elapsedSeconds / attack.recoverSeconds - 0.3) / 0.7);
  return { angle: mix(bottom, rest.angle, t), push: 4 * (1 - t) };
}

function aimShot(def: WeaponDef, { phase, elapsedSeconds, aim }: AttackAction, rest: HeldPose): HeldPose | null {
  if (phase !== "windup") return null;
  const t = easeOut(elapsedSeconds / def.light.windupSeconds);
  const more = clamp((elapsedSeconds - def.light.windupSeconds) / (def.heavy.windupSeconds - def.light.windupSeconds), 0, 1);
  return { angle: mix(rest.angle, angleOf(aim), t), push: -3 * t - 3 * more };
}

/** So weit lehnt sich die Figur mit, in Bildpunkten nach vorn. */
export function bodyShift(def: WeaponDef | GadgetDef | null, action: FighterAction | null): number {
  if (!def || action?.kind !== "attack" || def.kind !== "weapon") return 0;
  const isHeavyWeapon = styleOf(def) === "hammer";
  const strong = isHeavyWeapon ? 1.4 : 1;
  const attack = def[action.heavy ? "heavy" : "light"];
  if (action.phase === "windup") return -1.5 * strong * easeOut(action.elapsedSeconds / def.light.windupSeconds);
  if (attack.kind === "shot") return -2 * (1 - smooth(action.elapsedSeconds / 0.15));
  if (action.phase === "strike") return 3 * strong;
  return 3 * strong * (1 - smooth(action.elapsedSeconds / attack.recoverSeconds));
}
