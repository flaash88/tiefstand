import type { PixelImage, PlayerLook, Vec2 } from "../../contracts";
import { drawStanding, RIM, type Stance } from "../landscape/figure";
import { AMBER, GLOW, HOT, INK, IRON, WOOD } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, smooth } from "../stilprobe/pixels";
import { ANVIL, FIRE } from "./stations";

/**
 * Entwurf für M39: das Schmieden, zwei Fassungen. Nur Bilder. Im Spiel entscheidet der Kern, ob ein Schlag sitzt.
 *
 * `swing`: Die Kamera bleibt, wo sie ist. Die Figur holt von selbst aus, oben blitzt der Hammer auf, dann schlägt man zu.
 * `glow`: Die Kamera kommt doppelt so nah. Eine hellere Stelle wandert durch das Blech, man schlägt, wenn sie unter dem Hammer liegt.
 */
export type Version = "swing" | "glow";

type Phase = "heat" | "carry" | "raise" | "hold" | "strike" | "recover" | "quench" | "show";
interface Beat {
  readonly phase: Phase;
  readonly seconds: number;
  /** Glut am Ende des Abschnitts. */
  readonly heat: number;
  readonly good?: boolean;
  readonly last?: boolean;
}

const blow = (good: boolean, heat: number, last = false): readonly Beat[] => [
  { phase: "raise", seconds: 0.35, heat: heat + 0.1 },
  { phase: "hold", seconds: last ? 0.95 : 0.8, heat: heat + 0.05, good },
  { phase: "strike", seconds: 0.1, heat: heat + 0.04, good, last },
  { phase: "recover", seconds: last ? 0.7 : 0.35, heat, good, last },
];
/** Erst drei Schläge, einer davon daneben. Dann ist das Blech zu kalt und kommt noch einmal ins Feuer. */
export const BEATS: readonly Beat[] = [
  { phase: "heat", seconds: 2, heat: 1 },
  { phase: "carry", seconds: 0.45, heat: 0.98 },
  ...blow(true, 0.84),
  ...blow(false, 0.66),
  ...blow(true, 0.46),
  { phase: "carry", seconds: 0.45, heat: 0.3 },
  { phase: "heat", seconds: 1.7, heat: 1 },
  { phase: "carry", seconds: 0.45, heat: 0.98 },
  ...blow(true, 0.82),
  ...blow(true, 0.6, true),
  { phase: "quench", seconds: 1.4, heat: 0 },
  { phase: "show", seconds: 1.7, heat: 0 },
];
export const SECONDS = BEATS.reduce((sum, { seconds }) => sum + seconds, 0);

export interface Moment {
  readonly phase: Phase;
  /** 0 bis 1 im Abschnitt. */
  readonly along: number;
  readonly seconds: number;
  readonly heat: number;
  /** Wie viele gute Schläge schon sitzen, 0 bis 4. Daran hängt die Form. */
  readonly shape: number;
  /** Wo die helle Stelle im Blech steht, 0 links bis 1 rechts. */
  readonly spot: number;
  readonly good: boolean;
  readonly last: boolean;
  /** Sekunden seit dem letzten Treffer, und ob er saß. */
  readonly since: { readonly seconds: number; readonly good: boolean; readonly last: boolean; readonly count: number } | null;
  readonly before: Phase | null;
  readonly after: Phase | null;
}

/** Unter dem Hammer, in Anteilen der Blechlänge. */
const TARGET = 0.5;

export function smithAt(seconds: number): Moment {
  let [from, heat, shape, count] = [0, 0.05, 0, 0];
  let since: Moment["since"] = null;
  for (const [i, beat] of BEATS.entries()) {
    const isStruck = seconds >= from + beat.seconds;
    if (beat.phase === "strike" && isStruck) {
      count++;
      if (beat.good) shape++;
      since = { seconds: seconds - from - beat.seconds, good: beat.good ?? false, last: beat.last ?? false, count };
    }
    if (!isStruck || i === BEATS.length - 1) {
      const along = clamp((seconds - from) / beat.seconds);
      const holds = beat.phase === "hold" ? along : beat.phase === "raise" ? 0 : 1;
      // Beim Treffer steht die Stelle genau unter dem Hammer, beim Fehlschlag ist sie schon vorbei.
      const spot = 0.02 + holds * ((beat.good ?? true) ? TARGET - 0.02 : 0.84);
      return { phase: beat.phase, along, seconds, heat: heat + (beat.heat - heat) * along, shape, spot, good: beat.good ?? false, last: beat.last ?? false, since, before: BEATS[i - 1]?.phase ?? null, after: BEATS[i + 1]?.phase ?? null };
    }
    from += beat.seconds;
    heat = beat.heat;
  }
  throw new Error("Kein Abschnitt");
}

