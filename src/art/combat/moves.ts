import type { AimDirection, FigureAction, PixelImage, PlayerLook, PlayerPose, Vec2 } from "../../contracts";
import { at, drawStanding, RIM, type Stance } from "../landscape/figure";
import { ALGAE } from "../stilprobe/palette";
import { type Canvas, hash, mix, smooth } from "../stilprobe/pixels";
import { WATER } from "./beast";
import { BUCKET, carried, HAMMER_LENGTH, HARPOON, type Held, paintBowl, SALT_HAMMER } from "./gear";

/**
 * Hammer, Harpune, Eimer und Essen. Jedes Ausholen hat einen eigenen Umriss: der Haken liegt flach zurückgezogen, der Hammer steht
 * über dem Kopf, die Harpune liegt wurfbereit neben dem Ohr, und der andere Arm zeigt aufs Ziel.
 */

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const blendPoint = (a: Vec2, b: Vec2, t: number) => at(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
type Legs = readonly (readonly [Vec2, Vec2])[];

interface Key {
  readonly bob: number;
  readonly lean: number;
  /** Vordere und hintere Hand, von der Schulter aus. */
  readonly hands: readonly [Vec2, Vec2];
  readonly angle: number;
  readonly behind: number;
  /** Knie und Fuß, hinten und vorn. Füße vom Boden aus. */
  readonly legs: Legs;
  readonly scarf: Vec2;
}
const blend = (a: Key, b: Key, t: number): Key => ({
  bob: Math.round(lerp(a.bob, b.bob, t)),
  lean: lerp(a.lean, b.lean, t),
  hands: [blendPoint(a.hands[0], b.hands[0], t), blendPoint(a.hands[1], b.hands[1], t)],
  angle: lerp(a.angle, b.angle, t),
  behind: lerp(a.behind, b.behind, t),
  legs: a.legs.map(([knee, foot], i) => [blendPoint(knee, b.legs[i]?.[0] ?? knee, t), blendPoint(foot, b.legs[i]?.[1] ?? foot, t)] as const),
  scarf: blendPoint(a.scarf, b.scarf, t),
});

const IN_AIR: Legs = [[at(-2, 4), at(-6, -2)], [at(4, 2), at(3, -3)]];
const STAND: Legs = [[at(-3, 4), at(-4, 0)], [at(3, 4), at(3, 0)]];
const WIDE: Legs = [[at(-4, 4), at(-7, 0)], [at(5, 3), at(7, 0)]];
const STEP: Legs = [[at(-6, 4), at(-12, 0)], [at(6, 2), at(9, 0)]];
const RAISED: Legs = [[at(-4, 3), at(-5, 0)], [at(6, 1), at(7, -4)]];

const isAirborne = (pose: PlayerPose) => pose !== "idle" && pose !== "run";
const frames = (count: number, paint: (t: number, index: number) => PixelImage) => Array.from({ length: count }, (_, i) => paint(i / count, i));
const elbow = (hand: Vec2) => at(hand.x * 0.5 - 0.5, hand.y * 0.5 + 2.4);
const shoulderOf = ({ lean, bob }: Pick<Key, "lean" | "bob">) => at(lean, -17 + bob);

/** Die Füße bleiben auf ihrer Höhe, auch wenn der Körper tief geht. */
const grounded = (legs: Legs, bob: number): Legs => legs.map(([knee, foot]) => [at(knee.x, knee.y - bob * 0.4), at(foot.x, 9 - bob + foot.y)] as const);

interface Extras {
  readonly before?: (canvas: Canvas) => void;
  readonly after?: (canvas: Canvas) => void;
  readonly isFull?: boolean;
}
function drawKey({ bob, lean, hands, angle, behind, legs, scarf }: Key, item: Held["item"] | null, look: PlayerLook, isInAir: boolean, phase: number, { isFull, ...paint }: Extras = {}): PixelImage {
  const stance: Stance = {
    bob,
    lean,
    legs: grounded(isInAir ? IN_AIR : legs, bob),
    arms: hands.map((hand) => [elbow(hand), hand] as const),
    scarf,
    phase,
    ...(item !== null && { held: { item, angle, behind, ...(isFull && { isFull }) } }),
  };
  // Eine leere Vorgabe sorgt dafür, dass jedes Bild gleich groß ist, auch wenn die Hand leer ist.
  return drawStanding(stance, look, RIM, { before: () => undefined, ...paint });
}

type Attack = Extract<FigureAction, { readonly kind: "attack" }>;

const SHOULDERED: Key = { bob: 0, lean: 0, hands: [at(6, 1), at(3, 5)], angle: -2.5, behind: 8, legs: STAND, scarf: at(-7, 11) };
/** Über dem Kopf, das Gewicht auf dem hinteren Bein. */
const LIFTED: Key = { bob: 1, lean: -3, hands: [at(0, -11), at(2, -8)], angle: -1.95, behind: 9, legs: WIDE, scarf: at(-3, 11) };
/** Ganz nach hinten durchgebogen, der vordere Fuß in der Luft. */
const HEAVED: Key = { bob: 0, lean: -6, hands: [at(-4, -11), at(-1, -10)], angle: -2.5, behind: 9, legs: RAISED, scarf: at(5, 9) };
const HIT: Key = { bob: 3, lean: 5, hands: [at(11, 1), at(6, 1)], angle: 0, behind: 11, legs: STEP, scarf: at(-16, -8) };
const SLAMMED: Key = { bob: 6, lean: 8, hands: [at(11, 4), at(6, 4)], angle: 0.36, behind: 11, legs: [[at(-6, 4), at(-13, 0)], [at(8, 1), at(9, 0)]], scarf: at(-13, -14) };

const HAMMER_AIM: Readonly<Record<AimDirection, number>> = { up: -0.62, level: 0.1, down: 0.5 };

/** Der Kopf schlägt nie durch den Boden, sondern auf ihn. */
function landed(key: Key, angle: number): Key {
  const hand = shoulderOf(key).y + key.hands[0].y;
  const lowest = Math.asin(Math.min(1, Math.max(0, (-6 - hand) / (HAMMER_LENGTH - key.behind - 4))));
  return { ...key, angle: Math.min(angle, lowest) };
}

/** Der Bogen, den der Kopf durch die Luft zieht: innen dünn, zum Kopf hin dicht. */
function paintSwoosh(canvas: Canvas, key: Key, from: number, to: number, strength: number): void {
  const [shoulder, [hand]] = [shoulderOf(key), key.hands];
  const center = at(shoulder.x + hand.x * 0.4, shoulder.y + hand.y * 0.4);
  const reach = HAMMER_LENGTH - key.behind + Math.hypot(hand.x, hand.y) * 0.6;
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const angle = lerp(from, to, t);
    for (let r = reach - 1 - 11 * t; r <= reach; r += 0.7) {
      const [x, y] = [center.x + Math.cos(angle) * r, center.y + Math.sin(angle) * r];
      if (y < -1) canvas.wash(x, y, RIM, strength * t * t, 6);
    }
  }
}

