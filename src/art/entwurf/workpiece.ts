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
const DONE: Readonly<Record<PieceKind, Spine>> = {
  fitting: [[-12, 0, 3.05], [12, 0, 3.05]],
  hook: [[-11, 0, 1.5], [3, 0, 1.5], [7, -0.6, 1.5], [9.6, -3, 1.4], [9.8, -6, 1.2], [7.6, -8.4, 1], [4.4, -8.2, 0.6]],
  hammer: [[-6.5, 0, 4], [-4, 0, 4], [-3.4, 0, 2.6], [3.4, 0, 2.6], [4, 0, 4], [6.5, 0, 4]],
  harpoon: [[-11, 0, 1.3], [1.4, 0, 1.3], [1.6, 0, 4.4], [5, 0, 2.8], [11, 0, 0.3]],
  pickaxe: [[-11, 4, 0.5], [-7, 1.2, 1.3], [-3.4, -0.2, 1.8], [-3, -0.2, 3], [3, -0.2, 3], [3.4, -0.2, 1.8], [7, 1.2, 1.3], [11, 4, 0.5]],
};
/** Dunkle Löcher, von der Mitte aus: für Nägel, Stiel und Leine. */
const HOLES: Readonly<Record<PieceKind, readonly Vec2[]>> = {
  fitting: [-9, -8, 8, 9].flatMap((x) => [{ x, y: 0 }, { x, y: -1 }]),
  hook: [{ x: -9, y: 0 }],
  hammer: [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))),
  harpoon: [{ x: -9, y: 0 }],
  pickaxe: [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))),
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
const START = walk(BAR);
const ENDS = Object.fromEntries(PIECE_KINDS.map((kind) => [kind, walk(DONE[kind])])) as Record<PieceKind, Spine>;

export interface PieceCell extends Vec2 {
  /** Wo es in der Länge sitzt, 0 am gehaltenen Ende bis 1. */
  readonly along: number;
  /** -1 an der Oberkante bis 1 an der Unterkante. */
  readonly across: number;
}

/** Alle Bildpunkte des Stücks. `progress`: 0 ist der Stab, 1 das fertige Ding. Die Unterkante liegt auf y = 0, die Mitte bei x = 0. */
export const pieceCells = (kind: PieceKind, progress: number): readonly PieceCell[] => shapeOf(kind, progress).cells;

interface Shape {
  readonly cells: readonly PieceCell[];
  /** So weit liegt die Unterkante unter der Mittellinie. */
  readonly low: number;
}
/** Ein Stück ändert sich nur mit einem Schlag. Darum wird jede Form einmal gerechnet und dann gemerkt, höchstens 33 je Art. */
const shapes = new Map<string, Shape>();
function shapeOf(kind: PieceKind, progress: number): Shape {
  const step = Math.round(clamp(progress) * 32) / 32;
  const key = `${kind} ${step}`;
  const shape = shapes.get(key) ?? formAt(kind, step);
  shapes.set(key, shape);
  return shape;
}

function formAt(kind: PieceKind, progress: number): Shape {
  const ends = ENDS[kind];
  const spine = START.map(([x, y, half], i) => {
    const [toX, toY, toHalf] = ends[i] ?? [x, y, half];
    return [x + (toX - x) * progress, y + (toY - y) * progress, half + (toHalf - half) * progress] as const;
  });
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
        found = { x, y, along: i / STEPS, across: across / Math.max(0.6, half) };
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
}

/** `x`: Mitte, `y`: Unterkante. */
export function paintPiece(canvas: Canvas, { x, y }: Vec2, { kind, progress, heat, spot = 0, focus = 0, isMarked = false }: PieceView): void {
  const { cells, low } = shapeOf(kind, progress);
  const [left, top] = [Math.round(x), Math.round(y)];
  const taken = new Set(cells.map((cell) => `${cell.x},${cell.y}`));
  for (const cell of cells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!taken.has(`${cell.x + dx},${cell.y + dy}`)) canvas.set(left + cell.x + dx, top + cell.y + dy, heat > 0.25 ? 0x3a1218 : INK);
  }
  const holes = progress > 0.55 ? HOLES[kind] : [];
  for (const cell of cells) {
    const isTop = !taken.has(`${cell.x},${cell.y - 1}`);
    const isUnder = !taken.has(`${cell.x},${cell.y + 1}`);
    // Am gehaltenen Ende kühlt es zuerst, dort greift die Zange.
    const local = heat - smooth(0.3, 0, cell.along) * 0.3 - smooth(0.9, 1, cell.along) * 0.08 - (isUnder ? 0.12 : 0) + (isTop ? 0.06 : 0);
    const near = focus * smooth(0.2, 0.05, Math.abs(cell.along - spot));
    let color = heat < 0.08 ? (isTop ? 0xd5e2da : isUnder ? (IRON[2] ?? 0) : cell.across < 0 ? 0xa9bdb4 : (IRON[4] ?? 0)) : glowOf(local);
    // Zunder: ein paar dunkle Schuppen. Ohne sie sähe es aus wie Teig.
    if (heat >= 0.08 && !isTop && hash(cell.x, cell.y, 2101) > 0.84) color = mix(color, 0x3a1218, 0.45);
    if (near > 0) color = near > 0.6 ? HOT : mix(color, 0xffc860, near);
    canvas.set(left + cell.x, top + cell.y, color);
  }
  for (const hole of holes) {
    const at = { x: hole.x, y: hole.y - low };
    if (taken.has(`${at.x},${at.y}`)) canvas.set(left + at.x, top + at.y, heat > 0.25 ? 0x4a1a1a : INK);
  }
  if (!isMarked) return;
  const mark = MARKS[kind];
  for (const [dx, dy] of [[-1, -1], [0, 0], [1, -1]] as const) canvas.set(left + mark.x + dx, top + mark.y + dy, AMBER);
}
/** Wo das eigene Zeichen sitzt, von der Unterkante aus. */
const MARKS: Readonly<Record<PieceKind, Vec2>> = { fitting: { x: 0, y: -2 }, hook: { x: -3, y: -1 }, hammer: { x: -4, y: -3 }, harpoon: { x: 4, y: -4 }, pickaxe: { x: 5, y: -4 } };