/** So leuchtet Blech: kalt grau, dann dunkelrot, orange, gelb und fast weiß. Die Farbe sagt, wie heiß es ist, eine Anzeige braucht es nicht. */
export function glowOf(heat: number): number {
  const steps = [IRON[4] ?? 0, 0x5a3a38, 0x8c2f22, 0xc84a22, 0xf08030, AMBER, GLOW, HOT];
  const at = clamp(heat) * (steps.length - 1);
  const low = Math.floor(at);
  return mix(steps[low] ?? 0, steps[Math.min(steps.length - 1, low + 1)] ?? 0, Math.round((at - low) * 3) / 3);
}

/** Vom verbeulten Rest zum Beschlag. Mit jedem guten Schlag flacher, länger und gerader. */
const SHAPES: readonly (readonly string[])[] = [
  ["....###.....", ".#######.##.", "############", "############", ".####..####."],
  ["...####......", "#############", "#############", ".##########.."],
  ["..#####.......", "##############", "##############"],
  [".#############..", "################", "..############.."],
  ["################", "################"],
];
/** Der fertige Beschlag von vorn, wie man ihn am Ende hochhält: zwei Löcher, in der Mitte das eigene Zeichen. */
const DONE = [".kkkkkkkkkkkkkk.", "klllllllllllllsk", "klmmmmmmmmmmmmsk", "klmokmaamaamokdk", "klmkkmmaaammkkdk", "klmmmmmmammmmmdk", "ksdddddddddddddk", ".kkkkkkkkkkkkkk."];

/** Fassung 2: Wie weit das Blech beim Ausholen zurücktritt, damit die helle Stelle auffällt. Kommt und geht weich. */
const focusOf = ({ phase, along }: Moment) => (phase === "raise" ? smooth(0, 1, along) : phase === "hold" || phase === "strike" ? 1 : phase === "recover" ? smooth(0.5, 0, along) : 0);

function paintPiece(canvas: Canvas, { x, y }: Vec2, moment: Moment, version: Version): void {
  const { shape, heat, spot } = moment;
  const rows = SHAPES[Math.min(shape, SHAPES.length - 1)] ?? [];
  const width = rows[0]?.length ?? 0;
  const [left, top] = [Math.round(x - width / 2), Math.round(y - rows.length + 1)];
  const focus = version === "glow" ? focusOf(moment) : 0;
  for (const [dy, row] of rows.entries()) {
    for (const [dx, sign] of [...row].entries()) {
      if (sign !== "#") continue;
      const near = focus * smooth(0.24, 0.06, Math.abs((dx + 0.5) / width - spot));
      // Solange man schlagen kann, bleibt es mindestens rot. Dunkler hieße: zu kalt.
      const dimmed = Math.max(Math.min(heat, 0.45), heat - focus * 0.18);
      const shade = dimmed - (dy === rows.length - 1 ? 0.1 : 0) + near * 0.62;
      canvas.set(left + dx, top + dy, near > 0.7 ? HOT : glowOf(shade));
    }
  }
}

/** Beim Abschrecken: hochkant gedreht und unter dem Wasserrand des Eimers verschwunden. */
function paintTurned(canvas: Canvas, { x, y }: Vec2, turn: number, heat: number, water: number): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let far = -7.5; far <= 7.5; far += 0.5) {
    for (const across of [-0.5, 0.5]) {
      const [px, py] = [x + far * cos - across * sin, y + far * sin + across * cos];
      if (py < water) canvas.set(px, py, glowOf(heat - (across > 0 ? 0.1 : 0)));
    }
  }
}

