import type { Vec2 } from "../../contracts";
import { AMBER, HOT, INK, IRON } from "../stilprobe/palette";
import { type Canvas, clamp, type Color, hash, mix, smooth } from "../stilprobe/pixels";

/**
 * Das Werkstück auf dem Amboss. Es fängt immer als derselbe flache Stab an und wird mit jedem Schlag mehr zu dem, was es werden soll:
 * Der Haken biegt sich, der Hammerkopf wird gestaucht, die Spitze bekommt Widerhaken, die Hacke zwei Enden.
 */
export type PieceKind = "fitting" | "hook" | "hammer" | "harpoon" | "pickaxe";
export const PIECE_KINDS: readonly PieceKind[] = ["fitting", "hook", "hammer", "harpoon", "pickaxe"];

/** Punkte der Mittellinie, dazu die halbe Dicke an dieser Stelle. y zeigt nach unten. */
type Spine = readonly (readonly [x: number, y: number, half: number])[];
const BAR: Spine = [[-8.5, 0, 1.5], [8.5, 0, 1.5]];
/** Gerade Höhen gibt es nur, wenn die Mitte zwischen zwei Bildpunkten liegt. Darum steht die Linie manchmal auf 0,5. */
const head = (end: number, y: number, half: number, waist: number): Spine => [[-end, y, half], [1 - end + 1.6, y, half], [1 - end + 2.2, y, waist], [end - 3.2, y, waist], [end - 2.6, y, half], [end, y, half]];
const arrow = (barb: number, from: number, shaft: number, tip: number): Spine => [[-11, 0, shaft], [from, 0, shaft], [from + 0.2, 0, barb], [(from + 11) / 2 - 1, 0, barb * 0.62], [11, 0, tip]];
const pick = (drop: number, eye: number, arm: number, tip: number): Spine => [[-11, drop, tip], [-7, drop * 0.3, arm], [-3.4, 0, arm + 0.4], [-3, 0, eye], [3, 0, eye], [3.4, 0, arm + 0.4], [7, drop * 0.3, arm], [11, drop, tip]];
/** Fünf Zwischenstände je Ding, dazwischen wird gemischt. So bringt jeder Schlag etwas, das man sieht. */
const STAGES: Readonly<Record<PieceKind, readonly Spine[]>> = {
  fitting: [BAR, [[-10.5, 0, 1.6], [10.5, 0, 1.6]], [[-12, 0, 2], [12, 0, 2]], [[-12, 0, 2.05], [12, 0, 2.05]], [[-12, 0.5, 2.5], [12, 0.5, 2.5]], [[-12, 0, 3.05], [12, 0, 3.05]]],
  hook: [
    BAR,
    [[-9.5, 0, 1.5], [5, 0, 1.5], [9.6, -2.4, 1.4]],
    [[-10, 0, 1.5], [4, 0, 1.5], [8, -1.4, 1.5], [10.4, -5, 1.2]],
    [[-10.5, 0, 1.5], [3.4, 0, 1.5], [7.4, -0.8, 1.5], [10, -3.6, 1.4], [9.8, -7.4, 1]],
    [[-11, 0, 1.5], [3, 0, 1.5], [7, -0.6, 1.5], [9.8, -3, 1.4], [10, -6, 1.2], [7.8, -8.4, 0.9]],
    [[-11, 0, 1.5], [3, 0, 1.5], [7, -0.6, 1.5], [9.6, -3, 1.4], [9.8, -6, 1.2], [7.6, -8.4, 1], [4.4, -8.2, 0.6]],
  ],
  hammer: [BAR, head(8, 0, 2.2, 1.5), head(7, 0.5, 2.5, 1.5), head(6.8, 0, 3.05, 2.05), head(6.6, 0.5, 3.5, 2.5), head(6.5, 0, 4.05, 3.05)],
  harpoon: [BAR, arrow(2.05, 5, 1.5, 1.2), arrow(2.3, 4, 1.4, 0.5), arrow(3.05, 3, 1.3, 0.4), arrow(3.9, 2.2, 1.3, 0.3), arrow(4.6, 1.4, 1.3, 0.3)],
  pickaxe: [BAR, pick(1, 1.5, 1.4, 1.2), pick(2, 2.05, 1.4, 0.9), pick(3, 2.2, 1.4, 0.7), pick(4, 2.5, 1.35, 0.5), pick(5, 3.05, 1.3, 0.4)],
};
const block = (left: number, right: number, top: number, bottom: number): readonly Vec2[] =>
  Array.from({ length: (right - left + 1) * (bottom - top + 1) }, (_, i) => ({ x: left + (i % (right - left + 1)), y: top + Math.floor(i / (right - left + 1)) }));
