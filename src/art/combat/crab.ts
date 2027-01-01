import type { StrandedLook, Vec2 } from "../../contracts";
import { CRAB, INK } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { at, Beast, blendPoint, DANGER, GLOSS, HURT, lerp, paintEye, paintTuft, PALE, point, SALT, TURN } from "./beast";
import { Body, type Spot } from "./body";

/**
 * Die Salzkrabbe, Blick nach rechts. Eine Schere ist viel größer als die andere und liegt vorn. An ihr liest man alles ab: Hängt
 * sie, ist Ruhe. Steht sie über dem Kopf, kommt gleich etwas. Liegt sie am Boden, ist die Krabbe offen. Der Rücken ist immer
 * ohne Salz, dort ist sie verwundbar.
 */

/** Trocken, ausgeblichen von der Hitze. */
const DRY: Ramp = [0x240c14, 0x511a22, 0x84272b, 0xb53f37, 0xd56a55];
/** Nass, dunkler und satter. */
const WET: Ramp = [0x1f0a14, 0x450d1e, 0x7a1424, 0xb82430, 0xe8493f];
const BELLY: Ramp = [0x4a1a20, 0x7c3b36, 0xb06a55, 0xd99c7c, 0xf0c6a2];
const BARE = 0xffded4;

export const CRAB_WIDTH = 96;
export const CRAB_HEIGHT = 60;

interface Claw {
  /** Gelenk zwischen Arm und Schere, vom Panzer aus. */
  readonly wrist: Vec2;
  /** Wohin sie zeigt. 0: nach vorn, negativ: nach oben. */
  readonly angle: number;
  /** 0: zu, 1: weit offen. */
  readonly open: number;
}

interface Pose {
  readonly shell: Vec2;
  readonly tilt: number;
  readonly claw: Claw;
  readonly small: Claw;
  /** Je Bein, von hinten nach vorn: wie weit der Fuß vor und über seinem Platz ist. */
  readonly legs: readonly Vec2[];
  readonly eyes: { readonly height: number; readonly lean: number; readonly state: "open" | "shut" | "wild" };
  /** So stark glüht die Gefahr, 0 bis 1. */
  readonly danger: number;
  /** Lichtpunkt über der Schere, kurz bevor sie zuschlägt: jetzt! 0 bis 1. */
  readonly glint?: number;
  /** Bogen, den die Schere gerade durch die Luft zieht, als Winkel um den Panzer. */
  readonly slash?: readonly [from: number, to: number];
}

const REST: Pose = {
  shell: at(-3, -8),
  tilt: 0.04,
  claw: { wrist: at(7, -0.5), angle: 0.3, open: 0.2 },
  small: { wrist: at(5, 4), angle: 0.5, open: 0.3 },
  legs: [at(0, 0), at(0, 0), at(0, 0), at(0, 0), at(0, 0), at(0, 0)],
  eyes: { height: 4.5, lean: 0.25, state: "open" },
  danger: 0,
};
/** Ganz aufgerichtet: Die Schere steht offen über dem Kopf, die vorderen Beine sind in der Luft. */
const REARED: Pose = {
  shell: at(-5, -13),
  tilt: -0.5,
  claw: { wrist: at(6, -9), angle: -1.3, open: 1 },
  small: { wrist: at(8, 2), angle: -0.5, open: 0.8 },
  legs: [at(-1, 0), at(-1, 0), at(0, 0), at(0, 0), at(3, -5), at(5, -8)],
  eyes: { height: 6, lean: 0.1, state: "wild" },
  danger: 1,
};
/** Zugeschnappt, ganz vorn. */
const STRUCK: Pose = {
  shell: at(2, -8),
  tilt: 0.24,
  claw: { wrist: at(12, -0.5), angle: 0.14, open: 0 },
  small: { wrist: at(6, 4), angle: 0.4, open: 0 },
  legs: [at(-3, 0), at(-3, 0), at(-1, 0), at(-1, 0), at(2, 0), at(3, 0)],
  eyes: { height: 4, lean: 0.7, state: "wild" },
  danger: 1,
};
/** Der Schwung hat sie vornüber gezogen: Die Schere liegt, der Rücken steht heraus. */
const SPENT: Pose = {
  shell: at(0, -7),
  tilt: 0.42,
  claw: { wrist: at(10, 0.5), angle: 0.2, open: 0.1 },
  small: { wrist: at(5, 4), angle: 1, open: 0 },
  legs: [at(-3, 0), at(-2, 0), at(-2, 0), at(0, 0), at(2, 0), at(3, 0)],
  eyes: { height: 3, lean: 1.1, state: "shut" },
  danger: 0,
};

