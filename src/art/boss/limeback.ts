import type { PixelImage, StrandedLook, Vec2 } from "../../contracts";
import { at, Beast, DANGER, lerp, SALT, TURN } from "../combat/beast";
import { ALGAE, DRY_LIME, DRY_ROCK, WATER } from "../stilprobe/palette";
import { type Canvas, hash, mix, smooth } from "../stilprobe/pixels";
import { type Damage, onHull, paintBelow, paintHull, paintInside, paintWreck, prepareHull } from "./hull";
import { clawTip, type LegShape, paintClaw, paintFace, paintLeg, type Skin } from "./limbs";
import { BARE_CLAW, BARE_FRAMES, bareAt, type BarePose, bareShoulder, paintBare } from "./bare";
import { ENDING_FRAMES, type EndingPose, goneAt, homeAt, paintHouse, paintSifting, turnToChalk } from "./ending";
import { FRAMES as HOUSED_FRAMES, type HousedPose, type After, type Pose, poseOf, tuckedAt } from "./poses";
import { paintBelly, paintRolled, paintSpin, placeOf, ROLLED_FRAMES, rolledAt, type RolledPose, tuckShare } from "./rolled";

/**
 * Der Kalkrücken, Blick nach rechts. Schläft er, ist er ein Hügel wie jeder andere. An der großen Schere liest man alles ab: Steht
 * sie über allem, kommt der Schlag von oben. Ist sie tief zurückgezogen, fegt er über den Boden. Liegt sie, ist er offen.
 */

/** `burst`: Der Rumpf bricht auseinander, zwischen dem zweiten und dritten Abschnitt. `wreck`: Nur die Stücke, so wie sie liegen bleiben. */
export type LimebackPose = HousedPose | RolledPose | "burst" | "wreck" | BarePose | EndingPose;
export const FRAMES: Readonly<Record<LimebackPose, number>> = { ...HOUSED_FRAMES, ...ROLLED_FRAMES, burst: 14, wreck: 1, ...BARE_FRAMES, ...ENDING_FRAMES };

export interface LimebackLook {
  readonly pose: LimebackPose;
  /** Das Meer ist noch da: Auf ihm wächst alles, und die Fische wohnen bei ihm. */
  readonly inSea: boolean;
  /** Beine und Scheren, wie bei den kleinen Gestrandeten. */
  readonly crust: StrandedLook["crust"];
  /** Eben nass gemacht. */
  readonly wet: boolean;
  readonly hurt: boolean;
  /** So oft ist er im zweiten Abschnitt schon aufgeprallt. Fehlt es: noch nie. */
  readonly damage?: Damage;
  /** Für `recover` und `open`: Welcher Angriff war es? Für `curl` und `bare-recover`: `rest`, wenn er vorher lag. Fehlt es: `hammer`, und `curl` beginnt im Stehen. */
  readonly after?: After;
  /** Für `bump`: Auf diesem Bild von `roll` ist er aufgeprallt. */
  readonly impactFrame?: number;
}

export interface LimebackPictures {
  /** Alle gleich groß, Füße mittig auf der Unterkante. */
  readonly frames: readonly PixelImage[];
  /** Leuchtbild genau darüber, wie bei `ArtProvider.drawDanger`. Leer: Hier droht nichts. */
  readonly danger: readonly PixelImage[];
}

export const LIMEBACK_WIDTH = 304;
export const LIMEBACK_HEIGHT = 152;

const LEG: LegShape = { thigh: 23, shin: 36, thick: 5.4 };
/** Hüften am Rumpf, passend zu den Füßen in `poses.ts`. */
const LEGS = [
  { hip: -20, side: -1, far: true },
  { hip: 14, side: 1, far: true },
  { hip: -40, side: -1, far: false },
  { hip: -8, side: -1, far: false },
  { hip: 26, side: 1, far: false },
] as const;
const BIG = { size: 3.1, arm: 6 };
const SMALL = { size: 1.35, arm: 3.4 };
const BARE = 0xf0d4c8;
const RIM_WET = 0xc4f0e2;
const HIDDEN = WATER[3] ?? 0;

function paintLegs(canvas: Canvas, skin: Skin, { hull, feet }: Pose, far: boolean): void {
  if (!feet) return;
  for (const [i, leg] of LEGS.entries()) {
    const foot = feet[i];
    if (!foot || leg.far !== far) continue;
    paintLeg(canvas, skin, onHull(hull, leg.hip, -4), at(foot.x, foot.y - 1), leg.side, LEG, far ? 0.5 : 0, 970 + i * 5);
  }
}