/** Zange: zwei Schenkel, vorn das Maul. */
function paintTongs(canvas: Canvas, hand: Vec2, mouth: Vec2): void {
  canvas.line(hand.x, hand.y, mouth.x, mouth.y, INK, 3);
  canvas.line(hand.x - 1, hand.y, mouth.x, mouth.y, 0xb8c8c0);
  canvas.line(hand.x - 1, hand.y + 1, mouth.x - 2, mouth.y + 1, IRON[3] ?? 0);
}

const HAMMER = 11;
function paintForgeHammer(canvas: Canvas, hand: Vec2, angle: number, flash: number): Vec2 {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const spot = (far: number, across: number): Vec2 => ({ x: hand.x + far * cos - across * sin, y: hand.y + far * sin + across * cos });
  const [from, to] = [spot(-3, 0), spot(HAMMER - 1, 0)];
  canvas.line(from.x, from.y, to.x, to.y, INK, 3);
  for (let a = HAMMER - 4; a <= HAMMER + 2; a += 0.5) for (let c = -5; c <= 5; c += 0.5) canvas.set(spot(a, c).x, spot(a, c).y, INK);
  canvas.line(from.x, from.y, to.x, to.y, WOOD[5] ?? 0);
  for (let a = HAMMER - 3; a <= HAMMER + 1; a += 0.5) {
    for (let c = -4; c <= 4; c += 0.5) canvas.set(spot(a, c).x, spot(a, c).y, flash > 0.5 ? HOT : Math.abs(c) > 3 ? 0xd5e2da : mix(IRON[4] ?? 0, GLOW, flash));
  }
  const head = spot(HAMMER - 1, 0);
  if (flash > 0.6) {
    // Vier kurze Strahlen, warm wie eine Lampe. Kaltes Weiß bliebe der Gefahr.
    const reach = Math.round(4 + flash * 5);
    for (let i = 6; i <= reach; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) canvas.set(head.x + dx, head.y + dy, i > reach - 2 ? AMBER : GLOW);
  }
  return head;
}

const at = (x: number, y: number): Vec2 => ({ x, y });
const LOOK: PlayerLook = { slot: 0, local: true };
const SHOULDER = { x: 2, y: -17 };
/** Der Hammer in drei Haltungen. `hand` und `elbow` zählen von der Schulter aus. */
const REST = { angle: 0.9, hand: at(3, 6.5), elbow: at(1, 5) } as const;
/** So liegt er mitten auf dem Blech auf. */
const DOWN = { angle: 0.12, hand: at(5, -5), elbow: at(1, 1) } as const;
/** Vor dem Visier statt daneben, sonst verdeckt der Helm den Arm. */
const UP = { angle: -1.75, hand: at(10, -9), elbow: at(7, -1) } as const;
type Hold = { readonly angle: number; readonly hand: Vec2; readonly elbow: Vec2 };
const between = (from: Hold, to: Hold, along: number): Hold => {
  const ease = (a: number, b: number) => a + (b - a) * along;
  return { angle: ease(from.angle, to.angle), hand: at(ease(from.hand.x, to.hand.x), ease(from.hand.y, to.hand.y)), elbow: at(ease(from.elbow.x, to.elbow.x), ease(from.elbow.y, to.elbow.y)) };
};
/** Zwischen zwei Schlägen schwebt er eine Handbreit über dem Blech. */
const READY = between(DOWN, UP, 0.3);

function holdOf({ phase, along, good, before, after }: Moment): Hold {
  if (phase === "raise") return between(before === "carry" ? REST : READY, UP, smooth(0, 1, along));
  if (phase === "hold") return UP;
  if (phase === "strike") return between(UP, DOWN, along ** 2);
  if (phase !== "recover") return REST;
  // Ein guter Schlag federt zurück, ein schlechter bleibt liegen.
  const sprung = between(DOWN, READY, good ? smooth(0, 0.35, along) : smooth(0.45, 1, along));
  return after === "carry" || after === "quench" ? between(sprung, REST, smooth(0.45, 1, along)) : sprung;
}
/** Ellbogen auf halbem Weg, etwas nach unten gedrückt. */
const armTo = (hand: Vec2): readonly [Vec2, Vec2] => [at(hand.x * 0.5 - 0.5, hand.y * 0.5 + 2), hand];