const blendClaw = (a: Claw, b: Claw, t: number): Claw => ({ wrist: blendPoint(a.wrist, b.wrist, t), angle: lerp(a.angle, b.angle, t), open: lerp(a.open, b.open, t) });
const blend = (a: Pose, b: Pose, t: number): Pose => ({
  shell: blendPoint(a.shell, b.shell, t),
  tilt: lerp(a.tilt, b.tilt, t),
  claw: blendClaw(a.claw, b.claw, t),
  small: blendClaw(a.small, b.small, t),
  legs: a.legs.map((leg, i) => blendPoint(leg, b.legs[i] ?? leg, t)),
  eyes: { height: lerp(a.eyes.height, b.eyes.height, t), lean: lerp(a.eyes.lean, b.eyes.lean, t), state: t < 0.5 ? a.eyes.state : b.eyes.state },
  danger: lerp(a.danger, b.danger, t),
});

const FRAMES = { idle: 12, moving: 8, announce: 10, attack: 4, open: 10, down: 8 } as const;

function poseOf({ phase, moving }: StrandedLook, t: number): Pose {
  const wave = Math.sin(t * TURN);
  switch (phase) {
    case "idle": {
      if (moving) {
        // Seitlich: Je zwei Beine gehen gegengleich, der Panzer bleibt fast ruhig. Ein Durchgang passt zu einem Feld Weg.
        const legs = REST.legs.map((_, i) => {
          const step = t * TURN + (i % 2) * Math.PI + (i > 2 ? 0.6 : 0);
          // Am Boden wandert der Fuß unter dem Panzer nach hinten, in der Luft wieder nach vorn.
          return at(-Math.cos(step) * 3.6, -Math.max(0, Math.sin(step)) * 3);
        });
        const bob = Math.abs(wave) * 1.2;
        return { ...REST, shell: at(-2, -8.4 - bob), tilt: 0.1, claw: { wrist: at(7.5, -1.5 + bob * 0.5), angle: 0.05, open: 0.3 + 0.15 * wave }, legs, eyes: { ...REST.eyes, lean: 0.5 } };
      }
      const breath = 0.5 - 0.5 * Math.cos(t * TURN);
      const small = { ...REST.small, wrist: at(5, 4 - 2 * Math.max(0, Math.sin(t * TURN * 2))), open: 0.3 + 0.3 * Math.sin(t * TURN * 2) };
      return { ...REST, shell: at(-3, -8 - breath), claw: { ...REST.claw, wrist: at(7, -0.1 + breath) }, small, eyes: { ...REST.eyes, state: t > 0.9 ? "shut" : "open" } };
    }
    case "announce": {
      // Kurz ducken, dann in einem Ruck hoch: Nach einem Fünftel der Zeit steht die Schere oben. Danach zittert sie nur noch.
      if (t < 0.1) return { ...blend(REST, SPENT, 0.35), eyes: { ...REST.eyes, state: "wild" }, danger: 0.5 };
      const up = blend(REST, REARED, smooth(0, 0.22, t));
      const shiver = t > 0.25 ? (Math.round(t * 10) % 2 === 0 ? 1 : 0) : 0;
      const cocked = smooth(0.75, 1, t);
      return {
        ...up,
        shell: at(up.shell.x - cocked * 2, up.shell.y),
        claw: { wrist: at(up.claw.wrist.x - cocked * 2 + shiver, up.claw.wrist.y), angle: up.claw.angle - cocked * 0.35, open: up.claw.open + cocked * 0.15 },
        danger: Math.max(0.6, up.danger),
        glint: smooth(0.55, 0.9, t),
      };
    }
    case "attack": {
      if (t < 0.25) return { ...blend(REARED, STRUCK, 0.55), slash: [-1.5, -0.55] };
      return t < 0.75 ? { ...STRUCK, slash: [-1.2, 0.1] } : { ...STRUCK, danger: 0.5 };
    }
    case "open": {
      const pant = Math.sin(t * TURN * 3) * 0.7;
      const slumped = { ...SPENT, shell: at(SPENT.shell.x, SPENT.shell.y + pant), tilt: SPENT.tilt + pant * 0.03 };
      return t > 0.8 ? blend(slumped, REST, smooth(0.8, 1.05, t)) : slumped;
    }
    case "down":
      return REST;
  }
}