/** Ein Büschel Algen in der kleinen Schere. */
function paintMorsel(canvas: Canvas, { x, y }: Vec2): void {
  canvas.sprite(Math.round(x) - 3, Math.round(y) - 3, [".a..a.", "bab.ab", ".bbab.", "..bb..", ".b.c.."], { a: ALGAE[5] ?? 0, b: ALGAE[4] ?? 0, c: ALGAE[3] ?? 0 });
}

/** Kalk und Sand rieseln vom Rand, wenn er sich hochstemmt oder hinfällt. */
function paintCrumbs(canvas: Canvas, { hull, crumbs = 0 }: Pose, frame: number): void {
  for (let i = 0; i < 46 * crumbs; i++) {
    const root = onHull(hull, lerp(-58, 40, hash(i, 0, 981)), 2 + hash(i, 1, 981) * 8);
    const fall = (hash(i, 2, 981) + frame * (0.1 + 0.08 * hash(i, 3, 981))) % 1;
    const y = lerp(root.y, 0, fall * fall);
    const color = hash(i, 4, 981) > 0.5 ? (SALT[3] ?? 0) : (DRY_LIME[5] ?? 0);
    canvas.set(root.x, y, color);
    if (hash(i, 5, 981) > 0.6) canvas.set(root.x + 1, y, color);
  }
}

/** Unten dunkler, sonst ginge er am Tag im hellen Dunst unter. */
const BREATH = { lit: 0xefe6da, shaded: 0x8f8a86 } as const;
/** Warmer Atem an kalter Luft: Er quillt aus dem Mund, steigt und löst sich auf. */
function paintPuff(canvas: Canvas, mouth: Vec2, age: number): void {
  for (const [ahead, up, size] of [[5, 1, 4.5], [12, -3, 6.5], [19, -1, 5], [25, -5, 3.5]] as const) {
    const center = at(mouth.x + ahead * (0.3 + age * 1.3), mouth.y + up * (0.4 + age) - age * 16);
    const radius = size * (0.7 + age * 0.9);
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
      const near = 1 - Math.hypot(x, y) / radius;
      if (near > 0) canvas.wash(center.x + x, center.y + y, x * 0.4 + y > radius * 0.1 ? BREATH.shaded : BREATH.lit, near * 2.2 * (1 - age) ** 0.6, 4);
    }
  }
}

/** Bogen aus kaltem Licht hinter der Schere. */
function paintTrail(glow: Canvas, { center, radius, from, to }: NonNullable<Pose["trail"]>): void {
  glow.each((x, y) => {
    const [dx, dy] = [x - center.x, y - center.y];
    const angle = Math.atan2(dy, dx);
    if (angle < from || angle > to || y > -1) return;
    const share = (angle - from) / (to - from);
    const distance = Math.hypot(dx, dy);
    if (distance > radius || distance < radius - 2 - share * 15) return;
    glow.wash(x, y, DANGER, 0.2 + 0.6 * share, 6);
  });
}

/** Striche hinter der flach geführten Schere, vorn dicht und hinten dünn. */
function paintStreaks(glow: Canvas, { x, y }: Vec2, length: number): void {
  for (const [i, [down, share]] of [[-15, 0.55], [-9, 0.85], [-3, 1], [4, 0.75], [9, 0.45]].entries() as Iterable<[number, [number, number]]>) {
    for (let step = 0; step < length * share; step++) {
      const fade = 1 - step / (length * share);
      for (let thick = 0; thick < (i === 2 ? 3 : 2); thick++) if (y + down + thick < 0) glow.wash(x - 40 - step, y + down + thick, DANGER, 0.85 * fade, 6);
    }
  }
}

