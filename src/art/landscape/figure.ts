import type { PixelImage, PlayerLook, PlayerPose, SwimGaze, SwimHeading, Vec2 } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { Canvas, mix } from "../stilprobe/pixels";
import { Silhouette } from "../stilprobe/life";
import { HULL_PLATE } from "../boss/trophies";
import { BUCKET, carried, type Held, paintHeld } from "../combat/gear";
import { dressArm, dressHips, dressLeg, type Limb, outfitOf, paintCap, paintDrips, trimChest, trimLeg } from "./clothes";
import { hasSeaBag, packSack, paintBeltLantern, type Sack, trimSack } from "./carry";
import { headShift, paintMask } from "./gaze";

/** Licht auf der Kante, damit man die Figur bei jedem Licht sieht. Links und rechts gleich, weil die Engine spiegelt. */
export const RIM = 0xfaf0d6;
/** So hell, dass davon auch hinter der Nacht genug übrig bleibt. */
export const WET_RIM = 0xd8faec;
/** Ein Farbakzent je Spielerplatz. Der Schal ist der Farbfleck, an dem man sich selbst immer findet. */
const ACCENTS = [0xffb347, 0x7fd6c2, 0xe07a8b, 0xc7b8ff] as const;
const TURN = 2 * Math.PI;

export const scarfOf = ({ slot }: PlayerLook) => {
  const main = ACCENTS[slot % ACCENTS.length] ?? ACCENTS[0];
  return { light: mix(main, 0xfff3c8, 0.45), main, dark: mix(main, 0x7a3520, 0.42) };
};
type Scarf = ReturnType<typeof scarfOf>;

/**
 * Der Schal: vom Nacken weg nach hinten, die Welle läuft mit `phase` hindurch. Hängt er, schwingt er seitlich. `bend` biegt
 * ihn in der Mitte aus der Geraden.
 */
export function paintScarf(canvas: Canvas, { light, main, dark }: Scarf, neck: Vec2, reach: Vec2, length: number, phase: number, swing: number, bend?: Vec2): void {
  const hang = Math.min(1, Math.abs(reach.y) / Math.hypot(reach.x, reach.y));
  // Gebogen liegen die Punkte weiter auseinander. Halbe Schritte lassen keine Lücke.
  for (let i = 0; i < length; i += bend ? 0.5 : 1) {
    const along = i / length;
    const wave = Math.sin(i / 3 - phase * TURN) * swing * along;
    const bow = 4 * along * (1 - along);
    const x = Math.round(neck.x + reach.x * along + wave * hang + (bend?.x ?? 0) * bow);
    const y = Math.round(neck.y + reach.y * along + wave * (1 - hang) + (bend?.y ?? 0) * bow);
    const width = i > length - 3 ? 1 + (Math.floor(i) % 2) * 2 : 3;
    for (let w = 0; w < width; w++) canvas.set(x, y + w, w === 0 ? light : w === width - 1 ? dark : main);
  }
}

const HEAD = ["..iiii..", ".iiiiiii", "iiiiiiii", "iiiiiiii", "iiiiiiii", "iiiiiiii", ".iiiiii.", "..iiii.."];
/** Mit Tornister. Blick nach rechts. */
const TORSO = ["...iiiiii.", ".iiiiiiiii", "iiiiiiiiii", "iiiiiiiiii", "iiiiiiiiii", "iiiiiiiii.", "iii.iiiii.", ".i.iiiiii."];

export interface Stance {
  /** Um so viel sinkt der Körper ein. */
  readonly bob?: number;
  /** Beugt den Oberkörper nach vorn. */
  readonly lean?: number;
  /** Knie und Fuß je Bein, von der Hüfte aus gemessen. */
  readonly legs: readonly (readonly [Vec2, Vec2])[];
  /** Ellbogen und Hand je Arm, von der Schulter aus. */
  readonly arms: readonly (readonly [Vec2, Vec2])[];
  readonly scarf: Vec2;
  readonly phase: number;
  /** In der vorderen Hand, also in der ersten aus `arms`. */
  readonly held?: Held;
  /** Fehlt er, schaut sie nach vorn und die Maske sitzt auf der Stirn. */
  readonly gaze?: SwimGaze;
}

export const at = (x: number, y: number): Vec2 => ({ x, y });
const WIDTH = 48;
const HEIGHT = 34;
/** Mit etwas in der Hand ragt die Figur weit über sich hinaus. */
export const ARMED = { width: 136, height: 72 } as const;

