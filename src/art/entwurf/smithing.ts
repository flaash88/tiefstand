import type { PixelImage, PlayerLook, Vec2 } from "../../contracts";
import { drawStanding, RIM, type Stance } from "../landscape/figure";
import { AMBER, GLOW, HOT, INK, IRON, WOOD } from "../stilprobe/palette";
import { type Canvas, clamp, hash, smooth } from "../stilprobe/pixels";
import { ANVIL, FIRE } from "../things/stations";
import { paintPiece, pieceCells, pieceGrip, pieceHeight, type PieceKind, pieceTarget } from "./workpiece";

/**
 * Entwurf für M39: das Schmieden nach Daniels Wahl, „Nach der Glut“. Nur Bilder. Im Spiel entscheidet der Kern, ob ein Schlag sitzt.
 *
 * Die Kamera kommt doppelt so nah. Eine helle Stelle wandert durch das Eisen, man schlägt, wenn sie unter dem Hammer liegt.
 */
type Phase = "heat" | "carry" | "raise" | "hold" | "strike" | "recover" | "quench" | "show";
interface Beat {
  readonly phase: Phase;
  readonly seconds: number;
  /** Glut am Ende des Abschnitts. */
  readonly heat: number;
  readonly good?: boolean;
  readonly last?: boolean;
}

/** `after`: So lange dauert es, bis es weitergeht. Den Hammer wegzuhängen braucht länger, als neu auszuholen. */
const blow = (good: boolean, heat: number, after = 0.35, last = false): readonly Beat[] => [
  { phase: "raise", seconds: 0.35, heat: heat + 0.1 },
  { phase: "hold", seconds: last ? 0.95 : 0.8, heat: heat + 0.05, good },
  { phase: "strike", seconds: 0.1, heat: heat + 0.04, good, last },
  { phase: "recover", seconds: after, heat, good, last },
];
/** Erst drei Schläge, einer davon daneben. Dann ist das Eisen zu kalt und kommt noch einmal ins Feuer. */
export const BEATS: readonly Beat[] = [
  { phase: "heat", seconds: 2, heat: 1 },
  { phase: "carry", seconds: 0.45, heat: 0.98 },
  ...blow(true, 0.84),
  ...blow(false, 0.66),
  ...blow(true, 0.46, 0.5),
  { phase: "carry", seconds: 0.45, heat: 0.3 },
  { phase: "heat", seconds: 1.7, heat: 1 },
  { phase: "carry", seconds: 0.45, heat: 0.98 },
  ...blow(true, 0.82),
  ...blow(true, 0.6, 0.7, true),
  { phase: "quench", seconds: 1.4, heat: 0 },
  { phase: "show", seconds: 1.7, heat: 0 },
];
export const BLOWS = BEATS.filter(({ phase }) => phase === "strike").length;
export const SECONDS = BEATS.reduce((sum, { seconds }) => sum + seconds, 0);

export interface Moment {
  readonly phase: Phase;
  /** 0 bis 1 im Abschnitt. */
  readonly along: number;
  readonly seconds: number;
  readonly heat: number;
  readonly kind: PieceKind;
  /** Wie weit es geformt ist, 0 bis 1. Auch ein schlechter Schlag formt weiter, er kostet nur das eigene Zeichen. */
  readonly progress: number;
  /** Wo die helle Stelle steht, 0 links bis 1 rechts. */
  readonly spot: number;
  readonly good: boolean;
  readonly last: boolean;
  /** Sekunden seit dem letzten Treffer, und ob er saß. */
  readonly since: { readonly seconds: number; readonly good: boolean; readonly last: boolean; readonly count: number } | null;
  readonly before: Phase | null;
  readonly after: Phase | null;
}

