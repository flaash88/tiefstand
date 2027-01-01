import type { PlacedState, TilePos, TiltStepState } from "../contracts";
import { EPSILON } from "./geometry";

const NONE: readonly TiltStepState[] = [];

/** Alle Stege an Wänden. Meist gibt es keinen, dann kostet das nichts. */
export function tiltStepsOf(placed: readonly PlacedState[] = []): readonly TiltStepState[] {
  return placed.some(({ kind }) => kind === "tiltStep") ? placed.filter((thing): thing is TiltStepState => thing.kind === "tiltStep") : NONE;
}

type Lie = Pick<TiltStepState, "x" | "y" | "side" | "fields" | "drop">;

/** Die Kante, an der er hängt. */
export const wallEdge = ({ x, side }: Pick<Lie, "x" | "side">) => (side > 0 ? x : x + 1);
/** So weit reicht er von der Wand weg. Das Brett behält seine Länge, gekippt rückt sein Ende also zur Wand. */
export const reachOf = ({ fields, drop }: Pick<Lie, "fields" | "drop">) => Math.sqrt(Math.max(0, fields ** 2 - drop ** 2));
/** Sein freies Ende. */
export const outerEdge = (step: Omit<Lie, "y">) => wallEdge(step) + step.side * reachOf(step);

/** Wie weit `x` von der Wand weg ist, als Anteil: 0 an der Wand, 1 am freien Ende. */
export const alongStep = (step: Omit<Lie, "y">, x: number) => ((x - wallEdge(step)) * step.side) / reachOf(step);

/** Oberkante an dieser Stelle. `null`: So weit reicht er nicht. */
export function topOf(step: Lie, x: number): number | null {
  const along = alongStep(step, x);
  return along < -EPSILON || along > 1 + EPSILON ? null : step.y + step.drop * along;
}

export function rampTop(steps: readonly TiltStepState[], x: number, high: number, low: number): number | null {
  let highest: number | null = null;
  for (const step of steps) {
    const top = topOf(step, x);
    if (top !== null && top >= high && top <= low && (highest === null || top < highest)) highest = top;
  }
  return highest;
}

/** Wie tief er in dieser Spalte reicht, von der Wand aus gezählt, auch beim Schwingen. */
export const depthIn = (step: Pick<Lie, "fields" | "drop">, column: number) => step.drop * Math.min(1, (column + 1) / reachOf(step));

/** Liegt er auf diesem Feld oder schwingt er durch es hindurch? */
export function coversTile(step: Lie, { x, y }: TilePos): boolean {
  const column = (x - step.x) * step.side;
  if (column < 0 || column >= step.fields || y < step.y) return false;
  return y < step.y + Math.max(1, Math.ceil(depthIn(step, column) - EPSILON));
}

/** Hält dieses Feld einen davon? Dann bleibt es stehen. */
export const holdsTiltStep = (steps: readonly TiltStepState[], { x, y }: TilePos): boolean => steps.some((step) => step.y === y && step.x - step.side === x);
