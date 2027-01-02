import type { ItemId, PieceState, PixelImage, PlayerLook, PlayerPose, Vec2 } from "../../contracts";
import { HULL_PLATE, OLD_CLAW, paintFittedClaw, paintShield } from "../boss/trophies";
import { ALGAE, INK, IRON, WOOD } from "../stilprobe/palette";
import { Canvas, hash, mix, pick, type Ramp } from "../stilprobe/pixels";
import { SALT, WATER } from "./beast";
import { drawThing } from "../icons";
import { BOAT_HOOK, HOOK_LENGTH, paintBoatHook } from "./boatHook";
import { paintCraft } from "./craft";

/** Was die Figur in der Hand haben kann. Kennungen wie in content/gegenstaende.json. */
export const SALT_HAMMER = "salt-hammer";
export const HARPOON = "harpoon";
export const BUCKET = "bucket";
export const OAR_BLADE = "oar-blade";
export const PICKAXE = "pickaxe";

const at = (x: number, y: number): Vec2 => ({ x, y });
export const SHAFT = { light: mix(WOOD[5] ?? 0, 0xfaf0d6, 0.45), dark: WOOD[3] ?? 0 };
export const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };

export const HAMMER_LENGTH = 33;
const HARPOON_LENGTH = 38;
const PICKAXE_LENGTH = 27;
export const OAR_LENGTH = 36;
/** So lang ist das Blatt, der Rest ist ein abgebrochener Schaft. */
export const OAR_BLADE_LENGTH = 21;

/** Ein Gegenstand in der vorderen Hand, also in der ersten aus `Stance.arms`. */
export interface Held {
  readonly item: ItemId;
  /** Wohin die Spitze zeigt. 0: nach vorn, negativ: nach oben. Beim Eimer: So weit ist er nach vorn gekippt. */
  readonly angle: number;
  /** So viel Stange liegt hinter der Hand. Beim Eimer: So weit hängt der Rand unter der Hand. */
  readonly behind: number;
  /** Quer über dem Rücken, wenn beide Hände gebraucht werden. */
  readonly isStowed?: boolean;
  /** Der Eimer ist voll. */
  readonly isFull?: boolean;
  /** Glanz auf dem Ruderblatt, solange es etwas abfängt: 0 am Schaft bis 1 an der Spitze. */
  readonly gleam?: number;
}
/** Warmes Creme wie der Rand der Figur. Kaltes Weiß gehört der Gefahr. */
const GLEAM = 0xfff6da;

/** Längs der Richtung ab der Hand und quer dazu, nach unten positiv. */
const along = (grip: Vec2, angle: number) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return (far: number, across: number) => at(grip.x + far * cos - across * sin, grip.y + far * sin + across * cos);
};
const stroke = (canvas: Canvas, from: Vec2, to: Vec2, color: number, dx = 0, dy = 0) => canvas.line(from.x + dx, from.y + dy, to.x + dx, to.y + dy, color);

function paintShaft(canvas: Canvas, from: Vec2, to: Vec2, angle: number): readonly [number, number] {
  // Flach liegt der Schatten darunter, steil daneben.
  const side = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle)) ? ([0, 1] as const) : ([1, 0] as const);
  stroke(canvas, from, to, INK, side[0] * 2, side[1] * 2);
  stroke(canvas, from, to, SHAFT.dark, ...side);
  stroke(canvas, from, to, SHAFT.light);
  return side;
}

/** Füllt ein gedrehtes Rechteck. `color` bekommt den Ort darin, längs und quer. */
function fill(canvas: Canvas, spot: (far: number, across: number) => Vec2, [near, far, half]: readonly [number, number, number], color: (far: number, across: number) => number): void {
  for (let a = near; a <= far; a += 0.5) {
    for (let c = -half; c <= half; c += 0.5) {
      const { x, y } = spot(a, c);
      canvas.set(x, y, color(a, c));
    }
  }
}