export function smithAt(seconds: number, kind: PieceKind = "hook"): Moment {
  let [from, heat, count] = [0, 0.05, 0];
  let since: Moment["since"] = null;
  for (const [i, beat] of BEATS.entries()) {
    const isStruck = seconds >= from + beat.seconds;
    if (beat.phase === "strike" && isStruck) {
      count++;
      since = { seconds: seconds - from - beat.seconds, good: beat.good ?? false, last: beat.last ?? false, count };
    }
    if (!isStruck || i === BEATS.length - 1) {
      const along = clamp((seconds - from) / beat.seconds);
      const holds = beat.phase === "hold" ? along : beat.phase === "raise" ? 0 : 1;
      const progress = count / BLOWS;
      // Beim Treffer steht die Stelle genau unter dem Hammer, beim Fehlschlag ist sie schon vorbei.
      const target = pieceTarget(kind, progress);
      const spot = 0.02 + holds * (((beat.good ?? true) ? target : target + 0.36) - 0.02);
      return { phase: beat.phase, along, seconds, heat: heat + (beat.heat - heat) * along, kind, progress, spot, good: beat.good ?? false, last: beat.last ?? false, since, before: BEATS[i - 1]?.phase ?? null, after: BEATS[i + 1]?.phase ?? null };
    }
    from += beat.seconds;
    heat = beat.heat;
  }
  throw new Error("Kein Abschnitt");
}

/** Wie weit das Eisen beim Ausholen zurücktritt, damit die helle Stelle auffällt. Kommt und geht weich. */
const focusOf = ({ phase, along }: Moment) => (phase === "raise" ? smooth(0, 1, along) : phase === "hold" || phase === "strike" ? 1 : phase === "recover" ? smooth(0.5, 0, along) : 0);

/** Zange: zwei Schenkel, vorn das Maul. */
function paintTongs(canvas: Canvas, hand: Vec2, mouth: Vec2): void {
  canvas.line(hand.x, hand.y, mouth.x, mouth.y, INK, 3);
  canvas.line(hand.x - 1, hand.y, mouth.x, mouth.y, 0xb8c8c0);
  canvas.line(hand.x - 1, hand.y + 1, mouth.x - 2, mouth.y + 1, IRON[3] ?? 0);
}

const HAMMER = 11;
function paintForgeHammer(canvas: Canvas, hand: Vec2, angle: number): Vec2 {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const spot = (far: number, across: number): Vec2 => ({ x: hand.x + far * cos - across * sin, y: hand.y + far * sin + across * cos });
  const [from, to] = [spot(-3, 0), spot(HAMMER - 1, 0)];
  canvas.line(from.x, from.y, to.x, to.y, INK, 3);
  for (let a = HAMMER - 4; a <= HAMMER + 2; a += 0.5) for (let c = -5; c <= 5; c += 0.5) canvas.set(spot(a, c).x, spot(a, c).y, INK);
  canvas.line(from.x, from.y, to.x, to.y, WOOD[5] ?? 0);
  for (let a = HAMMER - 3; a <= HAMMER + 1; a += 0.5) {
    for (let c = -4; c <= 4; c += 0.5) canvas.set(spot(a, c).x, spot(a, c).y, Math.abs(c) > 3 ? 0xd5e2da : (IRON[4] ?? 0));
  }
  return spot(HAMMER - 1, 0);
}

const at = (x: number, y: number): Vec2 => ({ x, y });
const LOOK: PlayerLook = { slot: 0, local: true };
const SHOULDER = { x: 2, y: -17 };
/**
 * Der Hammer in drei Haltungen. `hand` und `elbow` zählen von der Schulter aus. In Ruhe hängt er am Bein. Der Winkel ist eine ganze Drehung
 * kleiner, darum schwingt er hinter dem Rücken hoch und nicht durch das Eisen.
 */
const REST = { angle: 1.6 - 2 * Math.PI, hand: at(-1, 3.5), elbow: at(-2, 2) } as const;
/** So liegt er mitten auf dem Stück auf, je dicker es ist, desto höher. */
const downOn = (height: number): Hold => ({ angle: 0.12, hand: at(9, -3.2 - height), elbow: at(3, 0) });
/** Vor dem Visier statt daneben, sonst verdeckt der Helm den Arm. */
const UP = { angle: -1.75, hand: at(10, -9), elbow: at(7, -1) } as const;
type Hold = { readonly angle: number; readonly hand: Vec2; readonly elbow: Vec2 };
const between = (from: Hold, to: Hold, along: number): Hold => {
  const ease = (a: number, b: number) => a + (b - a) * along;
  return { angle: ease(from.angle, to.angle), hand: at(ease(from.hand.x, to.hand.x), ease(from.hand.y, to.hand.y)), elbow: at(ease(from.elbow.x, to.elbow.x), ease(from.elbow.y, to.elbow.y)) };
};

