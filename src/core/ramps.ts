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
/** Sein freies Ende. */
export const outerEdge = (step: Pick<Lie, "x" | "side" | "fields">) => wallEdge(step) + step.side * step.fields;

/** Wie weit `x` von der Wand weg ist, als Anteil seiner Länge: 0 an der Wand, 1 am freien Ende. */
export const alongStep = (step: Pick<Lie, "x" | "side" | "fields">, x: number) => ((x - wallEdge(step)) * step.side) / step.fields;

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

/** Liegt er auf diesem Feld oder kippt er durch es hindurch? */
export function coversTile(step: Lie, { x, y }: TilePos): boolean {
  const column = (x - step.x) * step.side;
  if (column < 0 || column >= step.fields || y < step.y) return false;
  return y < step.y + Math.max(1, Math.ceil((step.drop * (column + 1)) / step.fields - EPSILON));
}

/** Hält dieses Feld einen davon? Dann bleibt es stehen. */
export const holdsTiltStep = (steps: readonly TiltStepState[], { x, y }: TilePos): boolean => steps.some((step) => step.y === y && step.x - step.side === x);