export function drawHammer({ phase, heavy, aim }: Attack, look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const isInAir = isAirborne(pose);
  const draw = (key: Key, t: number, extras?: Extras) => drawKey(key, SALT_HAMMER, look, isInAir, t, extras);
  const down = heavy ? landed(SLAMMED, 1.2) : landed({ ...HIT, ...(aim === "up" && { bob: 1, lean: 3, hands: [at(10, -5), at(6, -2)] as const }), ...(aim === "down" && { bob: 4, hands: [at(11, 3), at(6, 3)] as const }) }, HAMMER_AIM[aim]);
  switch (phase) {
    case "windup":
      // Ein leichter Schlag bricht nach gut der Hälfte ab. Bis dahin steht der Hammer über dem Kopf.
      return frames(9, (t, i) => {
        const key = t < 0.45 ? blend(SHOULDERED, LIFTED, smooth(-0.05, 0.42, t)) : blend(LIFTED, HEAVED, smooth(0.55, 0.85, t));
        // Ganz oben zittert er unter dem Gewicht.
        return draw(t > 0.75 ? { ...key, angle: key.angle + (i % 2 === 0 ? 0.05 : -0.05) } : key, t);
      });
    case "strike": {
      // Schon das erste Bild ist der Treffer, denn genau dieses steht beim Anhalten still. Den Weg dorthin zeigt der Bogen.
      const from = Math.max(heavy ? HEAVED.angle : LIFTED.angle, down.angle - (heavy ? 2.4 : 1.9));
      return frames(heavy ? 4 : 3, (t) => draw(down, t, { before: (canvas) => paintSwoosh(canvas, down, from, down.angle - 0.1, 1 - t * 0.8) }));
    }
    case "recover":
      // Er bleibt liegen, dann stemmt sie ihn über den Kopf zurück auf die Schulter.
      return frames(8, (t) => draw(t < 0.32 ? { ...down, bob: down.bob - (t > 0.1 ? 1 : 0) } : blend(down, SHOULDERED, smooth(0.28, 0.92, t)), t));
  }
}