/** Alles, was die Farben braucht. */
interface Skin {
  readonly shell: Ramp;
  readonly crust: StrandedLook["crust"];
  readonly wet: boolean;
  readonly hurt: boolean;
  /** Woran man genau diese wiedererkennt. */
  readonly mark: string | undefined;
}

/** Hier fehlt ein Stück vom Rand des Panzers, hinten, wo sie verwundbar ist. */
const NOTCH = { along: -6.4, across: -4.6, radius: 3.4 };
const fromNotch = ({ along, across }: Spot) => Math.hypot(along - NOTCH.along, across - NOTCH.across) - NOTCH.radius;
/** Zwei Schrammen nebeneinander, schräg über den Rücken. Nah an 0: mitten auf einer. */
const fromScar = ({ along, across }: Spot) => Math.min(Math.abs(along + 3.4 - across * 0.7), Math.abs(along - 0.4 - across * 0.7));

/** Wie dick das Salz an dieser Stelle liegt, 0 bis 1. Hinten bleibt der Panzer frei. */
function saltAt(crust: Skin["crust"], { along, across }: Spot, isShell: boolean): number {
  if (crust === "none") return 0;
  const grain = noise(along / 2.3 + 20, across / 2.1 + 20, isShell ? 901 : 902);
  const bare = isShell ? smooth(-3.5, -6, along) : 0;
  // Kommt sie wieder, wächst sie aus einzelnen Kristallen zusammen.
  const cover = crust === "fading" ? 0.4 : 0.86;
  return clamp((cover - grain) * 4 + 0.5) * (1 - bare);
}

const zigzag = (value: number, period: number, size: number) => Math.abs(((((value / period) % 1) + 1) % 1) - 0.5) * 2 * size;

/** Risse laufen in Zacken über den Panzer, dazwischen scheint das Rot durch. */
function isCrack({ along, across }: Spot, isShell: boolean): boolean {
  const lines = isShell ? [along - 0.5 - zigzag(across, 5, 2.4), along > 0.5 ? across + 0.5 + zigzag(along, 7, 2.4) : 9] : [along - 2 - zigzag(across, 4, 1.8)];
  return lines.some((distance) => Math.abs(distance) < 0.55);
}

function colorOf(skin: Skin, spot: Spot, isShell: boolean): number {
  const { x, y, along, across, level } = spot;
  const isScar = isShell && skin.mark === "scar" && across < 3;
  const isOld = (isShell && skin.mark === "notch" && fromNotch(spot) < 1.1) || (isScar && fromScar(spot) < 0.62);
  if (isOld) return tinted(skin, pick(PALE, 0.45 + level * 0.5, x, y, 0.15));
  let color = pick(skin.shell, level * 0.92, x, y, 0.35);
  // Buckel auf dem Panzer.
  if (isShell && hash(Math.round(along / 2), Math.round(across / 2), 903) > 0.86 && level > 0.35) color = mix(color, skin.shell[4] ?? 0, 0.45);
  // Rund um die Schrammen hält kein Salz, sonst gingen sie darin unter.
  const salt = isScar && fromScar(spot) < 1.9 ? 0 : saltAt(skin.crust, spot, isShell);
  if (salt > 0.5) {
    const glitter = hash(Math.round(along), Math.round(across), 904);
    color = pick(SALT, level * 0.86 + 0.16 + (glitter > 0.85 ? 0.14 : glitter < 0.15 ? -0.14 : 0), x, y, 0.2);
    if (skin.crust === "cracked" && isCrack(spot, isShell)) color = skin.shell[0] ?? 0;
  }
  // Nur wo sich das Licht spiegelt: ein Strich auf der Wölbung und ein paar Tropfen daneben.
  if (skin.wet && (level > 0.972 || (level > 0.8 && hash(Math.round(along), Math.round(across), 905) > 0.9))) color = GLOSS;
  return tinted(skin, color);
}

const tinted = ({ hurt }: Skin, color: number) => (hurt ? mix(color, HURT, 0.55) : color);

