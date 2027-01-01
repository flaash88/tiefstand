import type { BlowResult, ItemId, PixelImage, PlayerLook, SmithPicture, SmithView, Vec2 } from "../../contracts";
import { drawStanding, RIM, type Stance } from "../landscape/figure";
import { AMBER, GLOW, HOT, INK, IRON, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, hash, smooth } from "../stilprobe/pixels";
import { ANVIL, FIRE, paintFrontCoals } from "../things/stations";
import { paintPiece, pieceCells, pieceGrip, pieceHeight, type PieceKind, pieceTarget } from "./workpiece";

/**
 * Das Schmieden nach Daniels Wahl, „Nach der Glut“: Eine helle Stelle wandert durch das Eisen, man schlägt, wenn sie unter dem Hammer
 * liegt. Ob ein Schlag sitzt, entscheidet der Kern. Hier wird aus seinem Zustand nur das Bild, es gibt nichts zu merken.
 */
type Phase = "heat" | "carry" | "raise" | "hold" | "strike" | "recover" | "quench" | "show";

/** So lange dauert jeder Abschnitt, in Sekunden. Gezählt wird der Schlag schon beim Drücken, darum fällt der Hammer fast sofort. */
const CARRY = 0.45;
const RAISE = 0.35;
const STRIKE = 0.06;
const RECOVER = 0.35;
/** Nach dem letzten Schlag: Hammer weghängen, abschrecken, ansehen. */
const ENDING = [["strike", STRIKE], ["recover", 0.7], ["quench", 1.4], ["show", 1.7]] as const;
export const ENDING_SECONDS = ENDING.reduce((sum, [, seconds]) => sum + seconds, 0);

/** Was daraus wird, entscheidet die Form. Alles ohne eigene wird ein Beschlag. */
const PIECES: Readonly<Record<ItemId, PieceKind>> = { "boat-hook": "hook", "salt-hammer": "hammer", harpoon: "harpoon", pickaxe: "pickaxe" };
export const pieceOf = (item: ItemId): PieceKind => (Object.hasOwn(PIECES, item) ? (PIECES[item] ?? "fitting") : "fitting");

export interface Moment {
  readonly phase: Phase;
  /** 0 bis 1 im Abschnitt. */
  readonly along: number;
  /** Laufende Zeit, für alles, was weht. */
  readonly seconds: number;
  readonly heat: number;
  readonly kind: PieceKind;
  /** Wie weit es geformt ist, 0 bis 1. Auch ein schlechter Schlag formt weiter, er kostet nur das eigene Zeichen. */
  readonly progress: number;
  /** Wo die helle Stelle steht, 0 links bis 1 rechts. */
  readonly spot: number;
  /** Gerade ist der richtige Moment. */
  readonly isRight: boolean;
  /** Ob der Schlag saß, der gerade fällt. */
  readonly good: boolean;
  readonly isFine: boolean;
  /** Sekunden seit dem letzten Treffer, und ob er saß. */
  readonly since: { readonly seconds: number; readonly good: boolean; readonly last: boolean; readonly count: number } | null;
  /** Wo sie mit dem Eisen steht, 0 am Amboss bis 1 am Feuer, in gleichmäßigem Gang. */
  readonly near: number;
  /** Wie weit ausgeholt ist, und woher der Hammer kam: vom Bein oder aus der Schwebe nach einem Schlag. */
  readonly lift: Lift;
}
interface Lift {
  readonly from: "leg" | "blow";
  /** 0 bis 1. */
  readonly height: number;
}
const HANGING: Lift = { from: "leg", height: 0 };

const standing = ({ seconds, heat, item, blows }: SmithView) =>
  ({ seconds, heat, kind: pieceOf(item), good: blows.at(-1) === "good", isFine: false, isRight: false, spot: 0.02, near: 0, lift: HANGING });