/** Ein Brocken Salz zwischen zwei Eisenringen. Das Salz ist warm und stumpf, damit es nie nach Gefahr aussieht. */
function paintHammer(canvas: Canvas, grip: Vec2, angle: number, behind: number, fitted?: ItemId): void {
  const spot = along(grip, angle);
  const end = HAMMER_LENGTH - behind;
  // Die Schere sitzt auf der Rückseite. Zieht sie ihn hinter sich her, liegt er andersherum, sonst schleifte die Schere im Boden.
  const back = angle > Math.PI / 2 ? 1 : -1;
  // Steht er neben ihr auf dem Kopf, lehnt sie am Stiel.
  const isStood = angle === Math.PI / 2;
  if (fitted === OLD_CLAW) paintFittedClaw(canvas, isStood ? spot(end - 9, -4) : spot(end - 5, back * 6), isStood ? angle + Math.PI : angle + (back * Math.PI) / 2);
  paintShaft(canvas, spot(-behind, 0), spot(end - 8, 0), angle);
  fill(canvas, spot, [end - 10, end, 8], () => INK);
  // Hell ist, was nach oben links zeigt.
  const light = (a: number, c: number) => 0.55 + 0.06 * (-(a - end + 5) * (Math.cos(angle) + Math.sin(angle)) - c * (Math.cos(angle) - Math.sin(angle)));
  fill(canvas, spot, [end - 9, end - 1, 7], (a, c) => {
    const isRing = Math.abs(Math.abs(c) - 3.5) < 0.8;
    if (isRing) return light(a, c) > 0.5 ? STEEL.light : STEEL.middle;
    // Auch der Schatten bleibt hell genug, dass man den Kopf nachts sieht.
    return pick(SALT, Math.max(0.82, light(a, c) + 0.32) + 0.3 * (hash(Math.round(a / 2), Math.round(c / 2), 941) - 0.5), a, c, 0);
  });
}

/** Kurz, mit Widerhaken und einem Ring hinten, an dem die Leine hängt. */
function paintHarpoon(canvas: Canvas, grip: Vec2, angle: number, behind: number): void {
  const spot = along(grip, angle);
  const end = HARPOON_LENGTH - behind;
  const side = paintShaft(canvas, spot(-behind, 0), spot(end - 11, 0), angle);
  const iron = [[spot(end - 13, 0), spot(end, 0)], [spot(end - 2, 0), spot(end - 7, -3)], [spot(end - 2, 0), spot(end - 7, 3)]] as const;
  for (const [from, to] of iron) canvas.line(from.x, from.y, to.x, to.y, INK, 3);
  for (const [from, to] of iron) stroke(canvas, from, to, STEEL.middle, ...side);
  for (const [from, to] of iron) stroke(canvas, from, to, STEEL.light);
  // Um den Schaft gewickelte Leine, daran unterscheidet man sie vom Bootshaken.
  for (const far of [-3, 0, 3]) stroke(canvas, spot(end - 17 + far, -1), spot(end - 16 + far, 1.5), ALGAE[4] ?? 0);
  const ring = spot(-behind - 1, 0);
  canvas.rect(Math.round(ring.x) - 1, Math.round(ring.y) - 1, 3, 3, INK);
  canvas.set(ring.x, ring.y, STEEL.light);
}