/** `glow`: Hier leuchten die Schneiden. Nur bei der großen Schere, die kleine tut nichts. */
function paintClaw(canvas: Canvas, skin: Skin, shoulder: Vec2, { wrist, angle, open }: Claw, size: number, danger = 0, glow?: Canvas): void {
  const joint = at(shoulder.x + (wrist.x) * 0.45, shoulder.y + wrist.y * 0.45 + 1.4 * size);
  const hand = at(shoulder.x + wrist.x, shoulder.y + wrist.y);
  const arm = new Body().limb(shoulder, joint, 1.7 * size, 1.5 * size).limb(joint, hand, 1.5 * size, 1.4 * size, 5);
  arm.paint(canvas, (spot) => colorOf(skin, spot, false));

  // Die blasse Schere ist glatt, an ihr hält auch kein Salz.
  const isPale = skin.mark === "pale-claw" && size > 1;
  const handColor = (spot: Spot) => (isPale ? tinted(skin, pick(PALE, 0.12 + spot.level * 0.86, spot.x, spot.y, 0.25)) : colorOf(skin, spot, false));
  // Unten der bewegliche Finger, oben die Hand mit dem festen, viel dickeren. Dazwischen klafft es, die Spitzen neigen sich zueinander.
  const palm = point(hand, angle, 3.4 * size);
  const finger = (root: Vec2, start: number, bend: number, thick: number, reach: number) => {
    const middle = point(root, start, 3.8 * size);
    return { root, middle, tip: point(middle, start + bend, reach * size), thick: thick * size };
  };
  const moving = finger(point(palm, angle + 1.1, 2 * size), angle + 0.2 + open * 0.72, -0.35 - open * 0.75, 1.35, 4);
  const fixed = finger(point(palm, angle - 0.9, 1.8 * size), angle - 0.22 - open * 0.5, 0.5 + open * 0.6, 2.2, 5);
  new Body().limb(moving.root, moving.middle, moving.thick, moving.thick * 0.95).limb(moving.middle, moving.tip, moving.thick * 0.95, 0.6, 4).paint(canvas, handColor);
  new Body()
    .dome(palm, 4.9 * size, 4.1 * size, angle)
    .limb(fixed.root, fixed.middle, fixed.thick, fixed.thick * 0.85, 2)
    .limb(fixed.middle, fixed.tip, fixed.thick * 0.85, 0.6, 7)
    .paint(canvas, handColor);
  if (!glow || danger <= 0.45) return;
  // Die Schneiden innen leuchten, gezackt wie Zähne.
  for (const [{ root, middle, tip, thick }, side] of [[moving, -1], [fixed, 1]] as const) {
    const edge = (from: Vec2, to: Vec2, depth: number) => {
      const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      return at((-(to.y - from.y) / length) * side * depth, ((to.x - from.x) / length) * side * depth);
    };
    const [low, high] = [edge(root, middle, thick * 0.8), edge(middle, tip, thick * 0.6)];
    const knee = at(middle.x + high.x, middle.y + high.y);
    glow.line(lerp(root.x, middle.x, 0.5) + low.x, lerp(root.y, middle.y, 0.5) + low.y, knee.x, knee.y, DANGER);
    glow.line(knee.x, knee.y, tip.x, tip.y, DANGER);
    glow.set(knee.x + high.x * 0.6, knee.y + high.y * 0.6, DANGER);
  }
}

/** Hüften entlang des Bauchs und wo der Fuß steht, vom Bild aus. Die hinteren drei sind weiter weg und liegen im Schatten. */
const LEGS = [
  { hip: -6, foot: -13.5, far: true },
  { hip: -5, foot: -9, far: false },
  { hip: -2, foot: -5, far: true },
  { hip: 1, foot: 1, far: false },
  { hip: 3, foot: 4.5, far: true },
  { hip: 5, foot: 8, far: false },
] as const;

/** Das hinterste Bein. Dort sieht man am Umriss, dass etwas fehlt. */
const SHORT_LEG = 0;

