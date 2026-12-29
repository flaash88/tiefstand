import { STEP_SECONDS } from "../contracts";

/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;

export interface StepClock {
  /** Hält das Bild so lange an, etwa bei einem Treffer. Die Simulation merkt davon nichts. */
  hold(seconds: number): void;
  /** So viel vom letzten Bild ist wirklich vergangen, ohne Pause und Stillstand. Danach richten sich Splitter und Schweife. */
  readonly ranSeconds: number;
  /** Zeit seit dem letzten Rechenschritt. */
  readonly pendingSeconds: number;
  /** Ruft `step` für jeden fälligen Rechenschritt auf. In der Pause bleibt die Zeit stehen, auch zwischen zwei Schritten. */
  advance(deltaSeconds: number, isPaused: boolean, step: () => void): void;
}

/** Verteilt die unterschiedlich langen Bilder auf feste Rechenschritte. */
export function createStepClock(): StepClock {
  let pendingSeconds = 0;
  let heldSeconds = 0;
  let ranSeconds = 0;
  /** Verbraucht so viel vom Stillstand, wie in diese Zeit passt. */
  const stand = (seconds: number) => {
    const held = Math.min(heldSeconds, seconds);
    heldSeconds -= held;
    ranSeconds -= held;
    return held;
  };
  return {
    get pendingSeconds() {
      return pendingSeconds;
    },
    get ranSeconds() {
      return ranSeconds;
    },
    hold(seconds) {
      heldSeconds = Math.max(heldSeconds, seconds);
    },
    advance(deltaSeconds, isPaused, step) {
      ranSeconds = isPaused ? 0 : deltaSeconds;
      if (isPaused) return;
      pendingSeconds = Math.min(pendingSeconds + deltaSeconds - stand(deltaSeconds), MAX_CATCH_UP_SECONDS);
      while (pendingSeconds >= STEP_SECONDS) {
        step();
        pendingSeconds -= STEP_SECONDS;
        // Ein Treffer in diesem Schritt: Das Bild zeigt genau ihn und nicht schon, was danach kommt.
        if (pendingSeconds >= STEP_SECONDS) pendingSeconds -= stand(pendingSeconds);
      }
    },
  };
}