const HARPOON_AIM: Readonly<Record<AimDirection, number>> = { up: -0.72, level: -0.02, down: 0.55 };

export function drawHarpoon({ phase, heavy, aim }: Attack, look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const isInAir = isAirborne(pose);
  const angle = HARPOON_AIM[aim];
  /** Vom Ohr aus in Zielrichtung. */
  const reach = (far: number, lift = 0) => at(Math.cos(angle) * far, Math.sin(angle) * far + lift);
  const upright: Key = { bob: 0, lean: 0, hands: [at(8, 3), at(3, 6)], angle: -1.5, behind: 13, legs: STAND, scarf: at(-7, 11) };
  const cocked: Key = { bob: 1, lean: -3, hands: [at(-5, -6), reach(11, 0)], angle, behind: 17, legs: WIDE, scarf: at(-6, 10) };
  const drawn: Key = { ...cocked, bob: 2, lean: -6, hands: [at(-8, -5), reach(12, 0)], behind: 15, legs: RAISED, scarf: at(4, 9) };
  const thrown: Key = { bob: 3, lean: heavy ? 8 : 6, hands: [reach(12, -1), at(-6, 4)], angle, behind: 17, legs: STEP, scarf: at(-19, -4) };
  /** Sie steht breit und hält die Leine mit beiden Händen. */
  const holding: Key = { bob: 2, lean: heavy ? -4 : 0, hands: [at(9, 1), at(4, 3)], angle, behind: 17, legs: WIDE, scarf: at(-9, 8) };
  const draw = (key: Key, t: number, item: Held["item"] | null, extras?: Extras) => drawKey(key, item, look, isInAir, t, extras);
  switch (phase) {
    case "windup":
      return frames(8, (t, i) => {
        const key = t < 0.4 ? blend(upright, cocked, smooth(-0.1, 0.3, t)) : blend(cocked, drawn, smooth(0.4, 0.75, t));
        return draw(t > 0.7 ? { ...key, hands: [at(key.hands[0].x + (i % 2) * 0.8, key.hands[0].y), key.hands[1]] } : key, t, HARPOON);
      });
    case "strike":
      return frames(5, (t, i) =>
        i < 2
          ? draw(thrown, t, null, {
              before: (canvas) => {
                const hand = shoulderOf(thrown);
                for (const [across, length, strength] of [[-2, 20, 0.4], [0, 34, 0.8], [2, 24, 0.5]] as const) {
                  for (let far = 0; far < length; far++) {
                    const [x, y] = [hand.x + thrown.hands[0].x + Math.cos(angle) * (far + 2) - Math.sin(angle) * across, hand.y + thrown.hands[0].y + Math.sin(angle) * (far + 2) + Math.cos(angle) * across];
                    if (y < -1) canvas.wash(x, y, RIM, strength * (1 - far / length) * (i === 0 ? 1 : 0.5), 6);
                  }
                }
              },
            })
          : draw(blend(thrown, holding, smooth(0.2, 0.8, t)), t, null),
      );
    case "recover":
      // Sie fängt sie auf, der Schwung drückt die Hand nach hinten.
      return frames(5, (t) => draw(t < 0.3 ? { ...holding, lean: -4, hands: [at(3, 0), at(8, 1)] } : blend({ ...holding, hands: [at(3, 0), at(8, 1)] }, upright, smooth(0.25, 0.85, t)), t, HARPOON));
  }
}