/** Ein Eisen quer über dem Stiel, beide Enden gebogen: eines spitz, eines flach. */
function paintPickaxe(canvas: Canvas, grip: Vec2, angle: number, behind: number): void {
  const spot = along(grip, angle);
  const end = PICKAXE_LENGTH - behind;
  paintShaft(canvas, spot(-behind, 0), spot(end - 1, 0), angle);
  // Hell ist, was nach oben zeigt.
  const up = Math.cos(angle) >= 0 ? -1 : 1;
  for (const edge of [1, 0]) {
    for (let across = -8; across <= 8; across += 0.25) {
      const half = Math.max(0.5, 1.7 - Math.abs(across) * 0.14);
      for (let far = -half; far <= half; far += 0.25) {
        const { x, y } = spot(end - 2 - 0.06 * across * across + far, across);
        if (edge) canvas.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, INK);
        else canvas.set(x, y, far > 0 || across * up > 5 ? STEEL.light : STEEL.middle);
      }
    }
  }
  const eye = spot(end - 2, 0);
  canvas.rect(Math.round(eye.x) - 1, Math.round(eye.y) - 1, 3, 3, STEEL.dark);
  canvas.set(eye.x, eye.y, SHAFT.light);
}

/** So weit hinter der Spitze sitzt der Beschlag, und am anderen Ende des Stiels das eigene Zeichen. Dort verdeckt es keine Hand und kein Schal. */
const CRAFTED: Readonly<Record<ItemId, { readonly length: number; readonly fitting: number; readonly mark: number }>> = {
  [BOAT_HOOK]: { length: HOOK_LENGTH, fitting: 14, mark: 42 },
  [SALT_HAMMER]: { length: HAMMER_LENGTH, fitting: 13, mark: 30 },
  [HARPOON]: { length: HARPOON_LENGTH, fitting: 12, mark: 34 },
  [PICKAXE]: { length: PICKAXE_LENGTH, fitting: 7, mark: 25 },
};

/** Ausgeblichenes Holz, oben Licht, unten Schatten. Hell genug für die Nacht, dunkler als der Rand der Figur. */
const PALE: Ramp = [WOOD[2] ?? 0, 0x9c7c5c, 0xc2a37c, 0xdcc39a, 0xeedcb8];
/** Rest vom Anstrich. Daran erkennt man das Blatt auch klein und bei Nacht. */
const PAINT = { light: 0x8fc4bd, dark: 0x4f8a8c };
/** Halbe Breite des Blatts: aus dem Schaft heraus schnell breit, vorn rund und an einer Ecke abgebrochen. */
const bladeHalf = (far: number) => Math.min(1.4 + far * 0.75, 4.6, 2.2 + (OAR_BLADE_LENGTH - far) * 1.6);
const isChipped = (far: number, across: number) => across > 1.5 && far + across * 1.2 > OAR_BLADE_LENGTH + 2.6;

/** Kurzer Stiel, breites Blatt. `gleam`: Hier läuft gerade ein Glanz über das Holz, 0 am Schaft bis 1 an der Spitze. */
function paintOar(canvas: Canvas, grip: Vec2, angle: number, behind: number, gleam: number | undefined): void {
  const spot = along(grip, angle);
  const neck = OAR_LENGTH - behind - OAR_BLADE_LENGTH;
  paintShaft(canvas, spot(-behind, 0), spot(neck + 2, 0), angle);
  // Hinten ist der Stiel gesplittert.
  const stump = spot(-behind - 1, 1);
  canvas.set(stump.x, stump.y, SHAFT.light);
  const each = (grow: number, paint: (x: number, y: number, far: number, across: number) => void) => {
    for (let far = -grow; far <= OAR_BLADE_LENGTH + grow; far += 0.5) {
      const half = bladeHalf(Math.max(0, far)) + grow;
      for (let across = -half; across <= half; across += 0.5) {
        if (isChipped(far - grow, across - grow)) continue;
        const { x, y } = spot(neck + far, across);
        paint(x, y, far, across);
      }
    }
  };
  each(1, (x, y) => canvas.set(x, y, INK));
  // Hell ist die Kante, die nach oben zeigt.
  const up = Math.cos(angle) >= 0 ? -1 : 1;
  each(0, (x, y, far, across) => {
    const lit = (across * up) / bladeHalf(far);
    const grain = hash(Math.round(across), Math.round(far / 5), 943) - 0.5;
    const isRib = Math.abs(across) < 0.6 && far < 13;
    const isPaint = (far > 12.5 && far < 15.5) || (far > 17 && far < 18.5);
    // Der Anstrich ist abgewetzt, wo das Holz am meisten abbekam.
    if (isPaint && hash(Math.round(far), Math.round(across), 944) > 0.14) return canvas.set(x, y, lit > -0.4 ? PAINT.light : PAINT.dark);
    canvas.set(x, y, isRib ? (PALE[1] ?? 0) : pick(PALE, 0.62 + 0.3 * lit + 0.3 * grain, 0, 0, 0));
  });
  if (gleam === undefined) return;
  const middle = gleam * (OAR_BLADE_LENGTH + 8) - 4;
  // Schräg über das Blatt, vorn breit und dahinter noch ein dünner Streif.
  each(0, (x, y, far, across) => {
    const off = far - middle + across * 0.6;
    if (Math.abs(off) < 1.8 || Math.abs(off + 4) < 0.6) canvas.set(x, y, GLEAM);
  });
}