/** Beide Hände am Hals, die Ellbogen stehen ab. */
const CLUTCHING: Stance["arms"] = [[at(5, 1.5), at(2.5, -2.5)], [at(-4.5, 2), at(1, -2)]];

/** Füße mittig auf der Unterkante, Trefferfläche 12 × 28 Bildpunkte. Der Schal darf darüber hinauswehen. */
export function drawStanding({ bob = 0, lean = 0, legs, arms, scarf, phase, held, gaze }: Stance, look: PlayerLook, rim: number, paint: { readonly before?: (canvas: Canvas) => void; readonly after?: (canvas: Canvas) => void } = {}): PixelImage {
  const { width, height } = held || paint.before || paint.after ? ARMED : { width: WIDTH, height: HEIGHT };
  const canvas = new Canvas(width, height, -width / 2, -height);
  paint.before?.(canvas);
  const top = -28 + bob;
  const hip = at(0, top + 18);
  const shoulder = at(lean, top + 11);
  const hand = arms[0]?.[1] ?? at(0, 0);
  // Ohne Luft lässt sie los: Beide Hände sind am Hals.
  const isStowed = held?.isStowed || look.breathless;
  if (held && isStowed) {
    // Der Eimer hängt am Tornister, alles andere steckt quer darin.
    if (held.item === BUCKET) paintHeld(canvas, { ...held, angle: 0.1, behind: 2 }, at(-9, top + 11));
    else if (held.item === HULL_PLATE) paintHeld(canvas, { ...held, angle: Math.PI }, at(-3, top + 13));
    else paintHeld(canvas, { ...held, angle: held.isStowed ? held.angle : -1.15, behind: Math.max(held.behind, held.isStowed ? 0 : 16) }, at(-3, top + 13), look);
  }
  const figure = new Silhouette();
  const isInWater = rim === WET_RIM;
  const outfit = outfitOf(look, isInWater);
  // Der Sack hängt an der Schulter und geht mit ihr mit.
  const sack: Sack | null = hasSeaBag(look) ? { neck: at(Math.round(lean) - 6, top + 9), foot: at(Math.round(lean * 0.5) - 7, top + 16) } : null;
  const limbs = legs.map(([knee, foot]): Limb => ({ hip, knee: at(hip.x + knee.x, hip.y + knee.y), foot: at(hip.x + foot.x, hip.y + foot.y), toes: at(2.2, 0) }));
  for (const [i, limb] of limbs.entries()) {
    const { knee: k, foot: f } = limb;
    figure.limb(hip, k, 2, 1.6);
    figure.limb(k, f, 1.6, 1.1);
    figure.limb(f, at(f.x + 1.6, f.y), 1, 0.9);
    dressLeg(figure, limb, outfit, i === 0);
  }
  figure.stamp(-4 + Math.round(lean * 1.3), top, HEAD);
  for (const [i, row] of TORSO.entries()) {
    const left = -6 + Math.round(lean * (1 - i / TORSO.length));
    figure.stamp(left, top + 9 + i, [row], outfit.chest);
    // Der Tornister sitzt über der Jacke.
    if (!sack) figure.stamp(left, top + 9 + i, [row.slice(0, 3)]);
  }
  if (sack) packSack(figure, sack, look, isInWater);
  figure.stamp(-3 + Math.round(lean), top + 8, ["iiiiii"]);
  figure.limb(at(-0.5, top + 14), hip, 3.4, 2.8);
  dressHips(figure, hip, at(0, 1), outfit);
  figure.drawRimmed(canvas, INK, rim);
  limbs.forEach((limb, i) => trimLeg(canvas, limb, outfit, i === 0));
  trimChest(canvas, at(Math.round(lean) + 1, top + 10), at(1, top + 17), outfit);
  if (sack) trimSack(canvas, sack, look, isInWater);
  paintBeltLantern(canvas, at(hip.x - 1, hip.y - 1), look);
  // Arme liegen vor dem Körper. Ohne eigene Kante gingen sie darin verloren.
  const drawArm = ([elbow, wrist]: Stance["arms"][number]) => {
    const arm = new Silhouette();
    const [e, h] = [at(shoulder.x + elbow.x, shoulder.y + elbow.y), at(shoulder.x + wrist.x, shoulder.y + wrist.y)];
    arm.limb(shoulder, e, 1.4, 1.2);
    arm.limb(e, h, 1.2, 0.9);
    dressArm(arm, shoulder, e, h, outfit);
    arm.drawRimmed(canvas, INK, mix(INK, rim, 0.7));
  };
  if (held && !isStowed) paintHeld(canvas, held, at(shoulder.x + hand.x, shoulder.y + hand.y), look);
  if (!look.breathless) arms.forEach(drawArm);
  const colors = scarfOf(look);
  const neck = at(Math.round(lean) - 3, top + 7);
  // Weht er nach vorn, beginnt er an der Kehle.
  paintScarf(canvas, colors, scarf.x > 9 ? at(neck.x + 6, neck.y) : neck, scarf, Math.ceil(Math.hypot(scarf.x, scarf.y)) + 1, phase, 2.2);
  canvas.sprite(neck.x, neck.y, [".hhhhhh.", "aaaaaaaa", ".rrrrrr."], { h: colors.light, a: colors.main, r: colors.dark });
  // Die Hände liegen über dem Schal, sonst sähe man den Griff nicht.
  if (look.breathless) CLUTCHING.forEach(drawArm);
  if (gaze) paintMask(canvas, gaze, at(Math.round(lean * 1.3), top + 3.5), 0x2f4c55, rim);
  else canvas.sprite(Math.round(lean * 1.3), top + 1, [".ssr", "sghr", ".gg."], { g: 0x82c9b5, h: 0xe8fbe4, s: 0x2f4c55, r: rim });
  paintCap(canvas, at(Math.round(lean * 1.3), top + 4), at(1, 0), at(0, -1), outfit, rim, gaze);
  paintDrips(canvas, look, [at(-4, hip.y + 3), at(Math.round(shoulder.x + (arms[0]?.[0].x ?? 0)), shoulder.y + 6), at(3, hip.y + 3)], phase);
  paint.after?.(canvas);
  return canvas.toImage();
}