const HANGING: Key = { bob: 0, lean: 0, hands: [at(7, 3), at(2, 6)], angle: 0, behind: 3, legs: STAND, scarf: at(-7, 11) };
/** Mit beiden Händen am Boden gefasst, weit nach hinten geschwungen. */
const SWUNG: Key = { bob: 2, lean: -5, hands: [at(-9, 1), at(-3, 3)], angle: -0.75, behind: -5, legs: RAISED, scarf: at(4, 9) };
const TOSSED: Key = { bob: 3, lean: 6, hands: [at(13, -1), at(9, 2)], angle: 1.75, behind: -5, legs: STEP, scarf: at(-18, -4) };

export function drawPouring({ phase, aim }: Extract<FigureAction, { readonly kind: "pour" }>, look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const isInAir = isAirborne(pose);
  const lift = { up: -0.5, level: 0, down: 0.45 }[aim];
  const tossed: Key = { ...TOSSED, angle: TOSSED.angle + lift, hands: [at(13, -1 + lift * 8), at(9, 2 + lift * 6)] };
  if (phase === "windup") return frames(5, (t) => drawKey(blend(HANGING, SWUNG, smooth(-0.25, 0.6, t)), BUCKET, look, isInAir, t, { isFull: true }));
  return frames(6, (t, i) =>
    drawKey(t < 0.35 ? tossed : blend(tossed, HANGING, smooth(0.3, 0.9, t)), BUCKET, look, isInAir, t, {
      after: (canvas) => {
        if (i < 3) paintGush(canvas, tossed, lift - 0.15, i);
      },
    }),
  );
}

/** Der erste Schwall am Eimer. Weiter draußen übernimmt das Wasser der Engine. */
function paintGush(canvas: Canvas, key: Key, angle: number, step: number): void {
  const shoulder = shoulderOf(key);
  const mouth = at(shoulder.x + key.hands[0].x + 5, shoulder.y + key.hands[0].y);
  for (let i = 0; i < 46; i++) {
    const [far, across] = [(hash(i, 0, 951) * 18 + 2) * (1 + step * 0.35), (hash(i, 1, 951) - 0.5) * (5 + step * 5)];
    if (step === 2 && i % 3 !== 0) continue;
    const [x, y] = [mouth.x + Math.cos(angle) * far - Math.sin(angle) * across, mouth.y + Math.sin(angle) * far + Math.cos(angle) * across + (far * far) / 160];
    if (y > -2) continue;
    canvas.rect(Math.round(x), Math.round(y), step === 0 ? 3 : 2, 2, i % 4 === 0 ? WATER.light : i % 3 === 0 ? WATER.dark : WATER.main);
  }
}