/** `landed`: Sekunden, seit der Hammer aufliegt. */
const hitOf = ({ blows }: SmithView, landed: number, last: boolean): Moment["since"] =>
  landed < 0 || landed === Infinity || blows.length === 0 ? null : { seconds: landed, good: blows.at(-1) === "good", last, count: blows.length };

/** Wer schlägt, bevor das Eisen auf dem Amboss liegt, reißt es hin. Das dauert diesen Augenblick länger, sonst spränge es. */
const RUSH = 0.18;
/** Kurz bevor der Hammer aufschlägt, liegt es da. */
const rushed = (away: number, along: number) => away * (1 - clamp(along / 0.8));

interface Place {
  readonly near: number;
  readonly lift: Lift;
}
/** Was Weg und Hammer in so vielen Sekunden eines Abschnitts tun: am Feuer hin und Hammer weg, am Amboss her und ausholen. */
function moved({ near, lift }: Place, isHeating: boolean, seconds: number): Place {
  // Kommt sie genau am Ende an, darf die Rundung nicht von Bild zu Bild anders entscheiden.
  if (isHeating) return near + seconds / CARRY < 1 - 1e-6 ? { near: near + seconds / CARRY, lift } : { near: 1, lift: HANGING };
  const way = near * CARRY;
  return seconds < way ? { near: near - seconds / CARRY, lift } : { near: 0, lift: { from: lift.from, height: clamp(lift.height + (seconds - way) / RAISE) } };
}
const AFTER_BLOW: Place = { near: 0, lift: { from: "blow", height: 0 } };
/** Länger als jeder Abschnitt. Gilt, wo nichts angegeben ist. */
const LONG = 1000;

/**
 * Spielt nach, was bisher geschah, denn wo Figur und Hammer sind, hängt davon ab. `phases`: alle Abschnitte samt dem jetzigen. Sie wechseln
 * sich ab, `isHeating` gilt für den letzten. `blows`: Sekunden seit jedem Schlag, der älteste zuerst. Heraus kommt, wo sie jetzt ist, und
 * wie weit das Eisen beim letzten Schlag noch vom Amboss weg war.
 */
function replay(phases: readonly number[], isHeating: boolean, blows: readonly number[]): { readonly place: Place; readonly away: number } {
  let place: Place = { near: 0, lift: HANGING };
  let away = 0;
  let ago = phases.reduce((sum, seconds) => sum + seconds, 0);
  const walkTo = (until: number) => {
    let end = phases.reduce((sum, seconds) => sum + seconds, 0);
    for (const [i, seconds] of phases.entries()) {
      end -= seconds;
      const spent = ago - Math.max(end, until);
      if (spent <= 0) continue;
      place = moved(place, ((phases.length - 1 - i) % 2 === 0) === isHeating, spent);
      ago -= spent;
    }
  };
  for (const [i, blow] of blows.entries()) {
    walkTo(blow);
    away = place.near;
    const strike = STRIKE + away * RUSH;
    const next = blows[i + 1] ?? 0;
    // Kommt der nächste mitten hinein, geht es von dort weiter.
    place = { ...AFTER_BLOW, near: rushed(away, (blow - next) / strike) };
    ago = Math.min(ago, blow - strike - RECOVER);
  }
  walkTo(0);
  return { place, away };
}

/** So weit liegt die helle Stelle beim Schlag daneben: zu früh davor, zu spät dahinter. */
const MISSED: Readonly<Record<BlowResult, number>> = { good: 0, early: -0.25, late: 0.25 };

type Ending = Extract<SmithView, { readonly step: "done" }>;
/** Wie weit das Eisen beim allerletzten Schlag noch vom Amboss weg war. Mit ihm endete auch der letzte Abschnitt. */
const awayAtLast = ({ phases = [], sinceBlows }: Ending) => replay(phases, false, sinceBlows.slice(0, -1).map((seconds) => seconds - (sinceBlows.at(-1) ?? 0))).place.near;