/** Dunkle Löcher, von der Mitte aus, für Nägel, Stiel und Leine. Jedes kommt erst, wenn das Stück so weit ist. */
const HOLES: Readonly<Record<PieceKind, readonly { readonly from: number; readonly cells: readonly Vec2[] }[]>> = {
  fitting: [{ from: 0.5, cells: block(-9, -8, -1, 0) }, { from: 0.65, cells: block(8, 9, -1, 0) }],
  hook: [{ from: 0.8, cells: [{ x: -9, y: 0 }] }],
  hammer: [{ from: 0.5, cells: block(-1, 1, 0, 0) }, { from: 0.65, cells: block(-1, 1, -1, 1) }],
  harpoon: [{ from: 0.8, cells: [{ x: -9, y: 0 }] }],
  pickaxe: [{ from: 0.5, cells: block(-1, 1, 0, 0) }, { from: 0.8, cells: block(-1, 1, -1, 1) }],
};

/** Die Mittellinie in gleich langen Schritten, damit sich zwei Formen Punkt für Punkt ineinander schieben lassen. */
const STEPS = 48;
function walk(spine: Spine): Spine {
  const lengths = spine.slice(1).map(([x, y], i) => Math.hypot(x - (spine[i]?.[0] ?? 0), y - (spine[i]?.[1] ?? 0)));
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    let rest = (step / STEPS) * whole;
    let leg = 0;
    while (leg < lengths.length - 1 && rest > (lengths[leg] ?? 0)) rest -= lengths[leg++] ?? 0;
    const [from, to] = [spine[leg] ?? [0, 0, 0], spine[leg + 1] ?? [0, 0, 0]];
    const along = clamp(rest / (lengths[leg] || 1));
    return [from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along, from[2] + (to[2] - from[2]) * along] as const;
  });
}
const WALKS: Readonly<Record<PieceKind, readonly Spine[]>> = { fitting: STAGES.fitting.map(walk), hook: STAGES.hook.map(walk), hammer: STAGES.hammer.map(walk), harpoon: STAGES.harpoon.map(walk), pickaxe: STAGES.pickaxe.map(walk) };

export interface PieceCell extends Vec2 {
  /** Wo es in der Länge sitzt, 0 am gehaltenen Ende bis 1. */
  readonly along: number;
  /** -1 an der Oberkante bis 1 an der Unterkante. */
  readonly across: number;
  readonly isHole: boolean;
}

/** Alle Bildpunkte des Stücks. `progress`: 0 ist der Stab, 1 das fertige Ding. Die Unterkante liegt auf y = 0, die Mitte bei x = 0. */
export const pieceCells = (kind: PieceKind, progress: number): readonly PieceCell[] => shapeOf(kind, progress).cells;

interface Shape {
  readonly cells: readonly PieceCell[];
  /** So weit liegt die Unterkante unter der Mittellinie. */
  readonly low: number;
}
/** Ein Stück ändert sich nur mit einem Schlag. Darum wird jede Form einmal gerechnet und dann gemerkt, höchstens 61 je Art. */
const shapes = new Map<string, Shape>();
function shapeOf(kind: PieceKind, progress: number): Shape {
  const step = Math.round(clamp(progress) * 60) / 60;
  const key = `${kind} ${step}`;
  const shape = shapes.get(key) ?? formAt(kind, step);
  shapes.set(key, shape);
  return shape;
}

