import type { StrandedLook, Vec2 } from "../../contracts";
import { at, blendPoint, DANGER, GLOSS, HURT, lerp, point, SALT } from "../combat/beast";
import { Body, type Spot } from "../combat/body";
import { INK } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";

/** Beine, Scheren und Gesicht des Kalkrückens. */

/** Pflaume und Rosa: Kein anderes Tier im Riff hat diese Farben. */
const DRY: Ramp = [0x1c0f1c, 0x43213a, 0x743f57, 0xa66a76, 0xd6a59c];
const WET: Ramp = [0x180b20, 0x3e1a45, 0x723069, 0xb0508a, 0xec92ac];
/** Gelenke, Bauch und die Flecken auf der Schere. */
const PALE: Ramp = [0x4d2c3a, 0x8a5a62, 0xc29287, 0xe6c3a8, 0xf8e6cc];

export interface Skin {
  readonly crust: StrandedLook["crust"];
  readonly isWet: boolean;
  readonly isHurt: boolean;
}

/** `cross`: Das Lid hängt schräg nach vorn. So schaut er an Land. `afraid`: Die Lider fallen nach außen. */
export type Mood = "calm" | "shut" | "tired" | "cross" | "wild" | "afraid";

export interface Claw {
  /** Ellbogen und Handgelenk, von der Schulter aus. */
  readonly elbow: Vec2;
  readonly wrist: Vec2;
  /** Wohin sie zeigt. 0: nach vorn, negativ: nach oben. */
  readonly angle: number;
  /** 0: zu, 1: weit offen. */
  readonly open: number;
}

export const blendClaw = (a: Claw, b: Claw, t: number): Claw => ({ elbow: blendPoint(a.elbow, b.elbow, t), wrist: blendPoint(a.wrist, b.wrist, t), angle: lerp(a.angle, b.angle, t), open: lerp(a.open, b.open, t) });

const zigzag = (value: number, period: number, size: number) => Math.abs(((((value / period) % 1) + 1) % 1) - 0.5) * 2 * size;

export function colorOf(skin: Skin, { x, y, level, along, across }: Spot, seed: number, isPale = false): number {
  const ramp = isPale ? PALE : skin.isWet ? WET : DRY;
  let color = pick(ramp, level * 0.94, x, y, 0.35);
  // Helle Tupfen, wie Sommersprossen.
  if (!isPale && level > 0.3 && hash(Math.round(along / 2.6), Math.round(across / 2.6), seed) > 0.84) color = pick(PALE, level * 0.72, x, y, 0.2);
  if (skin.crust !== "none") {
    const cover = skin.crust === "fading" ? 0.36 : 0.56;
    const salt = clamp((cover - noise(along / 6.5 + 20, across / 5 + 20, seed + 1)) * 5 + 0.5);
    if (salt > 0.5) {
      const glitter = hash(Math.round(along), Math.round(across), seed + 2);
      color = pick(SALT, level * 0.84 + 0.14 + (glitter > 0.94 ? 0.16 : 0), x, y, 0.2);
      if (skin.crust === "cracked" && (Math.abs(((along + zigzag(across, 7, 4) + 200) % 13) - 6) < 0.8 || Math.abs(across - 1 - zigzag(along, 9, 3)) < 0.6)) color = ramp[0] ?? 0;
    }
  }
  if (skin.isWet && ((level > 0.965 && hash(Math.round(along / 4), 0, seed + 4) > 0.35) || (level > 0.82 && hash(Math.round(along), Math.round(across), seed + 3) > 0.93))) color = GLOSS;
  return skin.isHurt ? mix(color, HURT, 0.5) : color;
}

export interface LegShape {
  readonly thigh: number;
  readonly shin: number;
  readonly thick: number;
}

