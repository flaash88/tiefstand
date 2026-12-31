import { at, blendPoint, lerp, SALT, TURN } from "../combat/beast";
import { ALGAE, DRY_LIME, INK, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { bareAt, type BareState } from "./bare";
import { blendClaw } from "./limbs";

/**
 * Wie es nach dem Kampf weitergeht. Zwei Wege, und keiner davon ist ein Triumph: Auf dem einen wird es still, auf dem anderen
 * bekommt er ein Haus, das ihm nicht passt und das ihm trotzdem gefällt.
 */

/** `gone`: Er schläft ein und wird zu Kalk, das letzte Bild bleibt. `house`: Steg für Steg legt sich das Haus auf ihn. `home`, `home-walk`: damit unterwegs. */
export const ENDING_FRAMES = { gone: 40, house: 18, home: 20, "home-walk": 16 } as const;
export type EndingPose = keyof typeof ENDING_FRAMES;

// ---- Der eine Weg ----

/** So liegt er zuletzt da: die Schere abgelegt, nicht ausgestreckt. */
const LAID: BareState = {
  body: at(0, -8.5),
  claw: { elbow: at(11, 2), wrist: at(17, 5), angle: 0.02, open: 0.05 },
  small: { elbow: at(6, 3), wrist: at(10, 5), angle: 0.3, open: 0 },
  feet: [at(-8, 0), at(16, 0), at(-18, 0), at(9, 0)],
  face: { out: 1, stalk: 4, lean: 0.5, gaze: at(0, 0.4), mood: "shut", feelers: 0 },
  curl: 0.7,
  danger: 0,
};

export function goneAt(t: number): BareState {
  const before = bareAt("bare-cower", 0);
  const down = smooth(0.04, 0.34, t);
  return {
    ...LAID,
    body: blendPoint(before.body, LAID.body, down),
    claw: blendClaw(before.claw, LAID.claw, smooth(0.04, 0.28, t)),
    small: blendClaw(before.small, LAID.small, down),
    feet: before.feet.map((foot, i) => blendPoint(foot, LAID.feet[i] ?? foot, down)),
    curl: lerp(before.curl, LAID.curl, down),
    // Er schaut einen noch einmal an. Dann nicht mehr.
    face: { ...LAID.face, stalk: lerp(before.face.stalk, LAID.face.stalk, down), lean: lerp(before.face.lean, LAID.face.lean, down), gaze: at(0.8, 0.1), mood: t < 0.2 ? "calm" : t < 0.27 ? "tired" : "shut" },
  };
}

/** Kalk, wie er auf seinem Rücken lag. */
const CHALK: Ramp = DRY_LIME.map((color, i) => mix(color, SALT[Math.min(4, i)] ?? 0, 0.35));
/** Halbe Breite und Höhe des Häufchens, das bleibt. */
const HEAP = { x: 2, width: 34, height: 7 } as const;
const heapAt = (x: number) => {
  const share = (x - HEAP.x) / HEAP.width;
  return Math.abs(share) >= 1 ? 0 : HEAP.height * (1 - share * share) * (0.55 + 0.75 * noise(x / 6 + 30, 4.5, 987));
};

/** Die Farbe weicht aus ihm, von den Beinen her, dann rieselt er zusammen. Übrig bleibt ein Häufchen Kalk. */
export function turnToChalk(canvas: Canvas, t: number): void {
  const image = canvas.toImage();
  const { width, left, top } = canvas;
  const pale = smooth(0.24, 0.6, t) * 1.5;
  const loose = smooth(0.52, 0.94, t);
  if (pale === 0) return;
  const made = new Canvas(width, canvas.height, left, top);
  canvas.each((x, y) => {
    const i = ((y - top) * width + (x - left)) * 4;
    if ((image.data[i + 3] ?? 0) < 255) return;
    const color = ((image.data[i] ?? 0) << 16) | ((image.data[i + 1] ?? 0) << 8) | (image.data[i + 2] ?? 0);
    // Er wird von unten nach oben blass und zerfällt von oben nach unten.
    const reach = pale - (-y / 34) * 0.5;
    const isPale = noise(x / 5 + 50, y / 5 + 50, 985) * 0.5 + 0.2 < reach;
    const crumbles = noise(x / 4 + 50, y / 3 + 50, 986) * 0.42 + clamp(1 + y / 34) * 0.62;
    const light = ((color >> 16) * 0.35 + ((color >> 8) & 255) * 0.45 + (color & 255) * 0.2) / 255;
    const turned = isPale && color !== INK ? pick(CHALK, 0.18 + light * 0.92, x, y, 0.25) : color;
    if (loose <= crumbles) made.set(x, y, turned);
  });
  const grown = smooth(0.56, 0.95, t);
  for (let x = Math.ceil(HEAP.x - HEAP.width); x < HEAP.x + HEAP.width; x++) {
    const height = Math.round(heapAt(x) * grown);
    for (let up = 1; up <= height; up++) {
      const slope = heapAt(x + 2) - heapAt(x - 2);
      made.set(x, -up, pick(CHALK, 0.42 + up / 16 + slope * 0.07 + (up === height ? 0.12 : 0) + (hash(x, up, 989) - 0.5) * 0.16, x, -up, 0.3));
    }
  }
  canvas.copyFrom(made);
}

/** Was dabei herunterrieselt. Es fällt langsam und gerade, und am Ende ist die Luft wieder klar. */
export function paintSifting(canvas: Canvas, t: number): void {
  for (let i = 0; i < 90; i++) {
    const start = 0.5 + 0.34 * hash(i, 0, 988);
    const age = (t - start) / 0.14;
    if (age <= 0 || age >= 1) continue;
    const from = -8 - 20 * hash(i, 2, 988);
    canvas.set(lerp(-32, 36, hash(i, 1, 988)), lerp(from, -1, age * age), CHALK[4 + (i % 3)] ?? 0);
  }
}

// ---- Der andere Weg ----

/** So viele Stege braucht das Haus, siehe `content/bosse.json`. */
const PLANKS = 6;
/** So lange dauert `house`, und in diesem Takt legen sie sich auf. Beides passt zum Klang `boss-house`. */
const HOUSE_SECONDS = 1.3;
const BEAT_SECONDS = 0.13;
/** Hinten und vorn am Haus, gemessen von seinem Leib, die Unterkante und wie hoch ein Steg ist. */
const HOUSE = { back: -49, front: 7, low: 7, rise: 6 } as const;
/** Die Stege aus dem Hafen, frisch gesägt und schon wieder grau. */
const PLANK: Ramp = WOOD.map((color, i) => mix(color, 0xc2b8a4, 0.1 + 0.06 * i));
/** Von unten nach oben: Einzug hinten und vorn, und wie schief der Steg liegt. Er hat sie sich selbst zurechtgerückt, das sieht man. */
const LAYERS = [[1, 9, 0.015], [0, 5, -0.03], [4, 1, 0.03], [8, -3, -0.045], [15, 3, 0.05], [22, 12, -0.1]] as const;

export interface HomeState extends BareState {
  /** So viele Stege liegen schon. */
  readonly planks: number;
  /** So viele Bildpunkte über seinem Platz ist der letzte noch. */
  readonly drop: number;
}

export function homeAt(pose: Exclude<EndingPose, "gone">, t: number): HomeState {
  if (pose === "home") {
    // Er atmet, schaut nach, ob es noch da ist, und ist zufrieden.
    const calm = bareAt("bare-calm", t);
    const breath = 0.5 - 0.5 * Math.cos(t * TURN);
    const isLooking = t > 0.3 && t < 0.55;
    const face = { ...calm.face, stalk: 11, lean: isLooking ? -0.35 : 0.2, gaze: isLooking ? at(-1, -0.2) : at(0.7, 0.1), mood: t > 0.78 && t < 0.88 ? ("shut" as const) : ("calm" as const), feelers: 0.8 };
    return { ...calm, body: at(3, -17 - breath * 1.2), planks: PLANKS, drop: 0, curl: 0.55, face };
  }
  const seconds = t * HOUSE_SECONDS;
  const isBuilding = pose === "house";
  // Beim Auflegen tritt er unter der Last von einem Bein aufs andere. Geht er schon los, passt das zum Weg.
  const walking = bareAt("bare-wade", isBuilding ? seconds % 1 : t);
  const bob = Math.sin((isBuilding ? seconds : t) * TURN * 2);
  const face = { ...walking.face, stalk: 11, lean: 0.15, feelers: 0.8, gaze: at(0.9, 0), mood: "calm" as const };
  const home: HomeState = { ...walking, body: at(3, -17 + bob * 0.8), curl: 0.55, face, planks: PLANKS, drop: 0 };
  if (!isBuilding) return home;
  const laid = Math.min(PLANKS, Math.floor(seconds / BEAT_SECONDS) + 1);
  const falling = laid === PLANKS && seconds >= PLANKS * BEAT_SECONDS ? 0 : 1 - (seconds / BEAT_SECONDS - laid + 1);
  const press = 1.6 * (1 - falling) * smooth(PLANKS * BEAT_SECONDS + 0.1, PLANKS * BEAT_SECONDS, seconds);
  const before = bareAt("bare-cower", 0);
  const up = smooth(0, 0.3, seconds);
  return {
    ...home,
    body: blendPoint(before.body, at(home.body.x, home.body.y + press), up),
    claw: blendClaw(before.claw, home.claw, up),
    small: blendClaw(before.small, home.small, up),
    curl: lerp(before.curl, home.curl, up),
    face: { ...face, stalk: lerp(before.face.stalk, 11, up), lean: -0.3, gaze: seconds < 0.95 ? at(-0.9, -0.7) : at(-0.2, 0.4) },
    planks: laid,
    drop: Math.round(falling * 9),
  };
}

/** Sechs Stege über dem Hinterleib, schief gestapelt wie ein Dach. Kommt nach dem Hinterleib und vor allem anderen. */
export function paintHouse(canvas: Canvas, { body, planks, drop }: HomeState): void {
  for (const [i, [back, front, skew]] of LAYERS.slice(0, planks).entries()) {
    const [left, right] = [Math.round(body.x + HOUSE.back + back), Math.round(body.x + HOUSE.front - front)];
    const [top, middle] = [body.y + HOUSE.low - (i + 1) * HOUSE.rise - (i === planks - 1 ? drop : 0), (left + right) / 2];
    // Jeder Steg sind zwei Bretter übereinander, die an anderer Stelle gestoßen sind.
    for (let x = left; x <= right; x++) {
      for (let down = 0; down <= HOUSE.rise; down++) {
        const y = Math.round(top + (x - middle) * skew) + down;
        if (y > -2) continue;
        const board = down < HOUSE.rise / 2 ? 0 : 1;
        const joint = Math.round(left + (right - left) * (0.3 + 0.4 * hash(i, board, 991)));
        const grain = noise(x / 8 + i * 7, down * 1.5 + 3, 992) - 0.5;
        let level = 0.62 + (hash(i, board + 2, 991) - 0.5) * 0.24 + grain * 0.36;
        if (down === 0) level += 0.24;
        else if (down === HOUSE.rise / 2) level -= 0.22;
        if (down === HOUSE.rise) level = 0.1;
        if (x === joint) level -= 0.4;
        if (down % 3 === 1 && (x === left + 3 || x === right - 3 || x === joint - 2 || x === joint + 2)) level = 0.08;
        canvas.set(x, y, x === left || x === right ? (PLANK[down === HOUSE.rise ? 1 : 4] ?? 0) : pick(PLANK, level, x, y, 0.24));
      }
    }
  }
  // Ein Rest Tang hängt noch vom Meer daran. Er wird sich wohlfühlen.
  if (planks === LAYERS.length && drop === 0) for (let strand = 0; strand < 3; strand++) {
    const [x, y] = [body.x + HOUSE.back + 20 + strand * 3, body.y + HOUSE.low - 5 * HOUSE.rise - 4];
    for (let down = 0; down < 6 + 3 * hash(strand, 0, 994); down++) canvas.set(x + (down > 3 ? 1 : 0), y + down, ALGAE[down < 2 ? 4 : 3] ?? 0);
  }
}
