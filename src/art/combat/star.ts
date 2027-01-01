import type { StrandedLook, Vec2 } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { at, Beast, blendPoint, DANGER, type Eyes, GLOSS, HURT, lerp, paintEye, paintTuft, PALE, point, SLIME, TURN } from "./beast";
import { Body, type Spot } from "./body";

/**
 * Der Spuckseestern, Blick nach rechts. Er klebt mit dem Rücken an der Decke, das Maul hängt nach unten. Abzulesen ist alles an
 * seinem Magen: Hängt er klein da, ist Ruhe. Bläht er sich zu einem prallen Sack, spuckt er gleich. Baumelt er leer, ist er offen.
 * Am Boden ist er dasselbe Tier andersherum.
 */

const DRY: Ramp = [0x1c1026, 0x432347, 0x74406f, 0xa66a94, 0xd6a3bb];
const WET: Ramp = [0x160d2b, 0x35205a, 0x5f3694, 0x9159c4, 0xc79bee];
const FLABBY: Ramp = [0x2a1f33, 0x573f58, 0x8a6a80, 0xb996a0, 0xe0c5c2];
const BARE = 0xf1d9e4;

const WIDTH = 72;
const HEIGHT = 52;

/** Alles steht so weit weg von der Fläche, an der er klebt, wie `y` sagt: an der Decke nach unten, am Boden nach oben. */
interface Pose {
  readonly body: Vec2;
  readonly size: Vec2;
  /** Magen: Mitte und Größe. Er liegt vor dem Körper. */
  readonly sac: { readonly at: Vec2; readonly width: number; readonly length: number; readonly angle: number };
  /** Wie voll er ist, 0 bis 1. */
  readonly full: number;
  /** Fünf Arme: Ansatz, Knick und Spitze, von hinten nach vorn. */
  readonly arms: readonly (readonly [Vec2, Vec2, Vec2])[];
  readonly eyes: Eyes;
  readonly danger: number;
  readonly glint?: number;
  /** Strahl aus dem Maul, 0 bis 1. */
  readonly spurt?: number;
}

const REST: Pose = {
  body: at(0, 5.5),
  size: at(9.5, 6),
  sac: { at: at(1, 12), width: 3.6, length: 2.8, angle: 1.3 },
  full: 0,
  arms: [
    [at(-4, 4), at(-11, 2.4), at(-18, 2)],
    [at(4, 4), at(11, 2.4), at(18, 2)],
    [at(-5, 6), at(-11, 9), at(-14, 15)],
    [at(5, 6), at(12, 9), at(15, 14)],
    [at(-4, 8), at(-7, 13), at(-7, 19)],
  ],
  eyes: "open",
  danger: 0,
};
/** Pralle Blase, das Maul nach vorn gerichtet, die freien Arme stehen starr wie Stacheln ab. */
const SWOLLEN: Pose = {
  body: at(-1, 5.5),
  size: at(10, 5.5),
  sac: { at: at(2, 17), width: 11, length: 11.5, angle: 1.05 },
  full: 1,
  arms: [
    [at(-4, 4), at(-13, 1.8), at(-23, 1.6)],
    [at(4, 4), at(13, 1.8), at(23, 1.6)],
    [at(-5, 6), at(-14, 10), at(-22, 17)],
    [at(5, 6), at(15, 8), at(25, 11)],
    [at(-5, 8), at(-13, 17), at(-16, 28)],
  ],
  eyes: "wild",
  danger: 1,
};
const SQUEEZED: Pose = { ...SWOLLEN, sac: { at: at(6, 14), width: 5, length: 11, angle: 0.85 }, full: 0.35, danger: 1 };
/** Leer und schlaff: Der Magen baumelt, die Arme auch. */
const EMPTY: Pose = {
  body: at(0, 5.5),
  size: at(8.5, 5.4),
  sac: { at: at(1, 18), width: 4, length: 9.5, angle: 1.5 },
  full: 0,
  arms: [
    [at(-4, 4), at(-12, 3), at(-18, 8)],
    [at(4, 4), at(12, 3), at(18, 8)],
    [at(-6, 6), at(-12, 12), at(-13, 20)],
    [at(6, 6), at(11, 13), at(11, 22)],
    [at(-5, 7), at(-9, 14), at(-8, 24)],
  ],
  eyes: "shut",
  danger: 0,
};