/** Zwei Glieder zwischen Hüfte und Fuß. Das Knie steht immer oben, darum sieht man schon am Umriss, wie hoch er steht. */
export function paintLeg(canvas: Canvas, skin: Skin, hip: Vec2, foot: Vec2, side: 1 | -1, { thigh, shin, thick }: LegShape, shade: number, seed: number): void {
  const [dx, dy] = [foot.x - hip.x, foot.y - hip.y];
  const distance = Math.min(thigh + shin - 0.5, Math.max(Math.abs(thigh - shin) + 0.5, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const inner = Math.acos(clamp((thigh * thigh + distance * distance - shin * shin) / (2 * thigh * distance), -1, 1));
  const knee = point(hip, base - side * inner, thigh);
  const ankle = blendPoint(knee, foot, 0.62);
  const paint = (part: Body, isPale = false) => part.paint(canvas, (spot) => mix(colorOf(skin, spot, seed, isPale), INK, shade), 0.5);
  paint(new Body().bone(hip, knee, thick, thick * 0.92));
  paint(new Body().bone(knee, ankle, thick * 0.82, thick * 0.6, 30));
  paint(new Body().bone(ankle, foot, thick * 0.5, 0.6, 50), true);
  paint(new Body().dome(knee, thick * 0.92, thick * 0.8, base), true);
}

export interface ClawShape {
  readonly size: number;
  readonly arm: number;
}

/** `glow`: Hier leuchten die Schneiden, solange von dieser Schere Gefahr ausgeht. */
export function paintClaw(canvas: Canvas, skin: Skin, shoulder: Vec2, { elbow, wrist, angle, open }: Claw, { size, arm }: ClawShape, seed: number, danger = 0, glow?: Canvas): void {
  const joint = at(shoulder.x + elbow.x, shoulder.y + elbow.y);
  const hand = at(shoulder.x + wrist.x, shoulder.y + wrist.y);
  const paint = (part: Body, isPale = false) => part.paint(canvas, (spot) => colorOf(skin, spot, seed, isPale), 0.55);
  paint(new Body().bone(shoulder, joint, arm * 0.8, arm));
  paint(new Body().bone(joint, hand, arm * 0.95, arm * 0.7, 20));
  paint(new Body().dome(joint, arm * 0.85, arm * 0.8, 0), true);

  // Unten der bewegliche Finger, oben die Hand mit dem festen. Beide sind innen gezahnt.
  const palm = point(hand, angle, 3.6 * size);
  const finger = (root: Vec2, start: number, bend: number, thick: number, reach: number) => {
    const middle = point(root, start, 3.8 * size);
    return { root, middle, tip: point(middle, start + bend, reach * size), thick: thick * size };
  };
  const moving = finger(point(palm, angle + 1.05, 2.3 * size), angle + 0.16 + open * 0.75, -0.4 - open * 0.7, 1.5, 4.4);
  const fixed = finger(point(palm, angle - 0.75, 2 * size), angle - 0.1 - open * 0.5, 0.42 + open * 0.55, 2.3, 5.2);
  const teeth = ({ root, middle, tip, thick }: typeof moving, side: 1 | -1) => {
    for (const [from, to, depth, count] of [[root, middle, thick * 0.86, 2], [middle, tip, thick * 0.6, 3]] as const) {
      const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const normal = at((-(to.y - from.y) / length) * side, ((to.x - from.x) / length) * side);
      for (let i = 0; i < count; i++) {
        const root0 = blendPoint(from, to, (i + 0.6) / count);
        const reach = depth + 1.4 * (1 - i / (count + 1));
        paint(new Body().bone(at(root0.x + normal.x * depth * 0.6, root0.y + normal.y * depth * 0.6), at(root0.x + normal.x * reach, root0.y + normal.y * reach), 1.7, 0.8), true);
      }
    }
  };
  const half = (part: typeof moving) => new Body().bone(part.root, part.middle, part.thick, part.thick * 0.92, 2).bone(part.middle, part.tip, part.thick * 0.92, 1, 14);
  teeth(moving, -1);
  paint(half(moving));
  teeth(fixed, 1);
  paint(new Body().dome(palm, 5.2 * size, 4.4 * size, angle).bone(fixed.root, fixed.middle, fixed.thick, fixed.thick * 0.88, 2).bone(fixed.middle, fixed.tip, fixed.thick * 0.88, 1, 14));
  // Höcker auf dem Handrücken, sie brechen den glatten Umriss.
  for (let i = 0; i < 4; i++) {
    const root = point(palm, angle - 2.5 + i * 0.52, 4.5 * size);
    paint(new Body().dome(root, 0.62 * size, 0.62 * size, 0), true);
  }
  if (!glow || danger <= 0.45) return;
  // Die Schneiden innen, als Bogen vom Gelenk zur Spitze.
  for (const [{ root, middle, tip, thick }, side] of [[moving, -1], [fixed, 1]] as const) {
    const length = Math.hypot(tip.x - root.x, tip.y - root.y) || 1;
    const inside = at((-(tip.y - root.y) / length) * side * thick, ((tip.x - root.x) / length) * side * thick);
    let last: Vec2 | null = null;
    for (let step = 3; step <= 10; step++) {
      const s = step / 10;
      const curve = blendPoint(blendPoint(root, middle, s), blendPoint(middle, tip, s), s);
      const next = at(curve.x + inside.x * (1 - s) * 1.5, curve.y + inside.y * (1 - s) * 1.5);
      if (last) glow.line(last.x, last.y, next.x, next.y, DANGER, 2);
      last = next;
    }
  }
}

/** Spitze der Schere, für Lichtpunkt und Bogen. */
export const clawTip = (shoulder: Vec2, { wrist, angle }: Claw, size: number) => point(at(shoulder.x + wrist.x, shoulder.y + wrist.y), angle, 13 * size);

export interface Face {
  /** Wie weit er herausschaut, 0 bis 1. Bei 0 ist er ganz drinnen. */
  readonly out: number;
  /** Stiele: Länge und Neigung nach vorn. */
  readonly stalk: number;
  readonly lean: number;
  /** Wohin er schaut, je -1 bis 1. */
  readonly gaze: Vec2;
  readonly mood: Mood;
  /** Fühler heben sich, wenn ihn etwas neugierig macht. */
  readonly feelers: number;
}

const EYE = 4;
function paintEye(canvas: Canvas, { x, y }: Vec2, gaze: Vec2, mood: Mood, glow?: Canvas): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const lid = mood === "shut" ? 1 : mood === "tired" ? 0.56 : 0;
  const isWild = mood === "wild";
  const pupil = at(cx + gaze.x * 1.5, cy + gaze.y * 1.5);
  for (let dy = -EYE; dy <= EYE; dy++) {
    for (let dx = -EYE; dx <= EYE; dx++) {
      const distance = Math.hypot(dx, dy);
      if (distance > EYE + 0.2) continue;
      const covered = (dy + EYE) / (2 * EYE) < lid || (mood === "cross" && dy < -1.4 + dx * 0.55) || (mood === "afraid" && dy < -2.6 - dx * 0.5);
      const isPupil = Math.hypot(cx + dx - pupil.x, cy + dy - pupil.y) < (isWild ? 1.3 : mood === "afraid" ? 2 : 2.6);
      const shade = distance > EYE - 0.8 && dx + dy > 0;
      canvas.set(cx + dx, cy + dy, covered ? (DRY[dy < -1 ? 3 : 2] ?? 0) : isPupil ? INK : shade ? (PALE[2] ?? 0) : (PALE[4] ?? 0));
    }
  }
  if (mood === "shut") for (let dx = -2; dx <= 2; dx++) canvas.set(cx + dx, cy + (Math.abs(dx) < 2 ? 2 : 1), INK);
  // Der Lichtpunkt macht aus einem dunklen Kreis einen Blick.
  else if (!isWild) canvas.rect(pupil.x - 1.4, pupil.y - (mood === "calm" ? 1.4 : 0), 2, mood === "calm" ? 2 : 1, 0xf8f0dc);
  if (isWild) glow?.rect(cx - 1, cy - EYE, 3, 1, DANGER);
}

/** Dreht einen Arm mit, wenn sich das ganze Tier dreht. */
export function turnClaw({ elbow, wrist, angle, open }: Claw, by: number): Claw {
  const [cos, sin] = [Math.cos(by), Math.sin(by)];
  const turn = ({ x, y }: Vec2) => at(x * cos - y * sin, x * sin + y * cos);
  return { elbow: turn(elbow), wrist: turn(wrist), angle: angle + by, open };
}

export function paintFace(canvas: Canvas, skin: Skin, neck: Vec2, { out, stalk, lean, gaze, mood, feelers }: Face, t: number, glow?: Canvas): void {
  if (out <= 0.02) return;
  const head = at(neck.x + (out - 1) * 22, neck.y);
  // Das Gesicht bleibt frei von Salz, man soll ihm in die Augen sehen können.
  const bare: Skin = { ...skin, crust: "none" };
  const paint = (part: Body, isPale = false) => part.paint(canvas, (spot) => colorOf(bare, spot, 975, isPale), 0.5);
  // Fühler, zwei lange Bögen.
  for (const [i, reach] of [1, 0.82].entries()) {
    const wave = Math.sin(t * 2 * Math.PI + i * 1.4) * 1.6;
    let last = at(head.x + 8, head.y - 2);
    for (let step = 1; step <= 12; step++) {
      const share = step / 12;
      const next = at(head.x + 8 + share * 27 * reach, head.y - 2 - Math.sin(share * 2.2) * (6 + feelers * 14) * reach + share * share * (8 - feelers * 10) + wave * share);
      canvas.line(last.x, last.y, next.x, next.y, (skin.isWet ? WET : DRY)[step % 4 === 0 ? 4 : 3] ?? 0);
      last = next;
    }
  }
  const eyes = [[-1, 0.86], [6, 1]] as const;
  const tops = eyes.map(([offset, tall]) => at(head.x + offset + Math.sin(lean) * stalk * tall, head.y - 6 - Math.cos(lean) * stalk * tall));
  for (const [i, [offset]] of eyes.entries()) {
    const top = tops[i];
    if (!top) continue;
    paint(new Body().bone(at(head.x + offset, head.y - 4), top, 2.6, 2));
    paintEye(canvas, top, gaze, mood, glow);
  }
  paint(new Body().dome(head, 11, 8.5, 0.18));
  // Mundwerkzeuge: Sie sind immer in Bewegung, so lebt er auch im Stehen.
  for (let i = 0; i < 3; i++) {
    const chew = Math.sin(t * 4 * Math.PI + i * 2.1) * 1.1;
    const root = at(head.x + 4 + i * 2.6, head.y + 4 - i * 0.8);
    paint(new Body().bone(root, at(root.x + 2.4 + chew, root.y + 5.5), 1.7, 0.9), true);
  }
}