const swing = (phase: number, offset = 0) => Math.sin((phase + offset) * TURN);
const cycle = (frames: number, paint: (phase: number) => PixelImage) => Array.from({ length: frames }, (_, i) => paint(i / frames));

/** Ein Bein im Lauf: hinten abgestoßen, vorn gebeugt durchgezogen. */
function runningLeg(phase: number): readonly [Vec2, Vec2] {
  const forward = Math.cos(phase * TURN);
  const lift = Math.max(0, swing(phase, 0.5));
  return [at(forward * 3.6 + lift * 2, 4.6 - lift * 0.8), at(forward * 6.5 - lift * 2.5, 9 - lift * 4.5)];
}

/** Ein Bein rückwärts: Vorn hebt sie das Knie, setzt die Zehen weit hinten auf und zieht den Körper darüber. */
export function backwardLeg(phase: number): readonly [Vec2, Vec2] {
  const forward = -Math.cos(phase * TURN);
  const lift = Math.max(0, swing(phase, 0.5));
  return [at(forward * 2.6 + 1 + lift * 2.6, 4.6 - lift * 1.2), at(forward * 6.5 + lift * 1.5, 9 - lift * 3.6)];
}

/** Weht nach vorn: Der Schal zeigt, wohin sie geht, der Blick, worauf sie achtet. */
const BACKWARD_SCARF = at(14, 2);

