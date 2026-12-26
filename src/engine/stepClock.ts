import { STEP_SECONDS } from "../contracts";

/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;

export interface StepClock {
  /** Zeit seit dem letzten Rechenschritt. */
  readonly pendingSeconds: number;
  /** Ruft `step` für jeden fälligen Rechenschritt auf. In der Pause bleibt die Zeit stehen, auch zwischen zwei Schritten. */
  advance(deltaSeconds: number, isPaused: boolean, step: () => void): void;
}

/** Verteilt die unterschiedlich langen Bilder auf feste Rechenschritte. */
export function createStepClock(): StepClock {
  let pendingSeconds = 0;
  return {
    get pendingSeconds() {
      return pendingSeconds;
    },
    advance(deltaSeconds, isPaused, step) {
      if (isPaused) return;
      pendingSeconds = Math.min(pendingSeconds + deltaSeconds, MAX_CATCH_UP_SECONDS);
      while (pendingSeconds >= STEP_SECONDS) {
        step();
        pendingSeconds -= STEP_SECONDS;
      }
    },
  };
}
