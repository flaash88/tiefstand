import type { StrandedLook, Vec2 } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { at, Beast, DANGER, type Eyes, GLOSS, HURT, lerp, paintEye, paintTuft, PALE, point, SALT, TURN } from "./beast";
import { Body, type Spot } from "./body";

/**
 * Der Kalkigel, Blick nach rechts. Eine Kugel voller Stacheln, darunter ein weicher, blasser Bauch. Abzulesen ist alles an den
 * Stacheln: Liegen sie an, ist Ruhe. Legt er sie nach hinten und kippt zurück, rollt er gleich los. Steht er gerade und stellt sie
 * ringsum gleich lang auf, sticht er nach beiden Seiten zu. Zeigt er den Bauch, ist er offen.
 */

const DRY: Ramp = [0x101a22, 0x21363f, 0x3d5f66, 0x6d938e, 0xb9d0bb];
const WET: Ramp = [0x071a24, 0x0d3846, 0x18626c, 0x36998f, 0x9be0c2];
const BELLY: Ramp = [0x4d2c36, 0x86505a, 0xbd8080, 0xe2b3a2, 0xf6dcc4];
const BARE = 0xdcecd8;

const WIDTH = 72;
const HEIGHT = 60;
const RADIUS = 8.5;

/** Ein Ort auf der Kugel, solange sie steht: vorn rechts, unten, zum Betrachter. */
interface Place {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
/** Gleichmäßig verteilt, damit er aus jeder Richtung gleich stachelig ist. Um den Bauch bleibt es frei. */
const SPINES: readonly Place[] = Array.from({ length: 58 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 58;
  const round = Math.sqrt(1 - y * y);
  const angle = i * 2.39996;
  return { x: Math.cos(angle) * round, y, z: Math.sin(angle) * round };
}).filter(({ x, y, z }) => y * 0.93 + z * 0.3 + x * 0.1 < 0.72);
const BELLY_AT: Place = { x: 0.1, y: 0.93, z: 0.35 };
const EYES: readonly Place[] = [{ x: 0.28, y: -0.1, z: 0.95 }, { x: 0.88, y: -0.1, z: 0.46 }];

/** Hier fehlen Stacheln: oben hinten, wo man es am Umriss sieht. */
const GAP: Place = { x: -0.5, y: -0.82, z: 0.28 };
/** Der eine lange, blasse Stachel. */
const PALE_SPINE: Place = { x: 0.42, y: -0.86, z: 0.29 };
/** Der Sprung läuft von oben zwischen den Augen vorbei nach hinten. */
const CRACK: readonly Place[] = [{ x: 0.1, y: -0.95, z: 0.3 }, { x: -0.22, y: -0.62, z: 0.75 }, { x: -0.02, y: -0.38, z: 0.92 }, { x: -0.42, y: -0.08, z: 0.9 }, { x: -0.3, y: 0.28, z: 0.91 }];

interface Pose {
  readonly center: Vec2;
  /** So weit ist er gedreht. Positiv: nach vorn gerollt. */
  readonly roll: number;
  readonly squash: number;
  /** Länge der Stacheln. */
  readonly spines: number;
  /** Schlaff hängen sie, im Rollen legt sie der Schwung nach hinten. */
  readonly droop: number;
  readonly sweep: number;
  /** So weit kämmt er sie nach hinten oben, 0 bis 1: vorn kurz, hinten lang. */
  readonly comb?: number;
  /** Ringsum ein Kranz gleich langer, gerader Stacheln, 0 bis 1. */
  readonly crown?: number;
  readonly eyes: Eyes | "tucked";
  readonly danger: number;
  readonly glint?: number;
  /** Hier blitzt es, von der Mitte aus. Nach jeder Seite, die getroffen wird, einmal. */
  readonly glints?: readonly Vec2[];
  readonly spinning?: boolean;
  /** Der Bauch liegt frei und wölbt sich heraus, 0 bis 1. */
  readonly belly?: number;
}

const REST: Pose = { center: at(0, -11), roll: 0, squash: 0, spines: 6.5, droop: 0, sweep: 0.25, eyes: "open", danger: 0 };
/** Zurückgekippt wie ein Rad, das man aufzieht: vorn fast blank, hinten ein hoher Kamm. So rollt er gleich los. */
const WOUND: Pose = { center: at(-2, -13.5), roll: -0.7, squash: 0, spines: 11.5, droop: 0, sweep: 0, comb: 1, eyes: "tucked", danger: 1 };
/** Hoch auf den Spitzen, genau über seinem Platz, nach allen Seiten gleich. So sticht er gleich ringsum zu. */
const PLANTED: Pose = { center: at(0, -17), roll: 0, squash: 0, spines: 9, droop: 0, sweep: 0, crown: 1, eyes: "wild", danger: 1 };
/** Vom Aufprall umgekippt, der Bauch liegt frei. */
const TIPPED: Pose = { center: at(-1, -9), roll: -1.95, squash: 0.08, spines: 6.5, droop: 1, sweep: 0, eyes: "tucked", danger: 0, belly: 1 };

const blend = (a: Pose, b: Pose, t: number): Pose => ({
  center: at(lerp(a.center.x, b.center.x, t), lerp(a.center.y, b.center.y, t)),
  roll: lerp(a.roll, b.roll, t),
  squash: lerp(a.squash, b.squash, t),
  spines: lerp(a.spines, b.spines, t),
  droop: lerp(a.droop, b.droop, t),
  sweep: lerp(a.sweep, b.sweep, t),
  comb: lerp(a.comb ?? 0, b.comb ?? 0, t),
  crown: lerp(a.crown ?? 0, b.crown ?? 0, t),
  eyes: t < 0.5 ? a.eyes : b.eyes,
  danger: lerp(a.danger, b.danger, t),
  belly: lerp(a.belly ?? 0, b.belly ?? 0, t),
});

const FRAMES = { idle: 12, moving: 8, announce: 14, attack: 8, open: 12, down: 8 } as const;

function poseOf({ phase, moving, wet, mark }: StrandedLook, t: number): Pose {
  const wave = Math.sin(t * TURN);
  switch (phase) {
    case "idle": {
      if (moving) return { ...REST, center: at(0, -11 - Math.abs(wave)), roll: 0.12 * wave, spines: 6.5 + 0.4 * wave };
      const breath = 0.5 - 0.5 * Math.cos(t * TURN);
      return { ...REST, center: at(0, -11 - breath * 0.6), spines: 6.2 + breath, eyes: t > 0.88 ? "shut" : "open" };
    }
    case "announce": {
      // Erst ducken. Ob er rollt oder zusticht, muss man danach ohne Farbe sehen.
      if (t < 0.08) return { ...REST, center: at(0, -10), squash: 0.14, spines: 3.5, eyes: "wild", danger: 0.5 };
      const shiver = t > 0.22 ? (Math.round(t * FRAMES.announce) % 2 === 0 ? 0.6 : -0.6) : 0;
      const glint = smooth(0.55, 0.9, t);
      if (wet) {
        // Er stemmt sich senkrecht hoch und bleibt stehen. Nur die Stacheln zittern.
        const up = blend(REST, PLANTED, smooth(0.02, 0.22, t));
        return { ...up, spines: up.spines + shiver, danger: Math.max(0.6, up.danger), glint, glints: [at(-20, 0), at(20, 0)] };
      }
      // Er kippt zurück und ruckt dabei immer weiter nach hinten.
      const back = blend(REST, WOUND, smooth(0.02, 0.22, t));
      const wound = smooth(0.25, 1, t);
      // Hinten sind sie ihm abgebrochen, darum kippt er tiefer.
      const sunk = mark === "broken-spines" ? 3 * smooth(0.02, 0.22, t) : 0;
      return { ...back, center: at(back.center.x - wound * 2 + shiver, back.center.y + sunk), roll: back.roll - wound * 0.7, spines: back.spines + shiver * 0.8, danger: Math.max(0.6, back.danger), glint, glints: [at(14, 1)] };
    }
    case "attack":
      // Eine ganze Drehung je Durchgang, das passt zu rund vier Feldern Weg.
      return { center: at(0, -12), roll: t * TURN, squash: 0, spines: 7, droop: 0, sweep: -0.75, eyes: "tucked", danger: 1, spinning: true };
    case "open": {
      // Er kippt nach dem Aufprall noch zweimal nach und bleibt dann liegen. Zum Schluss wälzt er sich zurück.
      const rock = Math.sin(t * TURN * 2.5) * 0.28 * Math.max(0, 1 - t * 1.5);
      const pant = Math.sin(t * TURN * 5) * 0.03;
      const lying = { ...TIPPED, roll: TIPPED.roll + rock, squash: TIPPED.squash + pant };
      return t > 0.82 ? blend(lying, REST, smooth(0.82, 1.04, t)) : lying;
    }
    case "down":
      return { ...TIPPED, roll: -2.75 + 0.16 * wave, spines: 4.6 + 0.8 * Math.sin(t * TURN * 2) };
  }
}

interface Skin {
  readonly shell: Ramp;
  readonly crust: StrandedLook["crust"];
  readonly wet: boolean;
  readonly hurt: boolean;
  /** Woran man genau diesen wiedererkennt. */
  readonly mark: string | undefined;
}

/** Wie dick das Salz hier liegt, 0 bis 1. Am Bauch haftet keines. */
function saltAt(crust: Skin["crust"], { x, y, z }: Place): number {
  if (crust === "none") return 0;
  const grain = noise(Math.atan2(y, x) * 2.4 + 30, z * 3.2 + 30, 931);
  return clamp(((crust === "fading" ? 0.36 : 0.8) - grain) * 5 + 0.5);
}

/** Vom Bild auf die Kugel, zurückgedreht: So wandert das Muster beim Rollen mit. */
const turnBack = (roll: number, x: number, y: number, z: number): Place => ({ x: x * Math.cos(roll) + y * Math.sin(roll), y: y * Math.cos(roll) - x * Math.sin(roll), z });
const turn = (roll: number, { x, y, z }: Place): Place => ({ x: x * Math.cos(roll) - y * Math.sin(roll), y: x * Math.sin(roll) + y * Math.cos(roll), z });
const facing = (a: Place, b: Place) => a.x * b.x + a.y * b.y + a.z * b.z;
/** Abstand zum Sprung auf der Kugel. */
const fromCrack = (spot: Place) =>
  CRACK.slice(1).reduce((near, end, i) => {
    const start = CRACK[i] ?? end;
    const [dx, dy, dz] = [end.x - start.x, end.y - start.y, end.z - start.z];
    const t = clamp(((spot.x - start.x) * dx + (spot.y - start.y) * dy + (spot.z - start.z) * dz) / (dx * dx + dy * dy + dz * dz));
    return Math.min(near, Math.hypot(spot.x - start.x - dx * t, spot.y - start.y - dy * t, spot.z - start.z - dz * t));
  }, 9);

function ballColor(skin: Skin, { center, roll }: Pose, { x, y, level }: Spot): number {
  const [nx, ny] = [clamp((x - center.x) / RADIUS, -1, 1), clamp((y - center.y) / RADIUS, -1, 1)];
  const spot = turnBack(roll, nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
  const soft = facing(spot, BELLY_AT);
  let color: number;
  if (soft > 0.68) {
    // Der Bauch: fünf Falten laufen auf den Mund zu.
    const angle = Math.atan2(spot.z - BELLY_AT.z, spot.x - BELLY_AT.x);
    const isFold = soft < 0.94 && Math.abs(Math.sin(angle * 2.5)) < 0.22;
    color = soft > 0.965 ? INK : pick(BELLY, level * 0.9 + 0.12 - (isFold ? 0.3 : 0), x, y, 0.25);
  } else {
    color = pick(skin.shell, level * 0.7, x, y, 0.35);
    if (hash(Math.round(spot.x * 6), Math.round(spot.y * 6), 932) > 0.8) color = mix(color, skin.shell[3] ?? 0, 0.5);
    if (saltAt(skin.crust, spot) > 0.5) {
      const isCrack = skin.crust === "cracked" && Math.abs(Math.abs((spot.x * 2.6 + Math.abs(((spot.y * 2.5 + 4) % 1) - 0.5)) % 1) - 0.5) < 0.14;
      color = isCrack ? (skin.shell[0] ?? 0) : pick(SALT, level * 0.8 + 0.18, x, y, 0.25);
    }
  }
  if (skin.mark === "missing-spine" && facing(spot, GAP) > 0.86) color = pick(PALE, 0.25 + level * 0.6, x, y, 0.15);
  if (skin.mark === "crack") {
    const away = fromCrack(spot);
    if (away < 0.2) color = away < 0.09 ? INK : pick(PALE, 0.3 + level * 0.6, x, y, 0.15);
  }
  if (skin.wet && level > 0.95 && skin.mark !== "missing-spine") color = GLOSS;
  return skin.hurt ? mix(color, HURT, 0.55) : color;
}

/** Der weiche Bauch, wenn er oben liegt: groß, blass und ohne einen einzigen Stachel. Hierhin schlägt man. */
function paintBelly(canvas: Canvas, { hurt }: Skin, { center, roll }: Pose, amount: number): void {
  const angle = Math.atan2(BELLY_AT.y, BELLY_AT.x) + roll;
  const middle = point(center, angle, 3.6);
  const tint = (color: number) => (hurt ? mix(color, HURT, 0.45) : color);
  new Body().dome(middle, 5.4 * amount, 7.4 * amount, angle).paint(canvas, ({ x, y, level, along, across }) => {
    const isFold = Math.abs(Math.sin(Math.atan2(across * 0.7, along - 1) * 2.5)) < 0.2 && Math.hypot(along - 1, across * 0.7) > 2;
    return tint(pick(BELLY, level * 0.8 + 0.24 - (isFold ? 0.32 : 0), x, y, 0.2));
  }, 0.55);
  if (amount < 0.7) return;
  const mouth = point(middle, angle, 1.2);
  new Body().dome(mouth, 1.3, 1.9, angle).paint(canvas, () => tint(BELLY[0] ?? 0), 0);
  canvas.set(mouth.x, mouth.y, INK);
}

/** Dorthin kämmt er die Stacheln beim Zurückkippen. */
const COMB = { x: 0.75, y: 0.4 };
/** So viele Stacheln hat der Kranz, von Boden zu Boden. */
const CROWN = 13;

/** Der Kranz steht gleichmäßig und links wie rechts gleich, damit man sieht: Hier trifft es auf beiden Seiten. */
function paintCrown(canvas: Canvas, skin: Skin, { center, spines }: Pose, amount: number): void {
  const tint = (color: number) => (skin.hurt ? mix(color, HURT, 0.45) : color);
  for (let i = 0; i < CROWN; i++) {
    const angle = -Math.PI / 2 + ((i - (CROWN - 1) / 2) / (CROWN - 1)) * TURN * 0.74;
    const spot: Place = { x: Math.cos(angle), y: Math.sin(angle), z: 0 };
    // Auch hier erkennt man genau diesen wieder.
    if (skin.mark === "missing-spine" && facing(spot, GAP) > 0.8) continue;
    const isBroken = skin.mark === "broken-spines" && spot.x < -0.05;
    // Auf den beiden äußersten steht er.
    const isFoot = i === 0 || i === CROWN - 1;
    const length = isFoot ? (-1 - center.y) / spot.y - RADIUS : (spines + 6) * amount * (isBroken ? 0.55 : 1);
    const [root, tip] = [point(center, angle, RADIUS * 0.8), point(center, angle, RADIUS + length)];
    const middle = at(lerp(root.x, tip.x, 0.7), Math.min(-1, lerp(root.y, tip.y, 0.7)));
    canvas.line(root.x, root.y, middle.x, middle.y, tint(skin.shell[2] ?? 0), 2);
    if (isBroken) canvas.rect(Math.round(tip.x) - 1, Math.min(-2, Math.round(tip.y) - 1), 2, 2, tint(PALE[3] ?? 0));
    else canvas.line(middle.x, middle.y, tip.x, Math.min(-1, tip.y), tint(skin.shell[4] ?? 0));
  }
}

/** Stacheln vor oder hinter der Kugel. */
function paintSpines(canvas: Canvas, skin: Skin, { center, roll, spines, droop, sweep, comb = 0 }: Pose, inFront: boolean): void {
  const all = SPINES.map((spine) => ({ spine, now: turn(roll, spine) })).filter(({ now }) => now.z >= 0 === inFront);
  for (const { spine, now } of all.toSorted((a, b) => a.now.z - b.now.z)) {
    if (skin.mark === "missing-spine" && facing(spine, GAP) > 0.72) continue;
    if (skin.mark === "crack" && fromCrack(spine) < 0.34) continue;
    // Auf der hinteren Hälfte sind sie abgebrochen, kurz und mit hellen Enden.
    const isBroken = skin.mark === "broken-spines" && spine.x < -0.05;
    const root = at(center.x + now.x * RADIUS * 0.9, center.y + now.y * RADIUS * 0.9);
    const flat = Math.hypot(now.x, now.y);
    const salt = saltAt(skin.crust, spine);
    // Mit Salz verklebt sind sie kürzer und stumpf, daran sieht man die Kruste schon am Umriss.
    const length = spines * (0.45 + 0.55 * flat) * (salt > 0.5 ? 0.72 : 1) * (0.86 + 0.28 * hash(Math.round(spine.x * 50), Math.round(spine.y * 50), 933)) * (isBroken ? 0.42 : 1);
    const angle = Math.atan2(now.y, now.x) + sweep;
    const bend = at((Math.cos(angle) - comb * COMB.x) * length, (Math.sin(angle) - comb * COMB.y) * length + droop * 3.2);
    const tip = at(root.x + bend.x, Math.min(-1, root.y + bend.y));
    const lit = clamp(0.62 - 0.3 * now.x * 0.6 - 0.45 * now.y);
    const shade = inFront ? 0 : 0.4;
    const tint = (color: number) => (skin.hurt ? mix(color, HURT, 0.45) : mix(color, INK, shade));
    const middle = at(lerp(root.x, tip.x, 0.55), lerp(root.y, tip.y, 0.55));
    if (isBroken) {
      canvas.line(root.x, root.y, tip.x, tip.y, tint(pick(skin.shell, lit * 0.8, root.x, root.y, 0.2)), 2);
      canvas.rect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2, tint(PALE[3] ?? 0));
      continue;
    }
    if (salt > 0.5) {
      canvas.line(root.x, root.y, tip.x, tip.y, tint(pick(SALT, lit * 0.7 + 0.1, tip.x, tip.y, 0.2)), 2);
      canvas.set(tip.x, tip.y, tint(SALT[4] ?? 0));
      continue;
    }
    canvas.line(root.x, root.y, middle.x, middle.y, tint(pick(skin.shell, lit * 0.7, root.x, root.y, 0.2)), 2);
    canvas.line(middle.x, middle.y, tip.x, tip.y, tint(pick(skin.shell, 0.45 + lit * 0.5, tip.x, tip.y, 0.2)));
  }
}

/** Dick, blass und viel länger als die anderen. An ihm hält kein Salz. */
function paintPaleSpine(canvas: Canvas, { hurt }: Skin, { center, roll, spines, droop, sweep }: Pose): void {
  const now = turn(roll, PALE_SPINE);
  const root = at(center.x + now.x * RADIUS * 0.8, center.y + now.y * RADIUS * 0.8);
  const angle = Math.atan2(now.y, now.x) + sweep * 0.6;
  const length = Math.min(15, spines * 0.7 + 7);
  const tip = at(root.x + Math.cos(angle) * length, Math.min(-1, root.y + Math.sin(angle) * length + droop * 2));
  new Body().limb(root, tip, 1.7, 0.8).paint(canvas, ({ x, y, level }) => {
    const color = pick(PALE, 0.3 + level * 0.65, x, y, 0.1);
    return hurt ? mix(color, HURT, 0.45) : color;
  }, 0.4);
}

/** Schlieren hinter der rollenden Kugel und ein Kranz, der sich mitdreht. */
function paintSpin(glow: Canvas, { center, roll }: Pose): void {
  for (const [offset, radius] of [[0, 15.5], [TURN / 3, 13.5], [(2 * TURN) / 3, 15.5]] as const) {
    for (let i = 0; i < 22; i++) {
      for (const thick of [0, 0.8]) {
        const spot = point(center, roll + offset - i * 0.055, radius - thick);
        if (spot.y <= -0.5) glow.wash(spot.x, spot.y, DANGER, 1 - i / 24, 6);
      }
    }
  }
  for (const [y, length] of [[-8, 9], [0, 13], [8, 8]] as const) {
    for (let i = 0; i < length; i++) glow.wash(center.x - 18 - i, center.y + y, DANGER, 0.85 * (1 - i / length), 6);
  }
}

function drawFrame(look: StrandedLook, t: number): Beast {
  const beast = new Beast(WIDTH, HEIGHT);
  const { canvas, danger: glow } = beast;
  const { rescued, hurt } = look;
  const wet = look.wet || rescued;
  const crust = rescued ? "none" : look.crust;
  const skin: Skin = { shell: wet ? WET : DRY, crust, wet, hurt, mark: look.mark };
  const posed = poseOf(look, t);
  const pose: Pose = hurt ? { ...posed, center: at(posed.center.x - 2, posed.center.y), squash: posed.squash + 0.1, eyes: posed.eyes === "tucked" ? "tucked" : "shut" } : posed;
  const { center, roll, squash } = pose;
  paintSpines(canvas, skin, pose, false);
  if (pose.crown) paintCrown(canvas, skin, pose, pose.crown);
  new Body().dome(center, RADIUS * (1 + squash), RADIUS * (1 - squash), 0).paint(canvas, (spot) => ballColor(skin, pose, spot), 0.4);
  paintSpines(canvas, skin, pose, true);
  if (look.mark === "pale-spine") paintPaleSpine(canvas, skin, pose);
  if (rescued) paintTuft(canvas, [-4, 0, 4].map((x) => at(center.x + x, center.y - RADIUS - 2)), t);
  if ((pose.belly ?? 0) > 0.3) paintBelly(canvas, skin, pose, pose.belly ?? 0);
  if (pose.eyes !== "tucked") {
    for (const eye of EYES) {
      const now = turn(roll, eye);
      if (now.z <= 0) continue;
      paintEye(canvas, at(center.x + now.x * RADIUS, center.y + now.y * RADIUS), pose.eyes, skin.shell[0] ?? 0, pose.danger, glow);
    }
  }
  if (look.wet && !rescued) beast.drip([at(-9, -9), at(1, -8), at(10, -9)], t);
  beast.outline({ ...look, crust }, BARE, pose.danger);
  if (pose.spinning) paintSpin(glow, pose);
  for (const { x, y } of pose.glints ?? []) if (pose.glint) beast.glint(at(center.x + x, center.y + y), pose.glint);
  return beast;
}

export function drawUrchin(look: StrandedLook): readonly Beast[] {
  const frames = FRAMES[look.phase === "idle" && look.moving ? "moving" : look.phase];
  return Array.from({ length: frames }, (_, i) => drawFrame(look, i / frames));
}