export function drawFigure(pose: PlayerPose, look: PlayerLook): readonly PixelImage[] {
  /** Nimmt in die Hand, was sie hält. Ohne etwas bleibt alles, wie es ist. */
  const armed = (stance: Stance, phase: number): Stance => {
    const carry = carried(look.holds, pose, phase, look.backward);
    return carry ? { ...stance, held: carry.held, arms: carry.arm ? [carry.arm] : stance.arms } : stance;
  };
  switch (pose) {
    case "idle":
      // Zwei Sekunden für einen Atemzug, der Schal weht dabei zweimal durch.
      return cycle(16, (phase) =>
        drawStanding(
          armed(
            {
              bob: swing(phase) > 0.3 ? 1 : 0,
              legs: [[at(-2, 4), at(-3, 9)], [at(2, 4), at(2, 9)]],
              arms: [[at(1, 4), at(3, 7)]],
              scarf: at(-7, 11),
              phase: phase * 2,
            },
            phase,
          ),
          look,
          RIM,
        ),
      );
    case "run":
      if (look.backward) {
        return cycle(4, (phase) =>
          drawStanding(
            armed(
              {
                bob: phase % 0.5 === 0 ? 2 : 1,
                lean: -1,
                legs: [backwardLeg(phase), backwardLeg(phase + 0.5)],
                // Die Hände bleiben vorn, sie weicht zurück und läuft nicht davon.
                arms: [[at(3, 3), at(6, 1 + swing(phase))], [at(-3, 3.5), at(-5, 6)]],
                scarf: BACKWARD_SCARF,
                phase,
              },
              phase,
            ),
            look,
            RIM,
          ),
        );
      }
      return cycle(4, (phase) =>
        drawStanding(
          armed(
            {
              bob: phase % 0.5 === 0 ? 1 : 0,
              lean: 2,
              legs: [runningLeg(phase), runningLeg(phase + 0.5)],
              arms: [[at(-Math.cos(phase * TURN) * 3, 3.5), at(-Math.cos(phase * TURN) * 4 + 3, 5)]],
              scarf: at(-17, -1),
              phase,
            },
            phase,
          ),
          look,
          RIM,
        ),
      );
    case "jump":
      return cycle(4, (phase) =>
        drawStanding(
          armed(
            look.backward
              ? { lean: -1, legs: [[at(-3, 3), at(-7, 6)], [at(3, 4), at(4, 9)]], arms: [[at(4, 1), at(7, -2)]], scarf: at(11, 8), phase }
              : { lean: 1, legs: [[at(-1, 5), at(-4, 9)], [at(4, 3), at(2, 7)]], arms: [[at(3, -2), at(6, -5)]], scarf: at(-11, 9), phase },
            phase,
          ),
          look,
          RIM,
        ),
      );
    case "fall":
      return cycle(4, (phase) =>
        drawStanding(
          armed({ legs: [[at(-3, 4), at(-5, 8)], [at(3, 4), at(4, 9)]], arms: [[at(4, -1), at(7, -4)], [at(-4, -1), at(-7, -4)]], scarf: look.backward ? at(10, -7) : at(-9, -10), phase }, phase),
          look,
          RIM,
        ),
      );
    case "climb":
      return cycle(4, (phase) => {
        const reach = swing(phase) * 3;
        return drawStanding(
          armed(
            {
              legs: [[at(3, 3 - reach * 0.6), at(3, 8 - reach)], [at(3, 3 + reach * 0.6), at(2, 8 + Math.min(1, reach))]],
              arms: [[at(4, -1 + reach * 0.5), at(6, -4 + reach)], [at(4, -1 - reach * 0.5), at(6, -4 - reach)]],
              scarf: at(-7, 10),
              phase,
            },
            phase,
          ),
          look,
          RIM,
        );
      });
    case "swim":
      return cycle(8, (phase) => {
        const tread = swing(phase) * 3;
        return drawStanding(
          {
            legs: [[at(2 + tread * 0.4, 4), at(tread, 9)], [at(1 - tread * 0.4, 4), at(-tread, 9)]],
            arms: [[at(4, 1), at(7, -tread * 0.7)], [at(-4, 2), at(-7, tread * 0.7)]],
            scarf: at(-10, -6),
            phase,
            ...(look.gaze && look.gaze !== "front" && { gaze: look.gaze }),
          },
          look,
          WET_RIM,
        );
      });
  }
}

export const TILT: Readonly<Record<SwimHeading, number>> = { level: 0.06, up: -1.05, down: 1.05 };
export const SWIM_SIZE = 64;