export interface SmithPicture {
  readonly figure: PixelImage;
  /** Füße der Figur, von der linken Kante der Esse aus. */
  readonly feet: number;
  /** Mitte des Hammerkopfs, von den Füßen aus. Am Ende hängt er nicht mehr im Bild. */
  readonly head: Vec2 | null;
}

/** Wie weit die Figur vor der Esse nach rechts gerückt ist, 0 am Amboss, 1 am Feuer. */
function reachOf({ phase, along, after }: Moment): number {
  if (phase === "heat") return 1;
  if (phase === "carry") return smooth(0, 1, after === "heat" ? along : 1 - along);
  // Zum Eimer ist es nur ein halber Schritt.
  return phase === "quench" ? smooth(0, 0.3, along) / 2 : phase === "show" ? 0.5 : 0;
}

/** Alles, was das Licht der Esse trifft: die Figur samt Hammer und Zange. Der Ort zählt von ihren Füßen aus. */
export function drawSmith(moment: Moment, version: Version): SmithPicture {
  const { phase, along, seconds } = moment;
  const near = reachOf(moment);
  const feet = -7 + near * 12;
  const piece = pieceAt(moment);
  const isShown = phase === "show";
  const bob = phase === "strike" || (phase === "recover" && along < 0.3) ? 2 : phase === "hold" ? 0 : 1;
  const shoulder = at(SHOULDER.x, SHOULDER.y + bob);
  const { angle, hand, elbow } = holdOf(moment);
  const turn = turnOf(moment);
  const mouth = at(piece.x - feet - 6 * Math.cos(turn), piece.y - 1 - 6 * Math.sin(turn));
  const other = isShown ? at(piece.x - feet - 8, piece.y - 1 - shoulder.y) : at(Math.min(9, mouth.x - shoulder.x - 6), clamp(mouth.y - shoulder.y - 1, -3, 6));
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
  // Fassung 1: Der Kopf wird wärmer und leuchtet dann fast eine halbe Sekunde. Beim Fehlschlag ist er schon wieder erloschen.
  const flash = version !== "swing" || phase !== "hold" ? 0 : moment.good ? (along < 0.45 ? along : 1) : along < 0.3 ? along * 1.5 : along < 0.72 ? 1 : 0;
  let head: Vec2 | null = null;
  const figure = drawStanding(stance, LOOK, RIM, {
    after: (canvas) => {
      if (!isShown) paintTongs(canvas, at(shoulder.x + other.x, shoulder.y + other.y), mouth);
      if (!isShown) head = paintForgeHammer(canvas, at(shoulder.x + hand.x, shoulder.y + hand.y), angle, flash);
      if (isShown) canvas.sprite(Math.round(piece.x - feet) - 8, Math.round(piece.y) - 8, DONE, { k: INK, l: 0xd5e2da, s: 0xa9bdb4, m: IRON[4] ?? 0, d: IRON[3] ?? 0, o: 0x3a4a50, a: AMBER });
    },
  });
  return { figure, feet, head };
}

/** Wo das Werkstück gerade ist, von der linken Kante der Esse aus. */
export function pieceAt(moment: Moment): Vec2 {
  const { phase, along } = moment;
  const near = reachOf(moment);
  const [hoisted, sunk] = [smooth(0, 0.3, along), smooth(0.3, 0.5, along)];
  // Der fertige Beschlag kommt aus dem Eimer nach oben.
  if (phase === "show") return at(19 - hoisted * 3, -9 - hoisted * 12);
  if (phase === "quench") return at(ANVIL.x + (BUCKET_AT.x - ANVIL.x) * hoisted, ANVIL.y - hoisted * 11 + sunk * 17);
  return at(ANVIL.x + (FIRE.x - 2 - ANVIL.x) * near, ANVIL.y + (FIRE.y - ANVIL.y) * near - Math.sin(near * Math.PI) * 5);
}

/** Über dem Eimer wird das Blech hochkant gedreht, das gehaltene Ende nach oben. */
const turnOf = ({ phase, along }: Moment) => (phase === "quench" ? (smooth(0.05, 0.3, along) * Math.PI) / 2 : 0);