const blend = (a: Pose, b: Pose, t: number): Pose => ({
  body: blendPoint(a.body, b.body, t),
  size: blendPoint(a.size, b.size, t),
  sac: { at: blendPoint(a.sac.at, b.sac.at, t), width: lerp(a.sac.width, b.sac.width, t), length: lerp(a.sac.length, b.sac.length, t), angle: lerp(a.sac.angle, b.sac.angle, t) },
  full: lerp(a.full, b.full, t),
  arms: a.arms.map(([root, knee, tip], i) => [blendPoint(root, b.arms[i]?.[0] ?? root, t), blendPoint(knee, b.arms[i]?.[1] ?? knee, t), blendPoint(tip, b.arms[i]?.[2] ?? tip, t)] as const),
  eyes: t < 0.5 ? a.eyes : b.eyes,
  danger: lerp(a.danger, b.danger, t),
});
/** Bewegt Knick und Spitze jedes Arms. Ansätze bleiben am Körper. */
const sway = (pose: Pose, move: (arm: number, along: number) => Vec2): Pose => ({
  ...pose,
  arms: pose.arms.map(([root, knee, tip], i) => {
    const [half, whole] = [move(i, 0.5), move(i, 1)];
    return [root, at(knee.x + half.x, Math.max(1.6, knee.y + half.y)), at(tip.x + whole.x, Math.max(1.4, tip.y + whole.y))] as const;
  }),
});

const FRAMES = { idle: 12, moving: 8, announce: 12, attack: 4, open: 10, down: 8 } as const;

function poseOf({ phase, moving }: StrandedLook, t: number): Pose {
  const wave = (offset: number, speed = 1) => Math.sin((t * speed + offset) * TURN);
  switch (phase) {
    case "idle": {
      if (moving) {
        // Er zieht sich voran: Vorn greift ein Arm aus, dann kommt der Körper nach, hinten löst sich der andere.
        const pull = wave(0);
        const reached = sway(REST, (i, along) => (i === 1 ? at(4 * pull * along, 0) : i === 0 ? at(4 * wave(0.5) * along, 0) : at(-2.5 * wave(i * 0.2) * along, 0)));
        return { ...reached, body: at(1.4 * wave(-0.25), 5.5), sac: { ...REST.sac, at: at(1 + 1.4 * wave(-0.35), 12) } };
      }
      const breath = 0.5 - 0.5 * Math.cos(t * TURN);
      const curled = sway(REST, (i, along) => (i < 2 ? at(0, 0) : at(1.8 * wave(i * 0.27) * along, -1.2 * along * (0.5 + 0.5 * wave(i * 0.31)))));
      return { ...curled, sac: { ...REST.sac, length: 2.6 + breath * 0.8, width: 3.4 + breath * 0.8 }, eyes: t > 0.9 ? "shut" : "open" };
    }
    case "announce": {
      // Ein Zucken an die Decke, dann bläht er sich in einem Zug. Nach einem Viertel der Zeit ist er prall, danach bebt er.
      if (t < 0.08) return { ...blend(REST, SWOLLEN, 0.12), eyes: "wild", danger: 0.5 };
      const grown = blend(REST, SWOLLEN, smooth(-0.02, 0.24, t));
      const pulse = t > 0.24 ? (Math.round(t * FRAMES.announce) % 2 === 0 ? 0.7 : -0.3) : 0;
      const cocked = smooth(0.72, 1, t);
      return {
        ...sway(grown, (i, along) => at((i % 2 === 0 ? -1 : 1) * pulse * along, 0)),
        sac: { ...grown.sac, at: at(grown.sac.at.x - cocked * 3, grown.sac.at.y - cocked * 1.5), width: grown.sac.width + pulse + cocked, length: grown.sac.length + pulse * 0.6 },
        danger: Math.max(0.6, grown.danger),
        glint: smooth(0.5, 0.88, t),
      };
    }
    case "attack":
      return t < 0.25 ? { ...blend(SWOLLEN, SQUEEZED, 0.6), spurt: 0.6 } : { ...blend(SQUEEZED, EMPTY, smooth(0.4, 1.4, t) * 0.6), eyes: "wild", danger: t < 0.75 ? 1 : 0.5, spurt: t < 0.75 ? 1 : 0.4 };
    case "open": {
      const swing = Math.sin(t * TURN * 2) * (1 - t * 0.5);
      const limp = sway(EMPTY, (i, along) => at((i < 2 ? 0.6 : 1.8) * swing * along, 0));
      const hanging = { ...limp, sac: { ...EMPTY.sac, at: at(1 + swing * 2.4, 18), angle: 1.5 - swing * 0.16 } };
      return t > 0.8 ? blend(hanging, REST, smooth(0.8, 1.05, t)) : hanging;
    }
    case "down":
      // Er liegt auf dem Rücken, alle Arme rudern in der Luft.
      return {
        ...sway(EMPTY, (i, along) => at(3 * wave(i * 0.21, 1) * along, 2 * wave(i * 0.21 + 0.25, 1) * along)),
        sac: { at: at(1 + wave(0) * 0.8, 9.5), width: 5, length: 3, angle: 1.5 },
      };
  }
}

