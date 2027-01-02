import type { AimDirection, FigureAction, ItemId, PixelImage, PlayerLook, PlayerPose, Vec2 } from "../../contracts";
import { ARMED, at, drawStanding, paintScarf, RIM, scarfOf, type Stance } from "../landscape/figure";
import { hasSeaBag, packSack, paintBeltLantern, type Sack, trimSack } from "../landscape/carry";
import { dressArm, dressHips, dressLeg, type Limb, outfitOf, paintCap, trimChest, trimLeg } from "../landscape/clothes";
import { Silhouette } from "../stilprobe/life";
import { INK } from "../stilprobe/palette";
import { Canvas, mix, smooth } from "../stilprobe/pixels";
import { HULL_PLATE } from "../boss/trophies";
import { BOAT_HOOK, HOOK_LENGTH } from "./boatHook";
import { BUCKET, carried, HARPOON, OAR_BLADE, paintHeld, SALT_HAMMER } from "./gear";
import { drawPlacing, drawPushing, drawRaising, drawRoping } from "./gadgetMoves";
import { drawEating, drawFilling, drawHammer, drawHarpoon, drawOar, drawPlate, drawPouring } from "./moves";

/**
 * Was die Figur im Kampf tut. Der Haken wird nicht geschwungen, sondern gestoßen: Beim Ausholen wandert er nach hinten, beim
 * Schlag schießt er mit dem ganzen Körper nach vorn, und schwer zieht sie ihn mit ihrem Gewicht wieder heran.
 */

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const blendPoint = (a: Vec2, b: Vec2, t: number) => at(lerp(a.x, b.x, t), lerp(a.y, b.y, t));

interface Thrust {
  readonly bob: number;
  readonly lean: number;
  /** Vordere Hand, von der Schulter aus. Die hintere fasst ein Stück weiter hinten an dieselbe Stange. */
  readonly grip: Vec2;
  /** Winkel der Stange gegen die Zielrichtung. */
  readonly tilt: number;
  readonly behind: number;
  /** Knie und Fuß, hinten und vorn. Füße vom Boden aus. */
  readonly legs: readonly (readonly [Vec2, Vec2])[];
  readonly scarf: Vec2;
}

const READY: Thrust = { bob: 1, lean: 0, grip: at(5, 3), tilt: -0.12, behind: 20, legs: [[at(-3, 4), at(-5, 0)], [at(3, 4), at(4, 0)]], scarf: at(-9, 8) };
/** Leicht ausgeholt: Der Haken liegt schon hinten, das Gewicht auf dem hinteren Bein. */
const DRAWN: Thrust = { bob: 2, lean: -2, grip: at(-1, 3), tilt: 0, behind: 27, legs: [[at(-4, 3), at(-5, 0)], [at(4, 3), at(6, 0)]], scarf: at(-4, 10) };
/** Voll ausgeholt: über der Schulter, der vordere Fuß in der Luft. */
const COILED: Thrust = { bob: 3, lean: -5, grip: at(-3, -5), tilt: -0.34, behind: 27, legs: [[at(-4, 2), at(-5, 0)], [at(6, 1), at(7, -3)]], scarf: at(5, 9) };
const LUNGE: Thrust = { bob: 3, lean: 5, grip: at(12, 3), tilt: 0, behind: 13, legs: [[at(-6, 4), at(-12, 0)], [at(6, 2), at(9, 0)]], scarf: at(-19, -3) };
const FAR_LUNGE: Thrust = { bob: 4, lean: 7, grip: at(14, 2), tilt: 0.04, behind: 16, legs: [[at(-7, 4), at(-14, 0)], [at(7, 1), at(11, 0)]], scarf: at(-21, -5) };
/** Mit dem ganzen Gewicht zurückgelehnt, was am Haken hängt, kommt mit. */
const HAUL: Thrust = { bob: 4, lean: -6, grip: at(-1, 5), tilt: -0.08, behind: 29, legs: [[at(-3, 2), at(-4, 0)], [at(7, 2), at(10, 0)]], scarf: at(9, 6) };

const blend = (a: Thrust, b: Thrust, t: number): Thrust => ({
  bob: Math.round(lerp(a.bob, b.bob, t)),
  lean: lerp(a.lean, b.lean, t),
  grip: blendPoint(a.grip, b.grip, t),
  tilt: lerp(a.tilt, b.tilt, t),
  behind: lerp(a.behind, b.behind, t),
  legs: a.legs.map(([knee, foot], i) => [blendPoint(knee, b.legs[i]?.[0] ?? knee, t), blendPoint(foot, b.legs[i]?.[1] ?? foot, t)] as const),
  scarf: blendPoint(a.scarf, b.scarf, t),
});