function formAt(kind: PieceKind, progress: number): Shape {
  const walks = WALKS[kind];
  const stage = Math.min(walks.length - 2, Math.floor(progress * (walks.length - 1)));
  const mixed = progress * (walks.length - 1) - stage;
  const spine = (walks[stage] ?? []).map(([x, y, half], i) => {
    const [toX, toY, toHalf] = walks[stage + 1]?.[i] ?? [x, y, half];
    return [x + (toX - x) * mixed, y + (toY - y) * mixed, half + (toHalf - half) * mixed] as const;
  });
  const holes = new Set(HOLES[kind].filter(({ from }) => progress >= from).flatMap((hole) => hole.cells.map(({ x, y }) => `${x},${y}`)));
  const cells: PieceCell[] = [];
  for (let y = -16; y <= 8; y++) {
    for (let x = -14; x <= 14; x++) {
      let found: PieceCell | null = null;
      let nearest = Infinity;
      for (const [i, [px, py, half]] of spine.entries()) {
        // Quer zur Linie zählt die Dicke, längs nur ein halber Schritt. So bleiben die Enden gerade.
        const [before, after] = [spine[Math.max(0, i - 1)] ?? [0, 0], spine[Math.min(STEPS, i + 1)] ?? [0, 0]];
        const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
        const [tx, ty] = [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
        const [along, across] = [(x - px) * tx + (y - py) * ty, (y - py) * tx - (x - px) * ty];
        if (Math.abs(along) > 0.55 || Math.abs(across) > half + 0.05 || Math.abs(across) >= nearest) continue;
        nearest = Math.abs(across);
        found = { x, y, along: i / STEPS, across: across / Math.max(0.6, half), isHole: holes.has(`${x},${y}`) };
      }
      if (found) cells.push(found);
    }
  }
  const low = Math.max(...cells.map((cell) => cell.y));
  return { cells: cells.map((cell) => ({ ...cell, y: cell.y - low })), low };
}

/** Wo in der Länge die Stelle liegt, die unter dem Hammer ist. Beim Haken ist das nicht die Hälfte. */
export function pieceTarget(kind: PieceKind, progress: number): number {
  const under = pieceCells(kind, progress).filter(({ x, y }) => x === 0 && y > -5);
  return under.reduce((sum, { along }) => sum + along, 0) / under.length;
}

/** So hoch ist das Stück in der Mitte, wo der Hammer hinkommt. */
export function pieceHeight(kind: PieceKind, progress: number): number {
  return 1 - Math.min(...pieceCells(kind, progress).filter(({ x }) => Math.abs(x) < 2).map(({ y }) => y));
}

/** Hier greift die Zange: kurz vor dem linken Ende, mitten im Metall. */
export function pieceGrip(kind: PieceKind, progress: number): Vec2 {
  const cells = pieceCells(kind, progress);
  const x = Math.min(...cells.map((cell) => cell.x)) + 1;
  const column = cells.filter((cell) => cell.x === x).map((cell) => cell.y);
  return { x, y: Math.round((Math.min(...column) + Math.max(...column)) / 2) };
}

/**
 * So leuchtet Eisen: kalt grau, dann dunkelrot, rot, orange. Ganz hell wird es nie, sonst sähe es weich aus. Die Farbe sagt, wie heiß
 * es ist, eine Anzeige braucht es nicht.
 */
export function glowOf(heat: number): Color {
  const steps = [IRON[3] ?? 0, 0x553436, 0x8a2a20, 0xb93a1e, 0xdd561f, 0xf27a28, 0xfb9a3a];
  const at = clamp(heat) * (steps.length - 1);
  const low = Math.floor(at);
  return mix(steps[low] ?? 0, steps[Math.min(steps.length - 1, low + 1)] ?? 0, Math.round((at - low) * 3) / 3);
}

export interface PieceView {
  readonly kind: PieceKind;
  readonly progress: number;
  readonly heat: number;
  /** Die helle Stelle, 0 bis 1 in der Länge, und wie deutlich sie ist. */
  readonly spot?: number;
  readonly focus?: number;
  readonly isMarked?: boolean;
  /** Gedreht im Bogenmaß, im Uhrzeigersinn um die Mitte der Unterkante. */
  readonly turn?: number;
  /** Ab dieser Höhe steckt es im Wasser und ist nicht zu sehen. */
  readonly water?: number;
  /** 0 bis 1: Ein Glanz läuft einmal darüber. */
  readonly shine?: number;
}

/** Wo jeder Bildpunkt des Stücks nach einer Drehung liegt, ohne Lücken. */
export function turnedCells(kind: PieceKind, progress: number, turn: number): readonly { readonly x: number; readonly y: number; readonly cell: PieceCell }[] {
  const cells = pieceCells(kind, progress);
  if (turn === 0) return cells.map((cell) => ({ x: cell.x, y: cell.y, cell }));
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const known = new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell]));
  const turned: { x: number; y: number; cell: PieceCell }[] = [];
  for (let y = -18; y <= 18; y++) {
    for (let x = -18; x <= 18; x++) {
      const cell = known.get(`${Math.round(x * cos + y * sin)},${Math.round(y * cos - x * sin)}`);
      if (cell) turned.push({ x, y, cell });
    }
  }
  return turned;
}