/** Wo die Schere aufschlägt, stiebt es nach beiden Seiten. Warm und stumpf, denn der Staub tut nichts mehr. */
function paintImpact(canvas: Canvas, x: number, age: number): void {
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const speed = 0.2 + 0.8 * hash(i, 0, 982);
    // Was schnell davonfliegt, bleibt flach, was langsam ist, steigt auf.
    const [cx, cy] = [x + side * (3 + 42 * speed * Math.sqrt(age)), -1 - (4 + 24 * (1 - speed) * hash(i, 1, 982)) * Math.sqrt(age)];
    const radius = (2 + 4.5 * hash(i, 2, 982)) * (1 - age * 0.6);
    for (let dy = -Math.ceil(radius); dy <= radius; dy++) {
      for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
        const share = Math.hypot(dx, dy) / radius;
        if (share <= 1 && cy + dy <= -1) canvas.wash(cx + dx, cy + dy, DRY_ROCK[dx + dy * 1.6 < -radius * 0.5 ? 7 : dy < radius * 0.4 ? 6 : 5] ?? 0, 1.15 - age * 0.75 - share * 0.35, 4);
      }
    }
    // Brocken fliegen höher und weiter als der Staub.
    const [bx, by] = [x + side * 50 * speed * age, -(10 + 30 * hash(i, 3, 982)) * Math.sin(age * Math.PI * 0.95) - 1];
    canvas.rect(bx, by, 3, 2, DRY_ROCK[i % 3 === 0 ? 2 : 3] ?? 0);
    canvas.set(bx, by, DRY_ROCK[6] ?? 0);
  }
}

/** Getroffen: Er zuckt zusammen und kneift die Augen zu. Holt er gerade aus, bleibt die Schere, wo sie ist, das muss man weiter sehen. */
function struck(pose: Pose): Pose {
  const { hull, face } = pose;
  return { ...pose, hull: { foot: at(hull.foot.x - 2, hull.foot.y + 2), tilt: hull.tilt - 0.02 }, face: { ...face, mood: "shut", stalk: face.stalk * 0.7, lean: face.lean - 0.3 } };
}

const skinOf = ({ inSea, wet, hurt, crust }: LimebackLook): Skin => ({ crust: inSea ? "none" : crust, isWet: inSea || wet, isHurt: hurt });

function drawHoused(beast: Beast, look: LimebackLook, posed: Pose, t: number, index: number): void {
  const { canvas, danger: glow } = beast;
  const { inSea, hurt } = look;
  const skin = skinOf(look);
  const pose = hurt ? struck(posed) : posed;
  const { hull, claw, small, face, danger } = pose;
  const shoulder = onHull(hull, 29, 6);
  const dress = { isWet: inSea, t, damage: look.damage ?? 0 };
  // Zieht er sie gerade ein, leuchten die Schneiden nicht.
  const paintBigClaw = () => paintClaw(canvas, skin, shoulder, claw, BIG, 985, danger, pose.belly ? undefined : glow);
  const paintHead = () => paintFace(canvas, skin, onHull(hull, 42, 17), face, t, danger > 0.4 ? glow : undefined);
  // Solange er drinnen steckt, liegt der Rumpf vor ihm.
  const isPeeping = face.out < 0.85;

  paintLegs(canvas, skin, pose, true);
  if (pose.feet) paintBelow(canvas, hull);
  if (pose.belly) paintBelly(canvas, skin, hull, pose.belly);
  paintInside(canvas, hull, dress);
  if (pose.isTucked) paintBigClaw();
  if (isPeeping) paintHead();
  if (pose.isLow) paintLegs(canvas, skin, pose, false);
  paintHull(canvas, hull, dress);
  const paintSmallClaw = () => paintClaw(canvas, skin, onHull(hull, 36, 7), small, SMALL, 990);
  if (!pose.isTucked && !pose.isEating) paintSmallClaw();
  if (!isPeeping) paintHead();
  if (!pose.isLow) paintLegs(canvas, skin, pose, false);
  if (!pose.isTucked) {
    paintBigClaw();
    // Hebt er sie über den Kopf, bleibt der wilde Blick davor.
    if (claw.wrist.y < -14) paintHead();
  }
  if (pose.isEating) paintSmallClaw();
  if (pose.morsel) paintMorsel(canvas, clawTip(onHull(hull, 36, 7), small, SMALL.size));
  if (look.wet && !inSea) beast.drip([at(-60, -20), at(-30, -19), at(8, -20), at(34, -26), at(56, -14)], t);
  // Der Hügel im Meer hat keine helle Kante. Sie wächst erst, wenn er herausschaut.
  const seen = inSea ? smooth(0, 0.9, face.out) : 1;
  if (seen < 1) canvas.outline(mix(HIDDEN, RIM_WET, seen), false, 3);
  else rim(beast, look, danger);
  if (pose.crumbs) paintCrumbs(canvas, pose, index);
  if (pose.puff !== undefined) paintPuff(canvas, onHull(hull, 55, 20), pose.puff);
  const tip = clawTip(shoulder, claw, BIG.size);
  if (pose.impact !== undefined) paintImpact(canvas, tip.x - 12, pose.impact);
  if (danger <= 0.2) return;
  if (pose.trail) paintTrail(glow, pose.trail);
  if (pose.streaks) paintStreaks(glow, tip, pose.streaks);
  if (pose.glint) beast.glint(tip, pose.glint * 1.6);
}