/** Schräg gehalten steckte das Ende im Boden. Darum fasst sie nach oben weiter hinten an, und nach unten kommt die Stange von oben. */
const AIM: Readonly<Record<AimDirection, { readonly angle: number; readonly lift: Vec2; readonly slide: number }>> = {
  up: { angle: -0.95, lift: at(-2, -2), slide: -8 },
  level: { angle: 0.1, lift: at(0, 0), slide: 0 },
  down: { angle: 0.62, lift: at(-3, -6), slide: 8 },
};

const IN_AIR: Thrust["legs"] = [[at(-2, 4), at(-6, -2)], [at(4, 2), at(3, -3)]];

const elbow = (hand: Vec2) => at(hand.x * 0.5 - 0.5, hand.y * 0.5 + 2.4);

/** `streak`: Spur, die die Spitze in der Luft zieht. Positiv: Sie kam von hinten, negativ: Sie wird zurückgerissen. */
function drawThrust(thrust: Thrust, aim: AimDirection, look: PlayerLook, isInAir: boolean, phase: number, streak = 0): PixelImage {
  const { bob, lean, grip, tilt, behind, legs, scarf } = thrust;
  const { angle: aimed, lift, slide } = AIM[aim];
  const angle = aimed + tilt;
  const held = behind + slide;
  const front = at(grip.x + lift.x, grip.y + lift.y);
  const rear = at(front.x - Math.cos(angle) * 9, front.y - Math.sin(angle) * 9);
  const stance: Stance = {
    bob,
    lean,
    // Die Füße bleiben auf ihrer Höhe, auch wenn der Körper tief geht.
    legs: (isInAir ? IN_AIR : legs).map(([knee, foot]) => [at(knee.x, knee.y - bob * 0.4), at(foot.x, 9 - bob + foot.y)] as const),
    arms: [[elbow(front), front], [elbow(rear), rear]],
    scarf,
    phase,
    held: { item: BOAT_HOOK, angle, behind: held },
  };
  const paintStreak = (canvas: Canvas) => {
    if (streak === 0) return;
    const shoulder = at(lean, -17 + bob);
    const tip = HOOK_LENGTH - held;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (const [across, length, strength] of [[-3, 15, 0.45], [-1, 24, 0.75], [1, 27, 0.8], [3, 19, 0.55], [5, 12, 0.4]] as const) {
      for (let i = 0; i < length * Math.abs(streak); i++) {
        const along = streak > 0 ? tip - 11 - i : tip + 4 + i;
        const [x, y] = [shoulder.x + front.x + along * cos - across * sin, shoulder.y + front.y + along * sin + across * cos];
        canvas.wash(x, y, RIM, strength * (1 - i / length), 6);
      }
    }
  };
  return drawStanding(stance, look, RIM, { before: paintStreak });
}

/** Im Stehen liegt der Haken auf der Schulter. Mit diesem Bild kommt er über den Kopf nach vorn und danach wieder zurück. */
const drawSwingOver = (look: PlayerLook, angle: number, phase: number) =>
  drawStanding({ bob: 1, legs: [[at(-3, 4), at(-4, 8)], [at(3, 4), at(3, 8)]], arms: [[at(4, 1), at(6, -2)]], scarf: at(-8, 9), phase, held: { item: BOAT_HOOK, angle, behind: 13 } }, look, RIM);

type Attack = Extract<FigureAction, { readonly kind: "attack" }>;
const frames = (count: number, paint: (t: number, index: number) => PixelImage) => Array.from({ length: count }, (_, i) => paint(i / count, i));

function drawAttack({ phase, heavy, aim }: Attack, look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const isInAir = pose !== "idle" && pose !== "run";
  /** Im Lauf und in der Luft zeigt er schon nach vorn. */
  const isShouldered = pose === "idle";
  const draw = (thrust: Thrust, wave: number, streak?: number) => drawThrust(thrust, aim, look, isInAir, wave, streak);
  switch (phase) {
    case "windup":
      // Die Bilder laufen über das ganze schwere Ausholen. Ein leichter Schlag bricht nach einem knappen Drittel ab, bis dahin liegt der Haken schon hinten.
      return frames(8, (t, i) => i === 0 && isShouldered ? drawSwingOver(look, -1.35, t) : draw(t < 0.25 ? blend(READY, DRAWN, smooth(-0.1, 0.25, t)) : blend(DRAWN, COILED, smooth(0.25, 0.75, t)), t));
    case "strike": {
      // Schon das erste Bild ist der Treffer, denn genau dieses steht beim Anhalten still. Den Weg dorthin zeigt die Spur.
      const to = heavy ? FAR_LUNGE : LUNGE;
      return frames(heavy ? 4 : 3, (t) => draw(to, t, 1 - t * 0.8));
    }
    case "recover":
      return frames(heavy ? 8 : 5, (t, i) => {
        if (isShouldered && i === (heavy ? 7 : 4)) return drawSwingOver(look, -1.05, t);
        if (!heavy) return draw(blend(LUNGE, READY, smooth(-0.1, 0.75, t)), t);
        return draw(t < 0.4 ? blend(FAR_LUNGE, HAUL, smooth(-0.1, 0.36, t)) : blend(HAUL, READY, smooth(0.5, 0.85, t)), t, t > 0 && t < 0.4 ? -0.8 : 0);
      });
  }
}

