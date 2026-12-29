import { advanceSpit } from "./spit";
import type { Step } from "./step";
import { advanceHarpoon } from "./striking";

/** Lässt alles einen Schritt weiterfliegen. */
export function advanceProjectiles(step: Step): void {
  for (const shot of step.state.projectiles ?? []) {
    if (shot.kind === "harpoon") {
      advanceHarpoon(step, shot);
      continue;
    }
    const next = advanceSpit(step, shot);
    const projectiles = (step.state.projectiles ?? []).flatMap((other) => (other.id === shot.id ? (next ? [next] : []) : [other]));
    step.state = { ...step.state, projectiles };
  }
}