function holdOf({ phase, along, good, before, after, kind, progress }: Moment): Hold {
  const down = downOn(pieceHeight(kind, progress));
  // Zwischen zwei Schlägen schwebt er eine Handbreit darüber.
  const ready = between(down, UP, 0.3);
  if (phase === "raise") return between(before === "carry" ? REST : ready, UP, smooth(0, 1, along));
  if (phase === "hold") return UP;
  if (phase === "strike") return between(UP, down, along ** 2);
  if (phase !== "recover") return REST;
  // Ein guter Schlag federt zurück, ein schlechter bleibt liegen.
  const sprung = between(down, ready, good ? smooth(0, 0.35, along) : smooth(0.45, 1, along));
  return after === "carry" || after === "quench" ? between(sprung, REST, smooth(0.3, 1, along)) : sprung;
}
/** Ellbogen auf halbem Weg, etwas nach unten gedrückt. */
const armTo = (hand: Vec2): readonly [Vec2, Vec2] => [at(hand.x * 0.5 - 0.5, hand.y * 0.5 + 2), hand];

export interface SmithPicture {
  readonly figure: PixelImage;
  /** Füße der Figur, von der linken Kante der Esse aus. */
  readonly feet: number;
  /** Mitte des Hammerkopfs, von den Füßen aus. */
  readonly head: Vec2;
}

/** Wie weit die Figur vor der Esse nach rechts gerückt ist, 0 am Amboss, 1 am Feuer. */
function reachOf({ phase, along, after }: Moment): number {
  if (phase === "heat") return 1;
  if (phase === "carry") return smooth(0, 1, after === "heat" ? along : 1 - along);
  // Zum Eimer ist es nur ein halber Schritt.
  return phase === "quench" ? smooth(0, 0.3, along) / 2 : phase === "show" ? 0.5 : 0;
}

/** Füße der Figur am Amboss und am Feuer. Am Amboss steht sie so weit weg, dass man die Zange sieht. */
const feetOf = (moment: Moment) => -11 + reachOf(moment) * 16;

interface Lie {
  /** Mitte der Unterkante, von der linken Kante der Esse aus. */
  readonly at: Vec2;
  readonly turn: number;
}
const mixAt = (from: Vec2, to: Vec2, along: number): Vec2 => at(from.x + (to.x - from.x) * along, from.y + (to.y - from.y) * along);

/** Wo das Werkstück gerade ist. Beim Abschrecken und Zeigen hängt es an der Zange, darum zählt dort der Griff. */
export function pieceAt(moment: Moment): Lie {
  const { phase, along, kind, progress } = moment;
  if (phase !== "quench" && phase !== "show") {
    const near = reachOf(moment);
    return { at: at(ANVIL.x + (FIRE.x - 2 - ANVIL.x) * near, ANVIL.y + (FIRE.y - ANVIL.y) * near - Math.sin(near * Math.PI) * 5), turn: 0 };
  }
  const grip = pieceGrip(kind, progress);
  const cells = pieceCells(kind, progress);
  // Hochkant hängt es mit dem gehaltenen Ende nach oben, mitten über dem Eimer.
  const overX = BUCKET_AT.x + Math.min(...cells.map(({ y }) => y)) / 2 - grip.y;
  const lifted = at(overX, WATER_LINE - 3 - (Math.max(...cells.map(({ x }) => x)) - grip.x));
  const dipped = at(overX, WATER_LINE - 4);
  const shown = at(feetOf(moment) + 12, -23);
  const held =
    phase === "quench"
      ? along < 0.3
        ? mixAt(at(ANVIL.x + grip.x, ANVIL.y + grip.y), lifted, smooth(0, 0.3, along))
        : mixAt(lifted, dipped, smooth(0.3, 0.5, along))
      : along < 0.2
        ? mixAt(dipped, lifted, smooth(0, 0.2, along))
        : mixAt(lifted, shown, smooth(0.2, 0.42, along));
  const turn = (Math.PI / 2) * (phase === "quench" ? smooth(0.05, 0.3, along) : smooth(0.42, 0.2, along));
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { at: at(held.x - (grip.x * cos - grip.y * sin), held.y - (grip.x * sin + grip.y * cos)), turn };
}