/** Diese Arme trifft das Merkmal. Sie zeigen nach vorn, dort liegt nichts davor. */
const MARKED = { "pale-arm": 3, "short-arm": 1, "torn-arm": 3 } as const;
const markedArm = (mark: string | undefined) => (mark === "pale-arm" || mark === "short-arm" || mark === "torn-arm" ? MARKED[mark] : -1);
/** Große helle Flecken in festem Abstand, auf den Armen wie auf dem Körper. */
const isSpotted = ({ along, across }: Spot) => {
  const [column, line] = [Math.round(along / 5.5), Math.round(across / 5)];
  return Math.hypot(along - column * 5.5 - (line % 2) * 1.5, across - line * 5) < 1.7;
};

const TIP = 1.3;
const ROOT = 2.9;

export function drawStar(look: StrandedLook): readonly Beast[] {
  const frames = FRAMES[look.phase === "idle" && look.moving ? "moving" : look.phase];
  return Array.from({ length: frames }, (_, i) => drawFrame(look, i / frames));
}

function drawFrame(look: StrandedLook, t: number): Beast {
  const { clinging, rescued, hurt, mark } = look;
  const beast = new Beast(WIDTH, HEIGHT, clinging ? 0 : -HEIGHT);
  const { canvas, danger: glow } = beast;
  const wet = look.wet || rescued;
  const skin = wet ? WET : DRY;
  const posed = poseOf(look, t);
  const pose: Pose = hurt ? { ...posed, body: at(posed.body.x - 2, posed.body.y - 0.6), sac: { ...posed.sac, at: at(posed.sac.at.x - 3, posed.sac.at.y - 1) }, eyes: "shut" } : posed;
  /** Von der Fläche weg gemessen in den Bildpunkt darunter oder darüber. */
  const place = ({ x, y }: Vec2) => at(x, clinging ? y : -y - 0.5);
  const turned = (angle: number) => (clinging ? angle : -angle);

  const paleOf = ({ x, y, level }: Spot) => {
    const color = pick(PALE, 0.1 + level * 0.88, x, y, 0.25);
    return hurt ? mix(color, HURT, 0.55) : color;
  };
  const colorOf = (spot: Spot) => {
    const { x, y, level, along, across } = spot;
    if (mark === "spots" && isSpotted(spot)) return paleOf(spot);
    let color = pick(skin, level * 0.95, x, y, 0.3);
    // Warzen in Reihen längs der Arme, sie machen ihn körnig statt glatt.
    if (Math.abs(across) < 0.6 && Math.round(along) % 4 === 0 && level > 0.35) color = mix(color, skin[4] ?? 0, 0.7);
    else if (hash(Math.round(along / 1.5), Math.round(across / 1.5), 921) > 0.93) color = mix(color, skin[1] ?? 0, 0.4);
    if (wet && level > 0.93) color = GLOSS;
    return hurt ? mix(color, HURT, 0.55) : color;
  };
  const paintArm = (i: number) => {
    const arm = pose.arms[i];
    if (!arm) return;
    const [root, knee, tip] = arm.map((spot, n) => place(n === 0 ? at(spot.x + pose.body.x, spot.y) : spot)) as [Vec2, Vec2, Vec2];
    const middle = Math.hypot(knee.x - root.x, knee.y - root.y);
    if (i === markedArm(mark)) {
      if (mark === "short-arm") {
        // Er wächst gerade nach: ein stumpfes Ende mit blasser Kuppe.
        new Body().limb(root, knee, ROOT, 2.6).paint(canvas, colorOf);
        new Body().dome(knee, 2.2, 2.4, 0).paint(canvas, paleOf, 0.3);
        return;
      }
      if (mark === "torn-arm") {
        // Ab dem Knick zweigeteilt, verheilt mit hellen Rändern.
        const [angle, reach] = [Math.atan2(tip.y - knee.y, tip.x - knee.x), Math.hypot(tip.x - knee.x, tip.y - knee.y) + 1];
        const from = blendPoint(root, knee, 0.7);
        const split = [point(knee, angle - 0.75, reach), point(knee, angle + 0.75, reach * 0.8)].map((end) => at(end.x, clinging ? Math.max(2, end.y) : Math.min(-2, end.y)));
        new Body().limb(root, knee, ROOT, 2.3).paint(canvas, colorOf);
        for (const end of split) new Body().limb(from, knee, 2, 1.9).limb(knee, end, 1.9, 1.1, middle).paint(canvas, (spot) => (spot.along > middle + reach * 0.45 ? paleOf(spot) : colorOf(spot)));
        return;
      }
      new Body().limb(root, knee, ROOT, 2.1).limb(knee, tip, 2.1, TIP, middle).paint(canvas, paleOf);
      return;
    }
    new Body().limb(root, knee, ROOT, 2.1).limb(knee, tip, 2.1, TIP, middle).paint(canvas, colorOf);
  };

  paintArm(0);
  paintArm(1);
  paintArm(2);
  paintArm(3);
  const body = place(pose.body);
  new Body().dome(body, pose.size.x, pose.size.y, 0).paint(canvas, colorOf);

  // Der Magen: leer ist er eine faltige Haut, voll schimmert der Schleim durch.
  const { sac, full } = pose;
  const center = place(sac.at);
  const angle = turned(sac.angle);
  const fluid = smooth(0.15, 0.6, full);
  new Body().dome(center, sac.length, sac.width, angle).paint(canvas, ({ x, y, level, along, across }) => {
    const fold = full < 0.4 && Math.round(across) % 3 === 0 ? 0.22 : 0;
    // Adern ziehen sich über die gespannte Haut.
    const vein = full > 0.6 && Math.abs(noise(along / 4 + 9, across / 4 + 9, 922) - 0.5) < 0.05;
    const color = mix(pick(FLABBY, level * 0.9 - fold, x, y, 0.25), pick(SLIME, level * 0.75 + 0.2 * full, x, y, 0.35), fluid);
    const done = vein ? mix(color, skin[2] ?? 0, 0.55) : wet && level > 0.95 ? GLOSS : color;
    // Grün und Rot gäben Bernstein, und der gehört dem Menschen. Getroffen läuft der Magen darum violett an.
    return hurt ? mix(mix(done, skin[3] ?? 0, 0.6), HURT, 0.4) : done;
  });
  // Das Maul sitzt am Ende des Sacks: ein dunkler Ring, beim Spucken weit offen.
  const mouth = point(center, angle, sac.length - 0.6);
  const gape = pose.spurt ? 2.6 : 1 + full * 0.7;
  new Body().dome(mouth, 1.4, gape + 0.9, angle).paint(canvas, () => skin[2] ?? 0, 0.2);
  new Body().dome(point(mouth, angle, 0.6), 0.9, gape, angle).paint(canvas, () => INK, 0);
  paintArm(4);
  if (rescued) paintTuft(canvas, [-8, -5, 8].map((x) => at(body.x + x, body.y - (clinging ? -1 : 5))), t);
  for (const side of [-1, 1]) paintEye(canvas, at(body.x + 2 + side * 3.4, body.y + (clinging ? 1.5 : 0)), pose.eyes, skin[0] ?? 0, pose.danger, glow);

  if (look.wet && !rescued) beast.drip([at(-10, clinging ? 10 : -9), at(0, clinging ? 16 : -8), at(9, clinging ? 11 : -9)], t);
  beast.outline({ ...look, crust: "none" }, BARE, pose.danger, clinging);
  if (pose.danger > 0.2) {
    if (pose.spurt) paintSpurt(glow, mouth, angle, pose.spurt);
    if (pose.glint) beast.glint(point(mouth, angle, 5), pose.glint);
  }
  return beast;
}

/** Drei kurze Strahlen aus dem Maul. Den Rest des Weges fliegt die Spucke selbst. */
function paintSpurt(glow: Beast["danger"], mouth: Vec2, angle: number, amount: number): void {
  for (const [spread, reach] of [[-0.42, 8], [0, 12], [0.42, 8]] as const) {
    const [from, to] = [point(mouth, angle + spread, 2.5), point(mouth, angle + spread, 2.5 + reach * amount)];
    glow.line(from.x, from.y, to.x, to.y, DANGER, spread === 0 ? 2 : 1);
  }
}