const BUCKET_HEIGHT = 9;
/** Unten ist er schmaler. */
const halfAt = (down: number) => 5.5 - (down / BUCKET_HEIGHT) * 1.5;
/** Blech mit zwei Reifen, am Bügel gehalten. Fasst sie ihn am Boden an, ist `behind` negativ, und der Bügel hängt lose. */
function paintBucket(canvas: Canvas, grip: Vec2, angle: number, behind: number, isFull: boolean): void {
  // Aufrecht zeigt er nach unten. Nach vorn gekippt wandert sein Boden nach hinten.
  const spot = along(grip, Math.PI / 2 + angle);
  if (behind > 0) for (const side of [-1, 1]) stroke(canvas, grip, spot(behind, side * 5), STEEL.middle);
  for (let down = -1; down <= BUCKET_HEIGHT + 1; down += 0.5) {
    for (let across = -halfAt(down) - 1; across <= halfAt(down) + 1; across += 0.5) {
      const { x, y } = spot(behind + down, across);
      canvas.set(x, y, INK);
    }
  }
  for (let down = 0; down <= BUCKET_HEIGHT; down += 0.5) {
    for (let across = -halfAt(down); across <= halfAt(down); across += 0.5) {
      const { x, y } = spot(behind + down, across);
      const isHoop = Math.abs(down - 3) < 0.6 || Math.abs(down - 7) < 0.6;
      const lit = across / halfAt(down);
      // Beide Kanten glänzen, sonst fehlt nachts die linke.
      const tin = lit > 0.35 || lit < -0.8 ? STEEL.light : lit > -0.3 ? STEEL.middle : STEEL.dark;
      const rim = isFull ? (Math.abs(lit) > 0.8 ? STEEL.light : down < 0.6 ? WATER.light : WATER.main) : Math.abs(lit) > 0.8 ? STEEL.light : INK;
      canvas.set(x, y, down < 1.6 ? rim : isHoop ? mix(tin, WOOD[1] ?? 0, Math.abs(lit) > 0.8 ? 0.2 : 0.55) : tin);
    }
  }
}

/** Schale mit Suppe. `level`: So voll ist sie noch. */
export function paintBowl(canvas: Canvas, { x, y }: Vec2, tilt: number, level: number): void {
  const spot = along(at(x, y), tilt);
  for (let down = -1; down <= 4; down += 0.5) {
    const half = down < 0 ? 4.5 : Math.sqrt(Math.max(0, 1 - (down / 4.5) ** 2)) * 4.5;
    for (let a = -half; a <= half; a += 0.5) {
      const to = spot(a, down);
      const isEdge = Math.abs(a) > half - 1 || down > 3;
      const filling = level > 0.15 ? (ALGAE[Math.abs(a) < 2 ? 5 : 4] ?? 0) : (WOOD[2] ?? 0);
      canvas.set(to.x, to.y, down < 0 ? (isEdge ? INK : filling) : isEdge ? INK : down < 1.5 || Math.abs(a) > half - 2 || down > 2 ? SHAFT.light : (WOOD[3] ?? 0));
    }
  }
}

