import type { FigureAction, PixelImage, PlayerLook, PlayerPose, Vec2 } from "../../contracts";
import { at, drawStanding, RIM, type Stance } from "../landscape/figure";
import { type Canvas, smooth } from "../stilprobe/pixels";
import { blendPoint, lerp, TURN } from "./beast";
import { CORD, paintGadget, ROPE_HAND } from "./gadgets";
import { carried, type Held } from "./gear";
import { blend, drawKey, frames, isAirborne, type Key, shoulderOf, STAND, STEP } from "./moves";

/**
 * Was sie mit den Dingen aus Beute tut: hinstellen, aufrichten, abseilen. Die Waffe steckt solange auf dem Rücken, denn für alles
 * hier braucht sie beide Hände.
 */
const bare = ({ holds: _holds, ...look }: PlayerLook): PlayerLook => look;
/** Quer hinter dem Rücken, von der Wand weg und nach unten. Zeigte der Haken nach oben, sähe es aus, als hinge sie an ihm. */
const stowedOf = (look: PlayerLook): Held | null => {
  const carry = carried(look.holds, "climb", 0);
  return carry && { ...carry.held, angle: 2.72, behind: 12 };
};
type Action<Kind extends FigureAction["kind"]> = Extract<FigureAction, { readonly kind: Kind }>;

const HOISTED: Key = { bob: 2, lean: 3, hands: [at(11, -2), at(9, 1)], angle: 0, behind: 0, legs: STEP, scarf: at(-9, 9) };
/** Auf einem Knie, das ganze Gewicht auf beiden Händen. */
const RAMMED: Key = { bob: 9, lean: 7, hands: [at(8, 4), at(4, 5)], angle: 0, behind: 0, legs: [[at(-4, 6), at(-10, 0)], [at(7, 1), at(6, 0)]], scarf: at(-9, -12) };
const RISEN: Key = { bob: 0, lean: 0, hands: [at(5, 4), at(3, 6)], angle: 0, behind: 0, legs: STAND, scarf: at(-7, 11) };

/** Schon das zweite Bild kniet: Dann sitzt das Ding in der Welt, und niemand wartet auf sie. */
export function drawPlacing({ gadget }: Action<"place">, look: PlayerLook, pose: PlayerPose): readonly PixelImage[] {
  const isInAir = isAirborne(pose);
  return frames(6, (t, i) => {
    if (i === 0) {
      return drawKey(HOISTED, null, bare(look), isInAir, t, {
        after: (canvas) => {
          const [shoulder, [hand]] = [shoulderOf(HOISTED), HOISTED.hands];
          paintGadget(canvas, gadget, at(shoulder.x + hand.x, shoulder.y + hand.y));
        },
      });
    }
    return drawKey(i === 1 ? RAMMED : blend(RAMMED, RISEN, smooth(0.3, 0.95, t)), null, bare(look), isInAir, t);
  });
}

/** Gebückt, beide Hände unter der Platte, und dann hoch damit. */
const GRASPING: Key = { bob: 9, lean: 8, hands: [at(8, 6), at(5, 7)], angle: 0, behind: 0, legs: [[at(-4, 5), at(-9, 0)], [at(6, 2), at(4, 0)]], scarf: at(-4, 9) };
const HAULED: Key = { bob: 2, lean: -2, hands: [at(12, -1), at(9, 2)], angle: 0, behind: 0, legs: [[at(-4, 4), at(-7, 0)], [at(5, 3), at(5, 0)]], scarf: at(-13, 8) };
/** Sie schaut weiter nach vorn und angelt ihn mit der Ferse hoch. */
const HEEL_LOW: Key = { bob: 3, lean: 3, hands: [at(8, 1), at(-5, 3)], angle: 0, behind: 0, legs: [[at(-5, 4), at(-12, -1)], [at(4, 3), at(2, 0)]], scarf: at(-9, 10) };
const HEEL_HIGH: Key = { bob: 1, lean: 6, hands: [at(10, -2), at(-7, -2)], angle: 0, behind: 0, legs: [[at(-6, 1), at(-12, -8)], [at(2, 4), at(1, 0)]], scarf: at(-14, 3) };

export function drawRaising({ behind }: Action<"raise">, look: PlayerLook): readonly PixelImage[] {
  const [from, to] = behind ? [HEEL_LOW, HEEL_HIGH] : [GRASPING, HAULED];
  return frames(7, (t, i) => {
    const key = blend(from, to, smooth(0.15, 0.9, t));
    // Er ist schwer: Am Anfang ruckt es.
    return drawKey(i === 1 || i === 3 ? { ...key, bob: key.bob + 1 } : key, null, bare(look), false, t);
  });
}