/** Wo die Zange zupackt, auch wenn das Stück gedreht ist. */
export function gripAt(moment: Moment): Vec2 {
  const { at: piece, turn } = pieceAt(moment);
  const grip = pieceGrip(moment.kind, moment.progress);
  return at(piece.x + grip.x * Math.cos(turn) - grip.y * Math.sin(turn), piece.y + grip.x * Math.sin(turn) + grip.y * Math.cos(turn));
}

/** Alles, was das Licht der Esse trifft: die Figur samt Hammer und Zange. Der Ort zählt von ihren Füßen aus. */
export function drawSmith(moment: Moment): SmithPicture {
  const { phase, along, seconds } = moment;
  const feet = feetOf(moment);
  const isShown = phase === "show";
  const bob = phase === "strike" || (phase === "recover" && along < 0.3) ? 2 : phase === "hold" ? 0 : 1;
  const shoulder = at(SHOULDER.x, SHOULDER.y + bob);
  const { angle, hand, elbow } = holdOf(moment);
  const grip = gripAt(moment);
  const mouth = at(grip.x - feet, grip.y);
  const held = at(Math.min(9, mouth.x - shoulder.x - 7), clamp(mouth.y - shoulder.y, -8, 6));
  // Zum Zeigen rutscht die Hand an der Zange entlang bis ans kalte Stück.
  const other = isShown ? mixAt(held, at(mouth.x - shoulder.x, mouth.y - shoulder.y + 1), smooth(0.42, 0.55, along)) : held;
  const isWalking = phase === "carry" || (phase === "quench" && along < 0.3);
  const step = Math.sin((phase === "quench" ? along / 0.3 : along * 2) * Math.PI);
  const stance: Stance = {
    lean: isShown ? 0 : 2,
    bob,
    legs: isWalking ? [[at(step * 2, 4), at(step * 5, 9)], [at(-step * 2, 4), at(-step * 5, 9)]] : [[at(-3, 4), at(-5, 9)], [at(3, 4), at(4, 9)]],
    arms: [[elbow, hand], armTo(other)],
    scarf: phase === "strike" ? at(-10, 3) : at(-8, 10),
    phase: (seconds * 0.9) % 1,
  };
  let head: Vec2 = at(0, 0);
  const figure = drawStanding(stance, LOOK, RIM, {
    after: (canvas) => {
      const tongs = at(shoulder.x + other.x, shoulder.y + other.y);
      if (!isShown || along < 0.53) paintTongs(canvas, tongs, mouth);
      head = paintForgeHammer(canvas, at(shoulder.x + hand.x, shoulder.y + hand.y), angle);
      if (!isShown) return;
      const { at: piece, turn } = pieceAt(moment);
      paintPiece(canvas, at(piece.x - feet, piece.y), { kind: moment.kind, progress: 1, heat: 0, isMarked: true, turn, water: along < 0.2 ? WATER_LINE : Infinity, shine: along > 0.6 && along < 0.95 ? (along - 0.6) / 0.35 : -1 });
      // Die Finger liegen vorn um das Metall.
      if (along > 0.53) canvas.rect(Math.round(mouth.x), Math.round(mouth.y), 2, 2, 0xd8b48c);
    },
  });
  return { figure, feet, head };
}

/** Der Eimer zum Abschrecken steht vor dem Amboss, von der linken Kante der Esse aus. Er ist so weit, dass auch der Haken hineinpasst. */
export const BUCKET_AT = { x: 22, y: 0 } as const;
/** So weit reicht das Wasser im Eimer nach links und rechts von seiner Mitte, und so hoch steht es. */
export const BUCKET_HALF = 6;
const WATER_LINE = -8;
export function paintQuenchBucket(canvas: Canvas, { x, y }: Vec2): void {
  const rows = ["kkkkkkkkkkkkkkk", "kwwwwwwwwwwwwwk", "klmmmmmmmmmmmdk", "ksssssssssssssk", ".klmmmmmmmmmdk.", ".klmmmmmmmmmdk.", ".ksssssssssssk.", ".klmmmmmmmmmdk.", "..kkkkkkkkkkk.."];
  canvas.sprite(x - 7, y - 9, rows, { k: INK, w: 0x82c9b5, l: WOOD[5] ?? 0, m: WOOD[4] ?? 0, d: WOOD[2] ?? 0, s: 0x8aa099 });
}