/** Nach dem letzten Schlag. */
function endingOf(view: Ending): Moment {
  const sinceBlow = view.sinceBlows.at(-1) ?? ENDING_SECONDS;
  const away = awayAtLast(view);
  const since = sinceBlow - away * RUSH;
  const kind = pieceOf(view.item);
  const base = { ...standing(view), isFine: view.isFine, since: hitOf(view, since - STRIKE, true), lift: AFTER_BLOW.lift };
  if (since < STRIKE) {
    const along = sinceBlow / (STRIKE + away * RUSH);
    return { ...base, phase: "strike", along, near: rushed(away, along), progress: 1 - 1 / view.blowsNeeded, spot: pieceTarget(kind, 1) + MISSED[view.blows.at(-1) ?? "good"] };
  }
  let from = STRIKE;
  let index = 1;
  while (index < ENDING.length - 1 && since >= from + (ENDING[index]?.[1] ?? 0)) from += ENDING[index++]?.[1] ?? 0;
  const [phase, seconds] = ENDING[index] ?? ENDING[3];
  const along = clamp((since - from) / seconds);
  return { ...base, phase, along, heat: phase === "quench" ? view.heat * (1 - along) : phase === "show" ? 0 : view.heat, progress: 1, spot: pieceTarget(kind, 1) };
}