/** Beide Hände am Stein, der Kopf zwischen den Armen. */
const LEANING: Key = { bob: 4, lean: 5, hands: [at(7.5, 0), at(6, 4)], angle: 0, behind: 0, legs: STEP, scarf: at(-9, 9) };

/** Knie und Fuß beim Gehen: am Boden nach hinten, in der Luft wieder vor. */
const step = (phase: number): readonly [Vec2, Vec2] => {
  const [x, lift] = [-4 + 8 * Math.cos(phase * TURN), 3 * Math.min(0, Math.sin(phase * TURN))];
  return [at(x * 0.5 + 2, 4 + lift * 0.4), at(x, lift)];
};

export function drawPushing({ moving }: Action<"push">, look: PlayerLook): readonly PixelImage[] {
  const stowed = stowedOf(look);
  return frames(8, (t) => {
    const strain = Math.sin(t * 2 * TURN);
    const key: Key = moving ? { ...LEANING, legs: [step(t + 0.5), step(t)], bob: 4 + (strain > 0.5 ? 1 : 0), scarf: at(-14, 3 + strain) } : LEANING;
    return drawKey(key, null, bare(look), false, t, stowed ? { stowed: { ...stowed, angle: 3.5 } } : {});
  });
}

/** Knie und Fuß von der Hüfte aus. An der Wand sitzt sie fast in der Leine. */
const ON_WALL: Stance["legs"] = [[at(4, 1), at(8, 5)], [at(4.5, -4), at(8.5, -1)]];
const PUSHED: Stance["legs"] = [[at(4.5, 3), at(9, 6)], [at(4.5, 0), at(9, 1)]];
const TUCKED: Stance["legs"] = [[at(4, 3), at(2, 8)], [at(5, 0), at(5, 5)]];
const mixLegs = (a: Stance["legs"], b: Stance["legs"], t: number): Stance["legs"] => a.map(([knee, foot], i) => [blendPoint(knee, b[i]?.[0] ?? knee, t), blendPoint(foot, b[i]?.[1] ?? foot, t)] as const);

/** Die Leine läuft durch beide Hände und hängt darunter frei. */
function paintCord(canvas: Canvas, brake: Vec2, sway: number): void {
  const spot = (x: number, y: number, i: number) => {
    canvas.set(x + 1, y, CORD.dark);
    canvas.set(x, y, i % 3 === 0 ? CORD.main : CORD.light);
  };
  const steps = Math.round(brake.y - ROPE_HAND.y);
  for (let i = 0; i <= steps; i++) spot(Math.round(lerp(ROPE_HAND.x, brake.x, (i / steps) ** 1.4)), Math.round(ROPE_HAND.y) + i, i);
  for (let y = Math.round(brake.y) + 1, i = 0; y < 0; y++, i++) spot(Math.round(brake.x + Math.sin(i / 4 + sway) * Math.min(1.6, i / 5)), y, i);
}

export function drawRoping({ moving, wall }: Action<"rope">, look: PlayerLook): readonly PixelImage[] {
  const stowed = stowedOf(look);
  return frames(8, (t) => {
    const wave = Math.sin(t * TURN);
    // Ein Satz je Durchgang: abstoßen, sinken, mit den Füßen wieder an die Wand.
    const flight = moving && wall ? Math.max(0, Math.sin((t - 0.12) * TURN)) : 0;
    const push = moving && wall ? Math.max(0, 1 - Math.abs(t - 0.12) / 0.14) : 0;
    const lean = wall ? -4 - 2 * push - flight : -1 + 0.8 * wave;
    const bob = wall ? Math.round(1 + flight) : 0;
    const shoulder = shoulderOf({ lean, bob });
    const hand = at(ROPE_HAND.x - shoulder.x, ROPE_HAND.y - shoulder.y);
    const brake = at(wall ? 1 : 2, moving ? -10 + wave : -11);
    const low = at(brake.x - shoulder.x, brake.y - shoulder.y);
    const legs = wall
      ? mixLegs(mixLegs(ON_WALL, PUSHED, push), TUCKED, flight)
      : ([[at(2.5, 4), at(0.5 + wave * (moving ? 2 : 1), 9)], [at(3.5, 3), at(3 + wave * (moving ? 1.4 : 0.6), 8)]] as Stance["legs"]);
    return drawStanding(
      {
        bob,
        lean,
        legs,
        arms: [[at(hand.x * 0.45 - 1, hand.y * 0.35 + 1), hand], [at(low.x * 0.3 - 2, low.y * 0.6), low]],
        // Beim Sinken steigt der Schal.
        scarf: moving ? at(-8, -11) : at(-6, 11 + 0.6 * wave),
        phase: moving ? t * 2 : t,
        ...(stowed && { held: stowed }),
      },
      bare(look),
      RIM,
      { before: () => undefined, after: (canvas) => paintCord(canvas, brake, t * TURN) },
    );
  });
}