/** Der Eimer zum Abschrecken steht vor dem Amboss, von der linken Kante der Esse aus. */
export const BUCKET_AT = { x: 21, y: 0 } as const;
export function paintQuenchBucket(canvas: Canvas, { x, y }: Vec2): void {
  canvas.sprite(x - 5, y - 9, ["kkkkkkkkkk", "kwwwwwwwwk", "klmmmmmmdk", "ksssssssdk", ".klmmmmdk.", ".klmmmmdk.", ".ksssssdk.", ".klmmmmdk.", "..kkkkkk.."], { k: INK, w: 0x82c9b5, l: WOOD[5] ?? 0, m: WOOD[4] ?? 0, d: WOOD[2] ?? 0, s: 0x8aa099 });
}

/** Was selbst leuchtet: Blech, Funken, der Blitz des Treffers. Liegt über dem Licht. `x`, `y`: linke Kante und Boden der Esse. */
export function paintHeat(canvas: Canvas, { x, y }: Vec2, moment: Moment, version: Version): void {
  const { phase, along, since } = moment;
  const piece = pieceAt(moment);
  if (phase === "quench") paintTurned(canvas, at(x + piece.x, y + piece.y), turnOf(moment), moment.heat, along > 0.3 ? y - 8 : y);
  else if (phase !== "show") paintPiece(canvas, at(x + piece.x, y + piece.y), moment, version);
  const hit = at(x + ANVIL.x, y + ANVIL.y - 1);
  if (version === "glow" && (phase === "raise" || phase === "hold")) {
    // Zwei Kerben am Amboss sagen, wo der Hammer hinkommt. Sie werden hell, wenn die Stelle stimmt.
    const isRight = Math.abs(moment.spot - TARGET) < 0.1;
    for (const dx of [-4, 3]) canvas.rect(hit.x + dx, hit.y + 2, 2, 2, isRight ? HOT : 0x8a6236);
  }
  if (since && since.seconds < 0.8) paintSparks(canvas, hit, since);
  if (phase === "quench" && along > 0.4) paintSteam(canvas, at(x + BUCKET_AT.x, y - 10), along);
  if (phase === "show" && along > 0.35 && along < 0.75) {
    // Ein Glanz läuft einmal über das fertige Stück.
    const far = Math.round(-9 + ((along - 0.35) / 0.4) * 20);
    for (let i = 0; i < 6; i++) if (far - i > -7 && far - i < 7) canvas.set(x + piece.x + far - i, y + Math.round(piece.y) - 7 + i, HOT);
  }
}

function paintSparks(canvas: Canvas, { x, y }: Vec2, { seconds, good, last, count }: NonNullable<Moment["since"]>): void {
  if (seconds < 0.1 && good) {
    for (let i = -7; i <= 7; i++) canvas.set(x + i * (last ? 1.6 : 1), y - Math.round((1 - Math.abs(i) / 7) * 2), HOT);
  }
  const amount = last ? 90 : good ? 48 : 7;
  for (let i = 0; i < amount; i++) {
    const [turn, speed, life] = [hash(i, count, 1971), hash(i, count, 1972), 0.22 + hash(i, count, 1973) * (last ? 0.58 : 0.38)];
    if (seconds > life) continue;
    // Gute Schläge sprühen flach zu beiden Seiten, ein schlechter lässt nur ein paar Brocken fallen.
    const side = i % 2 === 0 ? 1 : -1;
    const [vx, vy] = good ? [side * (28 + speed * 62), -(12 + turn * (last ? 95 : 66))] : [side * (8 + speed * 18), -(10 + turn * 18)];
    const [px, py] = [x + vx * seconds, y + vy * seconds + 130 * seconds ** 2];
    if (py > y + 13) continue;
    const age = seconds / life;
    canvas.set(px, py, good ? (age < 0.3 ? HOT : age < 0.65 ? AMBER : 0xc84a22) : 0x8c4a3a);
    // Ein kurzer Schweif, sonst sähe man nur Punkte.
    if (good && age < 0.6) canvas.line(px - vx * 0.03, py - (vy + 260 * seconds) * 0.03, px, py, age < 0.3 ? GLOW : AMBER);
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