/** Was für ein Ding kein eigenes Bild in der Hand hat, hält sie so, wie es in der Tasche aussieht. Die Mitte liegt etwas vor der Hand. */
function paintThing(canvas: Canvas, { x, y }: Vec2, item: ItemId, piece: PieceState | undefined): void {
  const image = drawThing(item, piece);
  if (!image) return;
  const [left, top] = [Math.round(x) - 3, Math.round(y) - 7];
  for (let i = 0; i < image.width * image.height; i++) {
    const [r = 0, g = 0, b = 0, a = 0] = image.data.subarray(i * 4, i * 4 + 4);
    if (a > 0) canvas.set(left + (i % image.width), top + Math.floor(i / image.width), (r << 16) | (g << 8) | b);
  }
}

/** Was an dem Ding in der Hand besonders ist. */
export type Finish = Pick<PlayerLook, "fitted" | "piece">;

/** `fitted`: Bossstück an der Waffe, wie in `PlayerLook`. */
export function paintHeld(canvas: Canvas, { item, angle, behind, isFull = false, gleam }: Held, grip: Vec2, { fitted, piece }: Finish = {}): void {
  if (item === BOAT_HOOK) paintBoatHook(canvas, grip, angle, behind);
  else if (item === SALT_HAMMER) paintHammer(canvas, grip, angle, behind, fitted);
  else if (item === HARPOON) paintHarpoon(canvas, grip, angle, behind);
  else if (item === PICKAXE) paintPickaxe(canvas, grip, angle, behind);
  else if (item === BUCKET) paintBucket(canvas, grip, angle, behind, isFull);
  else if (item === OAR_BLADE) paintOar(canvas, grip, angle, behind, gleam);
  else if (item === HULL_PLATE) paintShield(canvas, grip, angle, gleam);
  else paintThing(canvas, grip, item, piece);
  const crafted = CRAFTED[item];
  if (crafted && piece) {
    const end = crafted.length - behind;
    paintCraft(canvas, along(grip, angle), { fitting: end - crafted.fitting, mark: end - crafted.mark }, piece);
  }
}

/** Die Hacke im Schwung: Griff links auf halber Höhe, Stiel waagrecht. */
export function drawTool(item: ItemId, piece?: PieceState): PixelImage | null {
  if (item !== PICKAXE) return null;
  const canvas = new Canvas(PICKAXE_LENGTH + 4, 21, 0, -10);
  paintHeld(canvas, { item, angle: 0, behind: 0 }, at(1, 0), piece ? { piece } : {});
  return canvas.toImage();
}

/** Ellbogen und Hand. */
type Arm = readonly [Vec2, Vec2];
interface Carry {
  readonly angle: number;
  readonly behind: number;
  /** Fehlt sie, bleiben die Arme wie ohne Gegenstand. */
  readonly arm?: Arm;
}
const TURN = 2 * Math.PI;
const wave = (phase: number) => Math.sin(phase * TURN);