/** Haltung beim Ausweichen: `angle` legt den Körper, von aufrecht (-1,57) bis waagrecht (0). */
interface Dash {
  readonly hip: Vec2;
  readonly angle: number;
  /** Knie und Fuß je Bein, vom Bild aus. */
  readonly legs: readonly (readonly [Vec2, Vec2])[];
  /** So stark stehen die Schatten dahinter. */
  readonly ghost: number;
  readonly scarf: Vec2;
}
/** Abstoßen, flach über den Boden, mit den Füßen voran bremsen, aufstehen. 0,3 Sekunden. */
const DASH: readonly Dash[] = [
  { hip: at(-3, -9), angle: -0.95, legs: [[at(-7, -6), at(-12, -1)], [at(1, -6), at(-3, -1)]], ghost: 0, scarf: at(-13, 2) },
  { hip: at(-4, -9), angle: -0.42, legs: [[at(-10, -8), at(-17, -5)], [at(-7, -5), at(-14, -2)]], ghost: 0.5, scarf: at(-22, -1) },
  { hip: at(-4, -8), angle: -0.24, legs: [[at(-10, -9), at(-17, -9)], [at(-9, -6), at(-16, -5)]], ghost: 0.6, scarf: at(-26, -2) },
  { hip: at(-4, -7), angle: -0.3, legs: [[at(-9, -8), at(-15, -7)], [at(0, -4), at(-5, -2)]], ghost: 0.5, scarf: at(-26, -3) },
  { hip: at(-4, -6), angle: -0.68, legs: [[at(-6, -3), at(-10, -1)], [at(3, -6), at(7, -1)]], ghost: 0.3, scarf: at(-20, -5) },
  { hip: at(-3, -8), angle: -1.15, legs: [[at(-6, -5), at(-8, -1)], [at(4, -6), at(5, -1)]], ghost: 0, scarf: at(-14, -4) },
];

function drawDash(look: PlayerLook, { hip, angle, legs, ghost, scarf }: Dash, phase: number): PixelImage {
  const canvas = new Canvas(ARMED.width, ARMED.height, -ARMED.width / 2, -ARMED.height);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** Längs des Körpers von der Hüfte zum Kopf, quer dazu zum Bauch hin. */
  const turned = (along: number, across: number): Vec2 => at(hip.x + along * cos - across * sin, hip.y + along * sin + across * cos);
  const figure = new Silhouette();
  const outfit = outfitOf(look);
  const limbs = legs.map(([knee, foot]): Limb => ({ hip, knee, foot, toes: at(2.2, 0) }));
  for (const [i, limb] of limbs.entries()) {
    const { knee, foot } = limb;
    figure.limb(hip, knee, 2.2, 1.7);
    figure.limb(knee, foot, 1.6, 1.1);
    figure.limb(foot, at(foot.x + 1.6, foot.y), 1, 0.9);
    dressLeg(figure, limb, outfit, i === 0);
  }
  figure.limb(turned(8, 0), hip, 3.6, 2.9);
  dressHips(figure, hip, at(-cos, -sin), outfit);
  if (outfit.chest) figure.limb(turned(8, 0), turned(5, 0), 3.6, 3.5, outfit.chest);
  const sack: Sack | null = hasSeaBag(look) ? { neck: turned(8, -4.6), foot: turned(-0.5, -5) } : null;
  if (sack) packSack(figure, sack, look, false);
  else figure.limb(turned(6.5, -3.4), turned(1, -3), 1.9, 1.7);
  const head = turned(14.5, 0.3);
  figure.limb(head, head, 3.8, 3.8);
  // Zwei Schatten bleiben zurück: In diesem Augenblick trifft sie nichts.
  if (ghost > 0) for (const [shift, share] of [[-26, 0.45], [-13, 1]] as const) figure.drawGhost(canvas, RIM, ghost * share, shift);
  figure.drawRimmed(canvas, INK, RIM);
  limbs.forEach((limb, i) => trimLeg(canvas, limb, outfit, i === 0));
  trimChest(canvas, turned(9, 1.5), turned(1, 1.5), outfit);
  if (sack) trimSack(canvas, sack, look, false);
  paintBeltLantern(canvas, turned(0.5, 1), look);
  const hand = turned(9, 5);
  const carry = carried(look.holds, "run", phase);
  // Der Eimer fliegt am Bügel waagrecht nach hinten, Hammer und Ruderblatt schleifen hinterher, alles andere zeigt nach vorn.
  if (carry) paintHeld(canvas, { ...carry.held, ...(carry.held.item === BUCKET ? { angle: 1.75 } : carry.held.item === SALT_HAMMER || carry.held.item === OAR_BLADE ? { angle: 3.3, behind: 5 } : { angle: angle * 0.35, behind: carry.held.behind + 2 }) }, hand, look);
  const arm = new Silhouette();
  arm.limb(turned(7.5, 1), turned(6, 5), 1.4, 1.2);
  arm.limb(turned(6, 5), hand, 1.2, 0.9);
  dressArm(arm, turned(7.5, 1), turned(6, 5), hand, outfit);
  arm.drawRimmed(canvas, INK, mix(INK, RIM, 0.7));
  const colors = scarfOf(look);
  const neck = turned(10.5, -2.5);
  paintScarf(canvas, colors, at(Math.round(neck.x), Math.round(neck.y) - 1), scarf, Math.ceil(Math.hypot(scarf.x, scarf.y)) + 1, phase, 2);
  const [upper, lower] = [turned(10.8, -3), turned(10.8, 3)];
  canvas.line(Math.round(upper.x), Math.round(upper.y), Math.round(lower.x), Math.round(lower.y), colors.main, 2);
  const mask = turned(16.5, 0.8);
  canvas.sprite(Math.round(mask.x) - 2, Math.round(mask.y) - 2, ["iiir", "ighr", "iggr", "iiir"], { g: 0x82c9b5, h: 0xe8fbe4, i: 0x16303a, r: RIM });
  paintCap(canvas, turned(14.5, 0.3), at(cos, sin), at(sin, -cos), outfit, RIM);
  return canvas.toImage();
}