function rim(beast: Beast, look: LimebackLook, danger: number): void {
  const { crust, isWet, isHurt } = skinOf(look);
  beast.outline({ phase: "idle", moving: false, clinging: false, rescued: false, crust, wet: isWet, hurt: isHurt }, BARE, danger);
}

function drawRolled(beast: Beast, look: LimebackLook, name: RolledPose, t: number, index: number): void {
  const { canvas, danger: glow } = beast;
  const tuck = tuckShare(name, index);
  if (tuck !== undefined) {
    drawHoused(beast, look, { ...tuckedAt(tuck, name === "curl" ? look.after : undefined), danger: name === "curl" ? 0.5 : 0 }, t, index);
    return;
  }
  const state = rolledAt(name, t, look.impactFrame);
  const place = paintRolled(canvas, skinOf(look), state, { isWet: false, t, damage: look.damage ?? 0 }, t);
  rim(beast, look, state.danger);
  if (state.isSpinning) paintSpin(glow, state, place);
  if (state.glint) beast.glint(onHull(place, 34, 40), state.glint * 1.6);
  if (state.impact !== undefined) paintImpact(canvas, 52, state.impact);
}

/** Der Rumpf liegt noch da wie nach dem Aufprall, dann fliegt er in Stücken davon und gibt ihn frei. */
function drawBurst(beast: Beast, look: LimebackLook, t: number): void {
  const { canvas, danger: glow } = beast;
  const place = placeOf(rolledAt("dazed", 0.5));
  // Im letzten Bild liegen die Stücke genau wie in `wreck`.
  const age = Math.max(0, (t - 0.22) / (1 - 1 / FRAMES.burst - 0.22));
  const dress = { isWet: false, t, damage: 3 } as const;
  // Mit dem Rumpf platzt auch das Salz ab.
  const freed: LimebackLook = { ...look, crust: "none" };
  if (age === 0) {
    const shake = Math.round(t * FRAMES.burst) % 2 === 0 ? 1 : -1;
    paintRolled(canvas, skinOf(look), { ...rolledAt("dazed", 0.5), x: -14 + shake * 2 }, dress, t);
  } else {
    paintBare(canvas, glow, skinOf(freed), bareAt("bare-cower", t), t);
    paintWreck(canvas, place, dress, age);
  }
  rim(beast, age > 0 ? freed : look, 0);
  if (age > 0) paintImpact(canvas, 0, Math.min(1, age * 1.2));
}

function drawWreck(beast: Beast, look: LimebackLook): void {
  paintWreck(beast.canvas, placeOf(rolledAt("dazed", 0.5)), { isWet: false, t: 0, damage: 3 }, 1);
  rim(beast, look, 0);
}

function drawBare(beast: Beast, look: LimebackLook, name: BarePose, t: number): void {
  const { canvas, danger: glow } = beast;
  const state = bareAt(name, t, look.after);
  const shown = look.hurt ? { ...state, body: at(state.body.x - 3, state.body.y + 2), face: { ...state.face, mood: "shut" as const } } : state;
  paintBare(canvas, glow, skinOf(look), shown, t);
  if (look.wet) beast.drip([at(-18, -12), at(-2, -12), at(16, -12)], t);
  rim(beast, look, shown.danger);
  if (shown.danger <= 0.2) return;
  const tip = clawTip(bareShoulder(shown), shown.claw, BARE_CLAW.size);
  if (shown.streaks) paintStreaks(glow, at(tip.x + 12, tip.y + 2), shown.streaks);
  if (shown.glint) beast.glint(tip, shown.glint * 1.2);
}