/** `x`: Mitte, `y`: Unterkante. */
export function paintPiece(canvas: Canvas, { x, y }: Vec2, { kind, progress, heat, spot = 0, focus = 0, isMarked = false, turn = 0, water = Infinity, shine = -1 }: PieceView): void {
  const placed = turnedCells(kind, progress, turn);
  const [left, top] = [Math.round(x), Math.round(y)];
  const set = (dx: number, dy: number, color: Color) => {
    if (top + dy < water) canvas.set(left + dx, top + dy, color);
  };
  const taken = new Set(placed.map((cell) => `${cell.x},${cell.y}`));
  for (const cell of placed) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!taken.has(`${cell.x + dx},${cell.y + dy}`)) set(cell.x + dx, cell.y + dy, heat > 0.25 ? 0x3a1218 : INK);
  }
  for (const { x: dx, y: dy, cell } of placed) {
    const isTop = !taken.has(`${dx},${dy - 1}`);
    const isUnder = !taken.has(`${dx},${dy + 1}`);
    if (cell.isHole) {
      set(dx, dy, heat > 0.25 ? 0x4a1a1a : INK);
      continue;
    }
    // Am gehaltenen Ende kühlt es zuerst, dort greift die Zange.
    const local = heat - smooth(0.3, 0, cell.along) * 0.3 - smooth(0.9, 1, cell.along) * 0.08 - (isUnder ? 0.12 : 0) + (isTop ? 0.06 : 0);
    const near = focus * smooth(0.2, 0.05, Math.abs(cell.along - spot));
    let color = heat < 0.08 ? (isTop ? 0xd5e2da : isUnder ? (IRON[2] ?? 0) : cell.across < 0 ? 0xa9bdb4 : (IRON[4] ?? 0)) : glowOf(local);
    // Zunder: ein paar dunkle Schuppen. Ohne sie sähe es aus wie Teig.
    if (heat >= 0.08 && !isTop && hash(cell.x, cell.y, 2101) > 0.84) color = mix(color, 0x3a1218, 0.45);
    if (near > 0) color = near > 0.6 ? HOT : mix(color, 0xffc860, near);
    if (Math.abs(cell.x - cell.y * 0.7 - (-14 + shine * 34)) < 1.2 && shine >= 0) color = HOT;
    set(dx, dy, color);
  }
  if (!isMarked) return;
  const mark = MARKS[kind];
  const marked = new Set([[-1, -1], [0, 0], [1, -1]].map(([dx = 0, dy = 0]) => `${mark.x + dx},${mark.y + dy}`));
  for (const { x: dx, y: dy, cell } of placed) if (marked.has(`${cell.x},${cell.y}`)) set(dx, dy, AMBER);
}
/** Wo das eigene Zeichen sitzt, von der Unterkante aus. */
const MARKS: Readonly<Record<PieceKind, Vec2>> = { fitting: { x: 0, y: -2 }, hook: { x: -3, y: -1 }, hammer: { x: -4, y: -3 }, harpoon: { x: 4, y: -4 }, pickaxe: { x: 5, y: -4 } };
