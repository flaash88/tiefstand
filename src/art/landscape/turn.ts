import type { PlayerLook, SwimHeading, SwimTurn, Vec2 } from "../../contracts";
import { Silhouette } from "../stilprobe/life";
import { INK } from "../stilprobe/palette";
import { Canvas, mix, smooth } from "../stilprobe/pixels";
import { dressArm, dressHips, dressLeg, type Limb, outfitOf, paintCap, trimChest, trimLeg } from "./clothes";
import { hasSeaBag, packSack, paintBeltLantern, type Sack, trimSack } from "./carry";
import { headShift, paintMask } from "./gaze";
import { paintScarf, RIM, scarfOf, SWIM_SIZE, TILT, WET_RIM } from "./figure";

/** Zusammen 0,15 Sekunden. */
const FRAMES = 5;
const FRAMES_PER_SECOND = FRAMES / 0.15;
/** Aufrecht zeigt der Kopf nach oben. */
const UPRIGHT = -Math.PI / 2;

/** Längs des Körpers zum Kopf hin und quer dazu, Bauch positiv. Gemessen von der Mitte der Trefferfläche. */
type Joint = readonly [along: number, across: number];
/** Knie, Knöchel und Zehen. */
type Leg = readonly [Joint, Joint, Joint];

interface Posture {
  readonly chest: Joint;
  readonly waist: Joint;
  readonly pack: readonly [Joint, Joint];
  readonly hip: Joint;
  readonly legs: readonly [Leg, Leg];
  readonly head: Joint;
  readonly mask: Joint;
  readonly arm: readonly [shoulder: Joint, elbow: Joint, hand: Joint];
  readonly clutching: readonly [shoulder: Joint, elbow: Joint, hand: Joint];
  readonly neck: Joint;
  readonly collar: readonly [Joint, Joint];
}

/** Wie `drawSwimmer`, die Beine mitten im Schlag. */
const LYING: Posture = {
  chest: [6, 0],
  waist: [-5, 0.5],
  pack: [[4, -3.4], [-3, -3]],
  hip: [-4, 0.5],
  legs: [[[-11, -1], [-17, -2], [-22, -3]], [[-11, 1.2], [-17, 2.2], [-22, 3]]],
  head: [12.2, -0.8],
  mask: [14.5, -0.5],
  arm: [[6, 1], [12, 4], [18, 3]],
  clutching: [[4, 1.5], [7.5, 7], [9.5, 1.5]],
  neck: [8, -2.5],
  collar: [[8.5, -3.5], [8.5, 3]],
};

/** Zwischen Stehen und Wassertreten, damit danach beides passt. */
const STANDING: Posture = {
  chest: [2, -0.5],
  waist: [-4, 0],
  pack: [[3, -3.6], [-1, -3.4]],
  hip: [-4, 0],
  legs: [[[-8, -2], [-12.6, -2.6], [-12.6, -1]], [[-8, 2], [-12.6, 1.6], [-12.6, 3.2]]],
  head: [10.4, -0.4],
  mask: [12, 1.5],
  arm: [[3, 0], [0, 3], [-1.5, 6]],
  clutching: [[3, 0], [1.5, 5], [5.5, 2.5]],
  neck: [7, -2.5],
  collar: [[6.4, -3], [6.4, 3]],
};

/** Wohin der Schal am Ende weht: zwischen Hängen und Treiben. */
const SCARF_LYING: Joint = [-23, -5.5];
const SCARF_STANDING: Vec2 = { x: -10, y: 2 };

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const between = (from: Joint, to: Joint, t: number): Joint => [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];

const spin = (angle: number, [along, across]: Joint): Vec2 => ({
  x: along * Math.cos(angle) - across * Math.sin(angle),
  y: along * Math.sin(angle) + across * Math.cos(angle),
});