function drawEnding(beast: Beast, look: LimebackLook, name: EndingPose, t: number): void {
  const { canvas, danger: glow } = beast;
  const skin = skinOf(look);
  if (name === "gone") {
    paintBare(canvas, glow, skin, goneAt(t), Math.min(t, 0.25));
    turnToChalk(canvas, t);
    // Solange noch Farbe in ihm ist, gehört die Kante ihm. Danach ist sie Salz.
    rim(beast, t < 0.42 ? look : { ...look, crust: "whole" }, 0);
    paintSifting(canvas, t);
    return;
  }
  const state = homeAt(name, t);
  paintBare(canvas, glow, skin, state, t, () => paintHouse(canvas, state));
  if (look.wet) beast.drip([at(-34, -10), at(-12, -10), at(16, -12)], t);
  rim(beast, look, 0);
}

const isOf = <T extends string>(names: Readonly<Record<T, number>>, pose: string): pose is T => pose in names;

const THREATS: ReadonlySet<LimebackPose> = new Set(["hammer-announce", "hammer", "sweep-announce", "sweep", "curl", "roll", "bare-announce", "bare-attack"]);

export interface LimebackFrame {
  readonly image: PixelImage;
  /** Fehlt es, droht hier nichts. */
  readonly danger?: PixelImage;
}

/** Ein einzelnes Bild. So lässt sich eine Haltung über mehrere Spielbilder verteilt vorbereiten. */
export function drawLimebackFrame(look: LimebackLook, index: number): LimebackFrame {
  const beast = new Beast(LIMEBACK_WIDTH, LIMEBACK_HEIGHT);
  const { pose } = look;
  const t = index / FRAMES[pose];
  if (isOf(HOUSED_FRAMES, pose)) drawHoused(beast, look, poseOf(pose, t, look.after), t, index);
  else if (isOf(ROLLED_FRAMES, pose)) drawRolled(beast, look, pose, t, index);
  else if (isOf(BARE_FRAMES, pose)) drawBare(beast, look, pose, t);
  else if (isOf(ENDING_FRAMES, pose)) drawEnding(beast, look, pose, t);
  else if (pose === "burst") drawBurst(beast, look, t);
  else drawWreck(beast, look);
  return { image: beast.canvas.toImage(), ...(THREATS.has(pose) && { danger: beast.danger.toImage() }) };
}

/** Er ist nie allein: Fünf kleine Fische ziehen ihre Runden um ihn. Halbe Achse, Höhe der Bahn und wie hoch sie über dem Boden liegt. Sechs Felder Wasser reichen. */
const FISH = [[62, 7, 58], [44, 5, 72], [78, 9, 44], [56, 6, 80], [70, 8, 64]] as const;
export const FISH_FRAMES = 96;
export const FISH_WIDTH = 176;
export const FISH_HEIGHT = 96;

/**
 * Seine Fische, eine eigene Ebene über ihm und nur im Meer. Sie läuft mit eigener Uhr im Kreis, etwa 16 Bilder je Sekunde, egal was
 * er gerade tut. Mitte und Unterkante liegen wie bei ihm. Dreht er sich um, bleibt sie, wie sie ist.
 */
export function drawLimebackFish(index: number): PixelImage {
  const { canvas } = new Beast(FISH_WIDTH, FISH_HEIGHT);
  for (const [i, [width, height, up]] of FISH.entries()) {
    const angle = (index / FISH_FRAMES + i * 0.31) * TURN;
    const isRight = Math.sin(angle) < 0;
    const rows = Math.floor(index / 3 + i) % 2 === 0 ? ["t..bbb.", "ttbbbbk", ".tddbb.", "...d..."] : ["...bbb.", ".tbbbbk", "ttddbb.", "...d..."];
    canvas.sprite(Math.round(Math.cos(angle) * width) - 3, Math.round(Math.sin(angle) * height - up), isRight ? rows : rows.map((row) => [...row].toReversed().join("")), { b: 0xe6f7e0, d: WATER[7] ?? 0, t: WATER[8] ?? 0, k: WATER[0] ?? 0 });
  }
  return canvas.toImage();
}

/** Einmal beim Laden durchlaufen, ein Schritt je Spielbild. Sonst kostet das erste Bild jedes Rumpfzustands rund ein Zehntel einer Sekunde. */
export const prepareLimeback = prepareHull;

export function drawLimeback(look: LimebackLook): LimebackPictures {
  const drawn = Array.from({ length: FRAMES[look.pose] }, (_, i) => drawLimebackFrame(look, i));
  return { frames: drawn.map(({ image }) => image), danger: drawn.flatMap(({ danger }) => danger ?? []) };
}