/** Was im Zustand des Kerns gerade zu sehen ist. */
export function momentOf(view: SmithView): Moment {
  if (view.step === "done") return endingOf(view);
  const { blows, blowsNeeded, sinceBlows, sincePhase, tuning } = view;
  const isHeating = view.step === "heating";
  const before = view.phases ?? (isHeating && blows.length === 0 ? [] : [LONG]);
  const { place, away } = replay([...before, sincePhase], isHeating, sinceBlows);
  const progress = Math.min(1, blows.length / blowsNeeded);
  const strike = STRIKE + away * RUSH;
  const sinceBlow = sinceBlows.at(-1) ?? Infinity;
  const landed = sinceBlow - strike;
  // Der Schlag fällt zu Ende, auch wenn das Eisen gerade dabei kalt geworden ist.
  if (landed < 0) {
    const along = sinceBlow / strike;
    const formed = Math.max(0, blows.length - 1) / blowsNeeded;
    return { ...standing(view), phase: "strike", along, near: rushed(away, along), progress: formed, spot: pieceTarget(pieceOf(view.item), formed) + MISSED[blows.at(-1) ?? "good"], since: null };
  }
  if (landed < RECOVER) return { ...standing(view), ...AFTER_BLOW, phase: "recover", along: landed / RECOVER, progress, since: hitOf(view, landed, false) };
  const base = { ...standing(view), ...place, progress, since: hitOf(view, landed, false) };
  const { near, lift } = place;
  if (isHeating) return near < 1 ? { ...base, phase: "carry", along: near } : { ...base, phase: "heat", along: 1 };
  if (near > 0) return { ...base, phase: "carry", along: 1 - near };
  // Beim richtigen Moment steht die Stelle genau unter dem Hammer. Danach wandert sie weiter und verlischt am Ende.
  const moment = view.momentInSeconds ?? tuning.beatSeconds;
  const spot = Math.min(1.2, 0.02 + (pieceTarget(base.kind, progress) - 0.02) * Math.max(0, 1 - moment / tuning.beatSeconds));
  const aimed = { ...base, spot, isRight: Math.abs(moment) <= tuning.windowSeconds };
  return lift.height < 1 ? { ...aimed, phase: "raise", along: lift.height } : { ...aimed, phase: "hold", along: 1 };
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

function holdOf({ phase, along, good, since, kind, progress, lift, near }: Moment): Hold {
  const down = downOn(pieceHeight(kind, progress));
  // Zwischen zwei Schlägen schwebt er eine Handbreit darüber.
  const ready = between(down, UP, 0.3);
  const lifted = between(lift.from === "leg" ? REST : ready, UP, smooth(0, 1, lift.height));
  if (phase === "raise") return lifted;
  if (phase === "hold") return UP;
  // Unterwegs senkt er sich ans Bein, und zwar so weit, wie sie vom Amboss weg ist.
  if (phase === "carry") return between(lifted, REST, smooth(0, 1, near));
  if (phase === "strike") return between(UP, down, along ** 2);
  if (phase !== "recover") return REST;
  // Ein guter Schlag federt zurück, ein schlechter bleibt liegen.
  const sprung = between(down, ready, good ? smooth(0, 0.35, along) : smooth(0.45, 1, along));
  return since?.last ? between(sprung, REST, smooth(0.3, 1, along)) : sprung;
}
/** Ellbogen auf halbem Weg, etwas nach unten gedrückt. */
const armTo = (hand: Vec2): readonly [Vec2, Vec2] => [at(hand.x * 0.5 - 0.5, hand.y * 0.5 + 2), hand];

interface Smith {
  readonly figure: PixelImage;
  /** Füße der Figur, von der linken Kante der Esse aus. */
  readonly feet: number;
  /** Mitte des Hammerkopfs, von den Füßen aus. */
  readonly head: Vec2;
}

/** Wie weit die Figur vor der Esse nach rechts gerückt ist, 0 am Amboss, 1 am Feuer. */
function reachOf({ phase, along, near }: Moment): number {
  // Zum Eimer ist es nur ein halber Schritt.
  return phase === "quench" ? smooth(0, 0.3, along) / 2 : phase === "show" ? 0.5 : smooth(0, 1, near);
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
export function drawSmith(moment: Moment, look: PlayerLook): Smith {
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
  const figure = drawStanding(stance, { ...look, breathless: false }, RIM, {
    // Der Eimer steht dahinter.
    before: (canvas) => paintQuenchBucket(canvas, at(BUCKET_AT.x - feet, 0)),
    after: (canvas) => {
      const tongs = at(shoulder.x + other.x, shoulder.y + other.y);
      if (!isShown || along < 0.53) paintTongs(canvas, tongs, mouth);
      head = paintForgeHammer(canvas, at(shoulder.x + hand.x, shoulder.y + hand.y), angle);
      if (!isShown) return;
      const { at: piece, turn } = pieceAt(moment);
      paintPiece(canvas, at(piece.x - feet, piece.y), { kind: moment.kind, progress: 1, heat: 0, isMarked: moment.isFine, turn, water: along < 0.2 ? WATER_LINE : Infinity, shine: moment.isFine && along > 0.6 && along < 0.95 ? (along - 0.6) / 0.35 : -1 });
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
    for (const dx of [-4, 3]) canvas.rect(hit.x + dx, hit.y + 1, 2, 2, moment.isRight ? HOT : 0x8a6236);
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

/** Platz für alles, was leuchtet, von der linken Kante der Esse und vom Boden aus. */
const LIGHT_BOX = { left: -50, top: -80, width: 120, height: 80 };

/** Ein Bild der schmiedenden Figur, dazu alles, was dabei leuchtet. */
export function drawSmithing(view: SmithView): SmithPicture {
  const moment = momentOf(view);
  const { figure, feet } = drawSmith(moment, view.look);
  const lights = new Canvas(LIGHT_BOX.width, LIGHT_BOX.height, LIGHT_BOX.left, LIGHT_BOX.top);
  paintHeat(lights, at(0, 0), moment);
  // In der Blechwanne liegt das Eisen zwischen den Kohlen. Die anderen Essen haben vorn eine Kante aus Stein.
  const isInFire = moment.phase === "heat" || (moment.phase === "carry" && reachOf(moment) > 0.8);
  if (view.level <= 1 && isInFire) paintFrontCoals(lights, at(0, 0), { heat: 0.9, phase: view.seconds % 1 });
  return { figure, feet, lights: lights.toImage(), lightsLeft: LIGHT_BOX.left, isOver: view.step === "done" && (view.sinceBlows.at(-1) ?? ENDING_SECONDS) >= ENDING_SECONDS + awayAtLast(view) * RUSH };
}