function paintLegs(canvas: Canvas, skin: Skin, { shell, tilt, legs }: Pose, far: boolean): void {
  for (const [i, leg] of LEGS.entries()) {
    if (leg.far !== far) continue;
    const hip = at(shell.x + Math.cos(tilt) * leg.hip, shell.y + 2.5 + Math.sin(tilt) * leg.hip);
    const step = legs[i] ?? at(0, 0);
    const foot = at(leg.foot - 1 + step.x, -1 + step.y);
    const out = leg.foot < 0 ? -1 : 1;
    const knee = at((hip.x + foot.x) / 2 + out * 2.2, Math.min(hip.y, foot.y) - 1 + (foot.y - hip.y) * 0.2);
    const shade = far ? 0.45 : 0.1;
    if (skin.mark === "short-leg" && i === SHORT_LEG) {
      // Der Stumpf steht nach hinten ab und wippt mit, der Boden ist ihm zu weit.
      const end = at(shell.x - 12.5 + step.x * 0.3, shell.y + 0.5 + step.y * 0.4);
      new Body().limb(hip, end, 1.8, 1.5).paint(canvas, ({ x, y, level }) => pick(skin.shell, level * 0.85, x, y, 0.2), 0.35);
      new Body().dome(end, 1.7, 1.7, 0).paint(canvas, ({ x, y, level }) => tinted(skin, pick(PALE, 0.4 + level * 0.5, x, y, 0.1)), 0.2);
      continue;
    }
    new Body()
      .limb(hip, knee, 1.25, 1.15)
      .limb(knee, foot, 1.1, 0.6)
      .paint(canvas, ({ x, y, level }) => mix(pick(skin.shell, level * 0.85, x, y, 0.2), INK, shade), 0.35);
  }
}

function paintEyes(canvas: Canvas, skin: Skin, base: Vec2, { height, lean, state }: Pose["eyes"], danger: number, glow?: Canvas): void {
  for (const [offset, tall] of [[-2.2, 0.85], [1.6, 1]] as const) {
    const root = at(base.x + offset, base.y);
    const top = at(root.x + Math.sin(lean) * height * tall, root.y - Math.cos(lean) * height * tall);
    canvas.line(root.x, root.y, top.x, top.y, skin.shell[2] ?? 0);
    paintEye(canvas, top, state, skin.shell[0] ?? 0, danger, glow);
  }
}

/** Salzkristalle, die über den Umriss hinausstehen. Fehlen sie, sieht man schon von weitem, dass die Kruste weg ist. */
function paintCrystals(canvas: Canvas, { crust, mark }: Skin, { shell, tilt }: Pose): void {
  if (crust === "none") return;
  const sizes = crust === "fading" ? [0, 2, 0, 1] : crust === "cracked" ? [2, 0, 4, 0] : [2, 5, 3, 6];
  for (const [i, size] of sizes.entries()) {
    const angle = -Math.PI / 2 - 0.6 + i * 0.36;
    const foot = at(Math.cos(angle) * 8.2, Math.sin(angle) * 4.9);
    const from = at(shell.x + foot.x * Math.cos(tilt) - foot.y * Math.sin(tilt), shell.y + foot.x * Math.sin(tilt) + foot.y * Math.cos(tilt));
    const tip = point(from, angle + tilt, size);
    if (size === 0 || (mark === "notch" && i === 0)) continue;
    // Eine Zacke: unten breit, oben ein Punkt, links im Licht.
    for (let up = 0; up <= size; up++) {
      const [x, y, half] = [lerp(from.x, tip.x, up / size), lerp(from.y, tip.y, up / size), up > size * 0.6 ? 0 : 1];
      canvas.line(x - half, y, x + half, y, SALT[2] ?? 0);
      canvas.set(x - half, y, SALT[4] ?? 0);
    }
  }
}

const shellOf = ({ mark }: Skin, shell: Body) => (mark === "notch" ? shell.without((spot) => fromNotch(spot) < 0) : shell);

/** Liegt auf dem Rücken und strampelt. */
function paintFallen(canvas: Canvas, skin: Skin, t: number): void {
  const rock = Math.sin(t * TURN) * 0.12;
  const shell = at(-1, -5);
  for (const [i, x] of [-7, -4, -1, 2, 5, 7].entries()) {
    const kick = Math.sin(t * TURN * 2 + i * 1.9);
    const hip = at(shell.x + x * 0.8, shell.y - 2);
    const knee = at(hip.x + x * 0.35 + kick, hip.y - 4.5);
    new Body().limb(hip, knee, 1.2, 1.1).limb(knee, at(knee.x + kick * 2.4 + x * 0.15, knee.y - 4 + Math.abs(kick)), 1, 0.6).paint(canvas, ({ x: px, y, level }) => pick(skin.shell, level * 0.8, px, y, 0.2), 0.35);
  }
  // Der Panzer steht Kopf, das Licht fällt auf den blassen Bauch.
  shellOf(skin, new Body().dome(shell, 9.4, 4.6, Math.PI + rock, 3)).paint(canvas, (spot) => colorOf(skin, { ...spot, level: spot.level * 0.75 }, true));
  new Body().dome(at(shell.x, shell.y - 1), 7.6, 2.2, rock).paint(canvas, ({ x, y, level, along }) => pick(BELLY, level * 0.9 - (Math.round(Math.abs(along)) % 3 === 0 ? 0.25 : 0), x, y, 0.2), 0.3);
  paintClaw(canvas, skin, at(shell.x + 7, shell.y), { wrist: at(6, 1 + Math.sin(t * TURN) * 0.8), angle: 0.25 + rock, open: 0.35 }, 1.15);
}