/** So trägt sie jedes Ding. Schon im Stehen sieht man am Umriss, was sie in der Hand hat. */
const CARRY: Readonly<Record<ItemId, (pose: PlayerPose, phase: number) => Carry>> = {
  [BOAT_HOOK]: (pose, phase) => {
    if (pose === "run") return { angle: -0.2 + 0.05 * wave(phase * 2), behind: 22, arm: [at(-1, 4), at(3 - Math.cos(phase * TURN), 6)] };
    if (pose === "jump") return { angle: -0.55, behind: 22, arm: [at(3, 2), at(6, 2)] };
    if (pose === "fall") return { angle: -0.35, behind: 22 };
    // Er liegt auf der Schulter und zeigt nach hinten. Vorn bleibt frei, was gleich kommt.
    return pose === "climb" ? { angle: -1.7, behind: 18 } : { angle: -2.62, behind: 9, arm: [at(3, 3), at(6, 1)] };
  },
  // Er ist schwer: Im Stehen liegt er auf der Schulter, im Lauf zieht sie ihn hinter sich her.
  [SALT_HAMMER]: (pose, phase) => {
    if (pose === "run") return { angle: 2.96 + 0.05 * wave(phase * 2), behind: 5, arm: [at(-3, 4), at(-5 - Math.cos(phase * TURN), 6)] };
    // Höher als im Lauf, sonst ragte der Kopf unter die Füße.
    if (pose === "jump") return { angle: 3.05, behind: 5, arm: [at(-3, 3), at(-5, 4)] };
    if (pose === "fall") return { angle: -2.2, behind: 5 };
    return pose === "climb" ? { angle: -1.7, behind: 14 } : { angle: -2.5, behind: 8, arm: [at(3, 3), at(6, 1)] };
  },
  // Aufrecht neben sich gestellt wie ein Stab.
  [HARPOON]: (pose, phase) => {
    if (pose === "run") return { angle: -0.12 + 0.05 * wave(phase * 2), behind: 18, arm: [at(-1, 4), at(2 - Math.cos(phase * TURN), 6)] };
    if (pose === "jump") return { angle: -0.5, behind: 18, arm: [at(3, 2), at(6, 2)] };
    if (pose === "fall") return { angle: -0.3, behind: 18 };
    return pose === "climb" ? { angle: -1.7, behind: 16 } : { angle: -1.5, behind: 13, arm: [at(4, 3), at(8, 3)] };
  },
  // Geschultert wie nach einem langen Tag.
  [PICKAXE]: (pose, phase) => {
    if (pose === "run") return { angle: -0.5 + 0.06 * wave(phase * 2), behind: 10, arm: [at(0, 4), at(4 - Math.cos(phase * TURN), 5)] };
    if (pose === "jump") return { angle: -0.8, behind: 10, arm: [at(3, 2), at(6, 1)] };
    if (pose === "fall") return { angle: -0.6, behind: 10 };
    return pose === "climb" ? { angle: -1.75, behind: 12 } : { angle: -2.72, behind: 6, arm: [at(3, 3), at(6, 2)] };
  },
  [BUCKET]: (pose, phase) => {
    if (pose === "run") return { angle: 0.45 * Math.cos(phase * TURN), behind: 3, arm: [at(3, 2), at(6 - Math.cos(phase * TURN) * 2, 2)] };
    if (pose === "jump") return { angle: 0.5, behind: 3, arm: [at(3, 0), at(7, -1)] };
    if (pose === "fall") return { angle: -0.7, behind: 3 };
    return pose === "climb" ? { angle: 0.1, behind: 3 } : { angle: 0.08 * wave(phase), behind: 3, arm: [at(3, 3), at(7, 3)] };
  },
  // Das Blatt steht aufrecht vor ihr, wie bei jemandem, der gleich ins Boot steigt.
  [OAR_BLADE]: (pose, phase) => {
    if (pose === "run") return { angle: -0.42 + 0.06 * wave(phase * 2), behind: 13, arm: [at(0, 4), at(4 - Math.cos(phase * TURN), 5)] };
    if (pose === "jump") return { angle: -0.8, behind: 13, arm: [at(3, 2), at(6, 1)] };
    if (pose === "fall") return { angle: -0.6, behind: 13 };
    return pose === "climb" ? { angle: -1.75, behind: 13 } : { angle: -1.3, behind: 12, arm: [at(4, 3), at(7, 3)] };
  },
  // Die Platte hängt am Arm. `angle` 0 heißt hier: Sie steht aufrecht vor ihr. Auf dem Rücken wölbt sie sich nach hinten.
  [HULL_PLATE]: (pose, phase) => {
    if (pose === "run") return { angle: 0.3 + 0.05 * wave(phase * 2), behind: 0, arm: [at(0, 4), at(3 - Math.cos(phase * TURN), 2)] };
    if (pose === "jump") return { angle: -0.35, behind: 0, arm: [at(3, 2), at(5, 2)] };
    if (pose === "fall") return { angle: 0.35, behind: 0, arm: [at(3, 3), at(5, 2)] };
    return pose === "climb" ? { angle: Math.PI, behind: 0 } : { angle: 0.1, behind: 0, arm: [at(2, 4), at(4, 2)] };
  },
};