/** Getroffen: Der Kopf fliegt zurück, die Arme auch, der Schal schlägt nach vorn. */
function drawHurt(look: PlayerLook): readonly PixelImage[] {
  const carry = carried(look.holds, "idle", 0);
  return frames(4, (t) => {
    const force = 1 - smooth(0.25, 1.1, t);
    const lean = -6 * force;
    const bob = Math.round(3 * force);
    return drawStanding(
      {
        bob,
        lean,
        legs: [[at(-3, 3), at(-7 * force - 2, 9 - bob)], [at(4 * force + 1, 2), at(8 * force + 2, 9 - bob - 3 * force)]],
        arms: [[at(4 * force + 1, 1), at(8 * force + 3, 5 - 8 * force)], [at(-4, 1), at(-8 * force - 1, 5 - 6 * force)]],
        scarf: at(lerp(-7, 13, force), lerp(10, -2, force)),
        phase: t,
        ...(carry && { held: { ...carry.held, angle: carry.held.angle + 0.45 * force } }),
      },
      look,
      RIM,
    );
  });
}

const ATTACKS: Readonly<Record<ItemId, (action: Attack, look: PlayerLook, pose: PlayerPose) => readonly PixelImage[]>> = { [BOAT_HOOK]: drawAttack, [SALT_HAMMER]: drawHammer, [HARPOON]: drawHarpoon, [OAR_BLADE]: drawOar, [HULL_PLATE]: drawPlate };

/** Bilder für `look.action`. `null`: Dafür gibt es noch keine eigene Haltung. */
export function drawAction(pose: PlayerPose, look: PlayerLook): readonly PixelImage[] | null {
  const { action } = look;
  switch (action?.kind) {
    case "attack": {
      const paint = ATTACKS[action.weapon];
      return paint ? paint(action, { ...look, holds: action.weapon, breathless: false }, pose) : null;
    }
    case "pour":
      return drawPouring(action, { ...look, breathless: false }, pose);
    case "fill":
      return drawFilling({ ...look, breathless: false });
    case "eat":
      return drawEating({ ...look, breathless: false }, pose);
    case "place":
      return drawPlacing(action, { ...look, breathless: false }, pose);
    case "raise":
      return drawRaising(action, { ...look, breathless: false });
    case "rope":
      return drawRoping(action, { ...look, breathless: false });
    case "push":
      return drawPushing(action, { ...look, breathless: false });
    case "dodge":
      return DASH.map((dash, i) => drawDash(look, dash, i / DASH.length));
    case "hurt":
      return drawHurt(look);
    default:
      return null;
  }
}