/** Bogen aus kaltem Licht, den die Schere beim Zuschlagen zieht. */
function paintSlash(glow: Canvas, shell: Vec2, [from, to]: readonly [number, number]): void {
  const center = at(shell.x + 4, shell.y + 1);
  glow.each((x, y) => {
    const [dx, dy] = [x - center.x, y - center.y];
    const angle = Math.atan2(dy, dx);
    if (angle < from || angle > to) return;
    const along = (angle - from) / (to - from);
    const distance = Math.hypot(dx, dy);
    const [outer, thick] = [23, 1 + along * 6];
    if (distance > outer || distance < outer - thick) return;
    glow.wash(x, y, DANGER, 0.25 + 0.65 * along, 6);
  });
}

/** Getroffen: Sie kippt nach hinten, die Augen gehen zu, die Scheren schlagen auseinander. Nie nach oben, das hieße Angriff. Holt sie gerade aus, bleibt die Schere oben, das muss man weiter sehen. */
function struck(pose: Pose): Pose {
  const { shell, tilt, eyes, claw, small, danger } = pose;
  return {
    ...pose,
    shell: at(shell.x - 3, shell.y + 1),
    tilt: tilt - 0.24,
    eyes: { ...eyes, state: "shut", lean: eyes.lean - 0.5 },
    ...(danger === 0 && { claw: { wrist: at(claw.wrist.x + 1, claw.wrist.y - 1), angle: -0.1, open: 1 }, small: { wrist: at(small.wrist.x + 1, small.wrist.y - 2), angle: -0.4, open: 1 } }),
  };
}

function drawFrame(look: StrandedLook, t: number): Beast {
  const beast = new Beast(CRAB_WIDTH, CRAB_HEIGHT);
  const { canvas, danger: glow } = beast;
  const { rescued, hurt } = look;
  const wet = look.wet || rescued;
  const crust = rescued ? "none" : look.crust;
  const skin: Skin = { shell: rescued ? CRAB : wet ? WET : DRY, crust, wet, hurt, mark: look.mark };
  const posed = poseOf(look, t);
  const pose = hurt ? struck(posed) : posed;
  const { shell, tilt, claw, small, danger } = pose;
  const front = at(shell.x + Math.cos(tilt) * 7, shell.y + 1 + Math.sin(tilt) * 7);
  if (look.phase === "down") paintFallen(canvas, skin, t);
  else {
    paintLegs(canvas, skin, pose, true);
    paintCrystals(canvas, skin, pose);
    if (rescued) paintTuft(canvas, [0, 1, 2].map((i) => at(shell.x - 5 + i * 2 - Math.sin(tilt) * 4, shell.y - 4.2 - i * 0.5)), t);
    paintEyes(canvas, skin, at(shell.x + Math.cos(tilt) * 4.5, shell.y - 4 + Math.sin(tilt) * 5), pose.eyes, danger, glow);
    shellOf(skin, new Body().dome(shell, 9.4, 5.8, tilt, 3.6)).paint(canvas, (spot) => colorOf(skin, spot, true));
    paintLegs(canvas, skin, pose, false);
    paintClaw(canvas, skin, at(front.x - 3, front.y + 1), small, 0.5);
    paintClaw(canvas, skin, front, claw, 1.25, danger, glow);
  }
  if (wet && !rescued) beast.drip([at(-9, -7), at(-2, -7), at(6, -7)], t);
  beast.outline({ ...look, crust }, BARE, danger);
  if (danger > 0.2) {
    if (pose.slash) paintSlash(glow, shell, pose.slash);
    if (pose.glint) beast.glint(point(at(front.x + claw.wrist.x, front.y + claw.wrist.y), claw.angle - 0.12, 21), pose.glint);
  }
  return beast;
}

export function drawCrab(look: StrandedLook): readonly Beast[] {
  const frames = FRAMES[look.phase === "idle" && look.moving ? "moving" : look.phase];
  return Array.from({ length: frames }, (_, i) => drawFrame(look, i / frames));
}