/** Rückwärts zeigt jede Waffe dorthin, wohin sie schaut. Der Hammer schleift vor ihr nach. */
const GUARD: Readonly<Record<ItemId, (phase: number) => Carry>> = {
  [BOAT_HOOK]: (phase) => ({ angle: -0.1 + 0.05 * wave(phase * 2), behind: 24, arm: [at(2, 4), at(6 + wave(phase), 5)] }),
  [SALT_HAMMER]: (phase) => ({ angle: 0.2 + 0.05 * wave(phase * 2), behind: 6, arm: [at(3, 3.5), at(6 + wave(phase), 5)] }),
  [HARPOON]: (phase) => ({ angle: -0.06 + 0.05 * wave(phase * 2), behind: 18, arm: [at(2, 4), at(6 + wave(phase), 5)] }),
  [PICKAXE]: (phase) => ({ angle: -0.5 + 0.05 * wave(phase * 2), behind: 10, arm: [at(3, 3.5), at(6 + wave(phase), 4)] }),
  [BUCKET]: (phase) => ({ angle: 0.4 * wave(phase), behind: 3, arm: [at(3, 2), at(7 + wave(phase), 2)] }),
  // Wer mit dem Ruderblatt zurückweicht, hält es schon halb quer.
  [OAR_BLADE]: (phase) => ({ angle: -0.95 + 0.05 * wave(phase * 2), behind: 13, arm: [at(3, 3), at(7 + wave(phase), 2)] }),
  [HULL_PLATE]: (phase) => ({ angle: 0.04 * wave(phase * 2), behind: 0, arm: [at(3, 3), at(6 + wave(phase), 2)] }),
};

/** Alles andere trägt sie vor sich her. An der Leiter braucht sie beide Hände und steckt es weg. */
function inFront(pose: PlayerPose, phase: number, isBackward: boolean): Carry | undefined {
  if (pose === "climb" || pose === "swim") return undefined;
  const lift = pose === "run" ? wave(phase * 2) * 0.8 : pose === "jump" ? -2 : 0;
  return { angle: 0, behind: 0, arm: [at(3, 3), at(isBackward ? 6 : 7, 3 + lift)] };
}

/** In der Luft bleibt der Hammer vor ihr, sonst spränge er beim Absprung auf die andere Seite. */
const guarded = (item: ItemId, pose: PlayerPose, phase: number): Carry | undefined => {
  if (pose === "run") return GUARD[item]?.(phase);
  return item === SALT_HAMMER && (pose === "jump" || pose === "fall") ? { angle: 0.04, behind: 6, arm: [at(3, 3), at(6, 4)] } : CARRY[item]?.(pose, phase);
};

/** `null`: Sie hat nichts in der Hand, oder etwas, das noch niemand gemalt hat. */
export function carried(item: ItemId | undefined, pose: PlayerPose, phase: number, isBackward = false): { readonly held: Held; readonly arm?: Arm } | null {
  if (item === undefined) return null;
  const carry = CARRY[item] ? (isBackward ? guarded(item, pose, phase) : CARRY[item](pose, phase)) : drawThing(item) ? inFront(pose, phase, isBackward) : undefined;
  if (!carry) return null;
  const { angle, behind, arm } = carry;
  return { held: { item, angle, behind, ...(pose === "climb" && { isStowed: true }) }, ...(arm && { arm }) };
}
