import { strandedOf, advanceStranded } from "./stranded";
import type { Step } from "./step";

/** Lässt alle Gestrandeten einen Schritt weitermachen. */
export function advanceActors(step: Step): void {
  const stranded = strandedOf(step.state);
  if (stranded.length === 0) return;
  const world = step.worldOf(step.state);
  const splashed = new Set((step.state.water.spills ?? []).flatMap(({ cells }) => cells.map(({ x, y }) => world.indexOf(x, y))));
  for (const actor of stranded) advanceStranded(step, actor, world, splashed);
}