/** `t` läuft von 0 (liegend) bis 1 (aufrecht). */
function turnAt(heading: SwimHeading, look: PlayerLook, t: number) {
  const canvas = new Canvas(SWIM_SIZE, SWIM_SIZE, -SWIM_SIZE / 2, -SWIM_SIZE / 2);
  const tilt = TILT[heading];
  const angle = lerp(tilt, UPRIGHT, t);
  const turned = (joint: Joint) => spin(angle, joint);
  const part = (from: Joint, to: Joint) => turned(between(from, to, t));

  // Auf dem Meeresboden steht sie gleich mit warmer Kante da.
  const rim = mix(WET_RIM, RIM, 0.4 * smooth(0.5, 1, t));
  const figure = new Silhouette();
  const outfit = outfitOf(look, true);
  const limbs: Limb[] = [];
  // Unterwegs zieht die Figur die Knie an, sonst schlügen die Flossen in den Boden. Die Füße kommen etwas später nach.
  const tuck = Math.sin(t * Math.PI);
  const late = lerp(tilt, UPRIGHT, t - 0.12 * tuck);
  const hip = part(LYING.hip, STANDING.hip);
  for (const [i, lying] of LYING.legs.entries()) {
    const standing = STANDING.legs[i] ?? lying;
    const bent = (joint: 0 | 1 | 2, along: number, across: number): Joint => {
      const [x, y] = between(lying[joint], standing[joint], t);
      return [x + along * tuck, y + across * tuck];
    };
    const [knee, ankle, toes] = [turned(bent(0, 1.5, 3)), spin(late, bent(1, 4, 0)), spin(late, bent(2, 4, -1.5))];
    figure.limb(hip, knee, lerp(2.4, 2, t), 1.7);
    figure.limb(knee, ankle, 1.6, 1.1);
    if (!outfit.feet) figure.limb(ankle, toes, lerp(1.3, 1, t), 0.85);
    limbs.push({ hip, knee, foot: ankle, toes: { x: (toes.x - ankle.x) * 0.5, y: (toes.y - ankle.y) * 0.5 } });
  }
  limbs.forEach((limb, i) => dressLeg(figure, limb, outfit, i === 0));
  figure.limb(part(LYING.chest, STANDING.chest), part(LYING.waist, STANDING.waist), 3.6, 2.9);
  dressHips(figure, hip, turned([-1, 0]), outfit);
  if (outfit.chest) figure.limb(part(LYING.chest, STANDING.chest), turned([1, 0]), 3.6, 3.5, outfit.chest);
  const sack: Sack | null = hasSeaBag(look) ? { neck: part([4.5, -4.5], [3.5, -5.5]), foot: part([-4.5, -4.5], [-4, -6]) } : null;
  if (sack) packSack(figure, sack, look, true);
  else figure.limb(part(LYING.pack[0], STANDING.pack[0]), part(LYING.pack[1], STANDING.pack[1]), 1.9, 1.7);
  const straight = part(LYING.head, STANDING.head);
  const shift = headShift(look.gaze, turned([1, 0]), turned([0, -1]));
  const head = { x: straight.x + shift.x, y: straight.y + shift.y };
  figure.limb(head, head, 3.8, 3.8);
  figure.drawRimmed(canvas, INK, rim);
  limbs.forEach((limb, i) => trimLeg(canvas, limb, outfit, i === 0));
  trimChest(canvas, part([7, 1.5], [3.5, 1.5]), part([-3, 1.5], [-2, 1.5]), outfit);
  if (sack) trimSack(canvas, sack, look, true);
  paintBeltLantern(canvas, part([-3.5, 2], [-4, 0.5]), look);

  /** `sweep`: So weit holt die Hand unterwegs nach vorn aus, wie bei einem Schwimmzug. */
  const paintArm = (from: Posture["arm"], to: Posture["arm"], sweep: number) => {
    const arm = new Silhouette();
    const out = (joint: 1 | 2, amount: number) => {
      const [along, across] = between(from[joint], to[joint], t);
      return turned([along, across + amount * tuck]);
    };
    const [shoulder, elbow, hand] = [part(from[0], to[0]), out(1, sweep * 0.4), out(2, sweep)];
    arm.limb(shoulder, elbow, 1.5, 1.2);
    arm.limb(elbow, hand, 1.15, 0.9);
    dressArm(arm, shoulder, elbow, hand, outfit);
    arm.drawRimmed(canvas, INK, mix(INK, rim, 0.82));
  };
  if (!look.breathless) paintArm(LYING.arm, STANDING.arm, 7 * (1 - t));

  const colors = scarfOf(look);
  const neck = part(LYING.neck, STANDING.neck);
  // Er dreht sich mit, statt durch sich selbst hindurch zu schrumpfen.
  const start = Math.atan2(SCARF_LYING[1], SCARF_LYING[0]) + tilt;
  const end = Math.atan2(SCARF_STANDING.y, SCARF_STANDING.x);
  const direction = start + Math.atan2(Math.sin(end - start), Math.cos(end - start)) * t;
  const distance = lerp(Math.hypot(...SCARF_LYING), Math.hypot(SCARF_STANDING.x, SCARF_STANDING.y), t);
  const reach = { x: Math.cos(direction) * distance, y: Math.sin(direction) * distance };
  // Am Nacken folgt er schon dem Rücken, das Ende treibt noch.
  const back = spin(angle, [-1, -0.2]);
  const length = Math.round(lerp(24, 13, t));
  paintScarf(canvas, colors, { x: Math.round(neck.x), y: Math.round(neck.y) - 1 }, reach, length, t / 2, lerp(2.6, 2.2, t), { x: back.x * 2.5 * tuck, y: back.y * 2.5 * tuck });
  const [upper, tip] = [part(LYING.collar[0], STANDING.collar[0]), between(LYING.collar[1], STANDING.collar[1], t)];
  // Unter der greifenden Hand schaute sonst ein loser Rest hervor.
  const lower = turned(look.breathless ? [tip[0], 1] : tip);
  canvas.line(Math.round(upper.x), Math.round(upper.y), Math.round(lower.x), Math.round(lower.y), colors.main, 2);
  // Die Hände liegen über dem Schal, sonst sähe man den Griff nicht.
  if (look.breathless) paintArm(LYING.clutching, STANDING.clutching, 0);

  // Liegend schaut sie längs des Körpers, aufrecht quer dazu. Der Scheitel dreht sich mit.
  const quarter = (t * Math.PI) / 2;
  const [face, crown] = [turned([Math.cos(quarter), Math.sin(quarter)]), turned([Math.sin(quarter), -Math.cos(quarter)])];
  const frame = mix(0x16303a, 0x2f4c55, t);
  if (look.gaze) {
    paintMask(canvas, look.gaze, head, frame, rim);
    paintCap(canvas, head, face, crown, outfit, rim, look.gaze);
    return canvas.toImage();
  }
  const mask = part(LYING.mask, STANDING.mask);
  canvas.sprite(Math.round(mask.x) - 2, Math.round(mask.y) - 2, ["iiir", "ighr", "iggr", "iiir"], { g: 0x82c9b5, h: 0xe8fbe4, i: frame, r: rim });
  paintCap(canvas, head, face, crown, outfit, rim);
  return canvas.toImage();
}

/** Von der liegenden zur aufrechten Haltung, gleichmäßig verteilt. Die Enden zeigen `drawSwimmer` und `drawFigure`. */
export const drawSwimTurn = (heading: SwimHeading, look: PlayerLook): SwimTurn => ({
  frames: Array.from({ length: FRAMES }, (_, i) => turnAt(heading, look, (i + 1) / (FRAMES + 1))),
  framesPerSecond: FRAMES_PER_SECOND,
});