/** Was selbst leuchtet: Eisen, Funken, der Blitz des Treffers. Liegt über dem Licht. `x`, `y`: linke Kante und Boden der Esse. */
export function paintHeat(canvas: Canvas, { x, y }: Vec2, moment: Moment): void {
  const { phase, along, since, kind, progress, heat, spot } = moment;
  const { at: piece, turn } = pieceAt(moment);
  if (phase !== "show") {
    paintPiece(canvas, at(x + piece.x, y + piece.y), { kind, progress, heat, spot, focus: focusOf(moment), turn, water: phase === "quench" && along > 0.3 ? y + WATER_LINE : Infinity });
    // Die Backen der Zange liegen vorn. So sieht man, dass sie zugreift.
    const grip = gripAt(moment);
    for (const d of [-1, 0]) canvas.set(x + grip.x + d * Math.cos(turn), y + grip.y + d * Math.sin(turn), 0x9fb0aa);
  }
  // Die Funken springen aus der Fuge zwischen Hammer und Stück.
  const hit = at(x + ANVIL.x, y + ANVIL.y);
  if (phase === "raise" || phase === "hold") {
    // Zwei Kerben am Amboss sagen, wo der Hammer hinkommt. Sie werden hell, wenn die Stelle stimmt.
    const isRight = Math.abs(spot - pieceTarget(kind, progress)) < 0.1;
    for (const dx of [-4, 3]) canvas.rect(hit.x + dx, hit.y + 1, 2, 2, isRight ? HOT : 0x8a6236);
  }
  if (since && since.seconds < 0.8) paintSparks(canvas, at(hit.x, hit.y - pieceHeight(kind, progress)), since);
  if (phase === "quench" && along > 0.4) paintSteam(canvas, at(x + BUCKET_AT.x, y - 10), along);
}

function paintSparks(canvas: Canvas, { x, y }: Vec2, { seconds, good, last, count }: NonNullable<Moment["since"]>): void {
  // Der Blitz ist nur ein Strich in der Fuge. Das Stück bleibt immer zu sehen.
  if (seconds < 0.08 && good) canvas.rect(x - (last ? 8 : 6), y, last ? 17 : 13, 1, HOT);
  const amount = last ? 90 : good ? 48 : 7;
  for (let i = 0; i < amount; i++) {
    const [turn, speed, life] = [hash(i, count, 1971), hash(i, count, 1972), 0.22 + hash(i, count, 1973) * (last ? 0.48 : 0.34)];
    // Sie kommen nacheinander, auf einmal wäre es ein gelber Klumpen.
    const age = (seconds - hash(i, count, 1974) * 0.14) / life;
    if (age < 0 || age > 1) continue;
    const flown = age * life;
    // Gute Schläge sprühen flach zu beiden Seiten, ein schlechter lässt nur ein paar Brocken fallen.
    const side = i % 2 === 0 ? 1 : -1;
    const [vx, vy] = good ? [side * (28 + speed * 62), -(12 + turn * (last ? 95 : 66))] : [side * (8 + speed * 18), -(10 + turn * 18)];
    const [px, py] = [x + side * 2 + vx * flown, y + vy * flown + 130 * flown ** 2];
    if (py > y + 16 || (good && Math.hypot(px - x, py - y) < 8)) continue;
    canvas.set(px, py, good ? (age < 0.3 ? HOT : age < 0.65 ? AMBER : 0xc84a22) : 0x8c4a3a);
    // Ein kurzer Schweif, sonst sähe man nur Punkte.
    if (good && age < 0.6) canvas.line(px - vx * 0.03, py - (vy + 260 * flown) * 0.03, px, py, age < 0.3 ? GLOW : AMBER);
  }
}

function paintSteam(canvas: Canvas, { x, y }: Vec2, along: number): void {
  for (let i = 0; i < 16; i++) {
    const born = 0.4 + hash(i, 0, 1981) * 0.28;
    const age = (along - born) / 0.32;
    if (age < 0 || age > 1) continue;
    const [px, py] = [x + (hash(i, 1, 1981) - 0.5) * 9 + Math.sin(age * 4 + i) * 3, y - age * 24];
    const radius = 1.5 + age * 3.5;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (Math.hypot(dx, dy) < radius) canvas.wash(px + dx, py + dy, 0xe9e3c6, 0.5 * (1 - age));
  }
}