/** Die liegende Figur aus der Stilprobe. Bildmitte ist die Mitte der Trefferfläche. */
export function drawSwimmer(heading: SwimHeading, look: PlayerLook): readonly PixelImage[] {
  const angle = TILT[heading];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** Längs der Schwimmrichtung und quer dazu, Bauch nach unten. */
  const turned = (along: number, across: number): Vec2 => at(along * cos - across * sin, along * sin + across * cos);
  const shift = headShift(look.gaze, at(cos, sin), turned(0, -1));
  const head = turned(12.2, -0.8);
  const [skull, brow] = [at(head.x + shift.x, head.y + shift.y), turned(12.5, -0.8)];
  const outfit = outfitOf(look, true);
  const sack: Sack | null = hasSeaBag(look) ? { neck: turned(4.5, -4.5), foot: turned(-4.5, -4.5) } : null;
  return cycle(8, (phase) => {
    const canvas = new Canvas(SWIM_SIZE, SWIM_SIZE, -SWIM_SIZE / 2, -SWIM_SIZE / 2);
    const figure = new Silhouette();
    const limbs: Limb[] = [];
    // Die Beine schlagen gegengleich, die Flossen folgen einen Moment später.
    for (const offset of [0, 0.5]) {
      const [kick, late] = [swing(phase, offset), swing(phase, offset - 0.18)];
      const [knee, foot, toes] = [turned(-11, kick * 2.4), turned(-17, late * 3.6), turned(-22, late * 5.4)];
      figure.limb(turned(-4, 0.5), knee, 2.4, 1.7);
      figure.limb(knee, foot, 1.6, 1.1);
      // Mit Stiefeln schlägt keine Flosse nach.
      if (!outfit.feet) figure.limb(foot, toes, 1.3, 0.8);
      limbs.push({ hip: turned(-4, 0.5), knee, foot, toes: at((toes.x - foot.x) * 0.5, (toes.y - foot.y) * 0.5) });
    }
    limbs.forEach((limb, i) => dressLeg(figure, limb, outfit, i === 1));
    figure.limb(turned(6, 0), turned(-5, 0.5), 3.6, 2.9);
    dressHips(figure, turned(-5, 0.5), at(-cos, -sin), outfit);
    if (outfit.chest) figure.limb(turned(6, 0), turned(1, 0.2), 3.6, 3.5, outfit.chest);
    if (sack) packSack(figure, sack, look, true);
    else figure.limb(turned(4, -3.4), turned(-3, -3), 1.9, 1.7);
    const pull = swing(phase, 0.25);
    if (!look.breathless) {
      figure.limb(turned(6, 1), turned(12, 4 + pull), 1.5, 1.1);
      figure.limb(turned(12, 4 + pull), turned(18, 3 + pull * 1.6), 1.1, 0.9);
      dressArm(figure, turned(6, 1), turned(12, 4 + pull), turned(18, 3 + pull * 1.6), outfit);
    }
    figure.limb(look.gaze ? skull : turned(12, -0.8), look.gaze ? skull : brow, look.gaze ? 3.85 : 3.7, 3.7);
    figure.drawRimmed(canvas, INK, WET_RIM);
    limbs.forEach((limb, i) => trimLeg(canvas, limb, outfit, i === 1));
    trimChest(canvas, turned(7, 1.5), turned(-3, 1.5), outfit);
    if (sack) trimSack(canvas, sack, look, true);
    const belt = turned(-3.5, 2);
    paintBeltLantern(canvas, at(belt.x + swing(phase, 0.4) * 0.8, belt.y), look);

    const colors = scarfOf(look);
    const neck = turned(8, -2.5);
    const end = turned(-15, -8);
    paintScarf(canvas, colors, at(Math.round(neck.x), Math.round(neck.y) - 1), at(end.x - neck.x, end.y - neck.y), 24, phase, 2.6);
    const [upper, lower] = [turned(8.5, -3.5), turned(8.5, 3)];
    canvas.line(Math.round(upper.x), Math.round(upper.y), Math.round(lower.x), Math.round(lower.y), colors.main, 2);
    if (look.breathless) {
      const arm = new Silhouette();
      arm.limb(turned(4, 1.5), turned(7.5, 7 + pull * 0.6), 1.5, 1.2);
      arm.limb(turned(7.5, 7 + pull * 0.6), turned(9.5, 1.5), 1.2, 1.1);
      dressArm(arm, turned(4, 1.5), turned(7.5, 7 + pull * 0.6), turned(9.5, 1.5), outfit);
      arm.drawRimmed(canvas, INK, mix(INK, WET_RIM, 0.85));
    }
    if (look.gaze) {
      paintMask(canvas, look.gaze, skull, 0x16303a, WET_RIM);
      paintCap(canvas, skull, at(cos, sin), turned(0, -1), outfit, WET_RIM, look.gaze);
      return canvas.toImage();
    }
    const eye = turned(14.5, -0.5);
    canvas.sprite(Math.round(eye.x) - 2, Math.round(eye.y) - 2, ["iiir", "ighr", "iggr", "iiir"], { g: 0x82c9b5, h: 0xe8fbe4, i: 0x16303a, r: WET_RIM });
    paintCap(canvas, turned(12.2, -0.4), at(cos, sin), turned(0, -1), outfit, WET_RIM);
    return canvas.toImage();
  });
}