/** Sie kniet sich hin, taucht den Eimer ein und hebt ihn voll wieder hoch. */
export function drawFilling(look: PlayerLook): readonly PixelImage[] {
  const dipped: Key = { bob: 9, lean: 6, hands: [at(11, 5), at(5, 5)], angle: 1.25, behind: 1, legs: [[at(-5, 5), at(-9, 0)], [at(7, 1), at(6, 0)]], scarf: at(-6, 8) };
  return frames(8, (t) => {
    const isFull = t >= 0.5;
    const key = t < 0.5 ? blend(HANGING, dipped, smooth(-0.1, 0.3, t)) : blend({ ...dipped, angle: 0.3, hands: [at(11, 2), at(5, 4)] }, HANGING, smooth(0.55, 1, t));
    return drawKey(key, BUCKET, look, false, t, {
      isFull,
      after: (canvas) => {
        if (t < 0.2 || t > 0.7) return;
        const x = key.lean + key.hands[0].x + 4;
        for (const [dx, up] of [[-7, 3], [-3, 6], [2, 7], [6, 4]] as const) canvas.rect(Math.round(x + dx * (0.6 + t)), Math.round(-3 - up * Math.sin(t * Math.PI)), 1, 2, WATER.light);
      },
    });
  });
}

/** Auf der Leiter: Ein Knie ist angezogen, die hintere Hand hält sich am Holm fest. Der Oberkörper hängt ein wenig hinaus. */
const ON_LADDER = { legs: [[at(3, 4.5), at(2, 9)], [at(4, 1.5), at(3, 5)]] as Legs, grip: [at(-6, -1), at(-6.5, -7)] as const };

/** Zwei Löffel gibt es nicht: Sie hebt die Schale, trinkt sie aus und wischt sich den Mund. Dabei kann sie langsam gehen. */
export function drawEating(look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const { holds: _held, ...bare } = look;
  const isClimbing = pose === "climb";
  const isInAir = isAirborne(pose) && !isClimbing;
  // Was sie sonst trägt, steckt beim Klettern im Tornister und bleibt dort.
  const stowed = isClimbing ? carried(look.holds, pose, 0)?.held : undefined;
  return frames(12, (t) => {
    const raised = smooth(0.08, 0.25, t) - smooth(0.76, 0.9, t);
    const gulp = raised > 0.9 ? Math.max(0, Math.sin(t * Math.PI * 9)) : 0;
    const isDone = t > 0.8;
    const lean = -1.5 * raised;
    const bob = pose === "run" && Math.sin(t * 8 * Math.PI) > 0.4 ? 1 : 0;
    const bowl = blendPoint(at(7, 3), at(6.5, -5.5 - gulp), raised);
    const wipe = isDone ? smooth(0.8, 0.88, t) - smooth(0.93, 1, t) : 0;
    const legs: Legs = pose === "run" ? [0, 0.5].map((offset) => {
      const step = (look.backward ? -1 : 1) * (t * 2 + offset) * 2 * Math.PI;
      const [forward, up] = [Math.cos(step), Math.max(0, -Math.sin(step))];
      return [at(forward * 1.8 + up, 4.4), at(forward * 3.6, -up * 2)] as const;
    }) : [[at(-2, 4), at(-3, 0)], [at(2, 4), at(2, 0)]];
    const free = blendPoint(at(4, 5), at(5, -4), Math.max(raised, wipe));
    return drawStanding({ bob, lean, legs: isClimbing ? ON_LADDER.legs : grounded(isInAir ? IN_AIR : legs, bob), arms: [isClimbing ? ON_LADDER.grip : [elbow(free), free], [elbow(bowl), bowl]], ...(stowed && { held: stowed }), scarf: look.backward && pose === "run" ? at(8, 10) : at(-7, 11), phase: t * 2 }, bare, RIM, {
      after: (canvas) => {
        const shoulder = shoulderOf({ lean, bob });
        const spot = at(shoulder.x + bowl.x + 2, shoulder.y + bowl.y - 1);
        paintBowl(canvas, spot, -0.7 * raised, 1 - smooth(0.25, 0.75, t));
        if (t < 0.25) for (const [i, dx] of [-2, 1].entries()) canvas.wash(spot.x + dx + Math.sin(t * 20 + i * 2), spot.y - 4 - i * 2 - t * 10, mix(ALGAE[5] ?? 0, 0xffffff, 0.4), 0.7);
      },
    });
  });
}
