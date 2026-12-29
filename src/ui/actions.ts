import type { Vec2 } from "../contracts";

export type Action = "jump" | "mine" | "build" | "interact" | "dodge";
/** Für Ausweichen gibt es keinen Knopf am Bildschirm. */
export type PadAction = Exclude<Action, "dodge">;

/**
 * So lange zählt auch der kürzeste Tipp als gedrückt. Die Spiellogik fragt nur einmal pro Bild nach,
 * ein schneller Tipp zwischen zwei Bildern ginge sonst verloren.
 */
export const MIN_PRESS_MS = 80;

/** Was gerade ein Finger oder eine Taste drückt. `source` ist die Kennung des Fingers oder der Taste. */
export interface ActionPresses {
  /** Drückt eine Quelle etwas anderes als vorher, rutscht sie hinüber. */
  press(action: Action, source: number | string): void;
  lift(source: number | string): void;
  isDown(action: Action): boolean;
  releaseAll(): void;
}

/** `onPress` kommt einmal pro neuem Druck. */
export function createActionPresses(now: () => number, onPress: (action: Action) => void): ActionPresses {
  const held = new Map<number | string, Action>();
  const pressedAt = new Map<Action, number>();
  const isHeld = (action: Action) => [...held.values()].includes(action);

  return {
    press(action, source) {
      if (held.get(source) === action) return;
      const isNew = !isHeld(action);
      held.set(source, action);
      if (!isNew) return;
      pressedAt.set(action, now());
      onPress(action);
    },
    lift(source) {
      held.delete(source);
    },
    isDown: (action) => isHeld(action) || now() - (pressedAt.get(action) ?? -Infinity) < MIN_PRESS_MS,
    releaseAll() {
      held.clear();
      pressedAt.clear();
    },
  };
}

export interface ActionTarget extends Vec2 {
  readonly action: PadAction;
  readonly radius: number;
}

/** So weit neben einem Knopf zählt der Daumen noch, in CSS-Pixeln. */
const THUMB_SLACK = 22;

/** Der Knopf, der dem Daumen am nächsten ist. Gemessen wird vom Rand, damit kleine Knöpfe nicht untergehen. */
export function nearestAction(thumb: Vec2, targets: readonly ActionTarget[]): PadAction | null {
  let best: PadAction | null = null;
  let bestGap = THUMB_SLACK;
  for (const { action, x, y, radius } of targets) {
    const gap = Math.hypot(thumb.x - x, thumb.y - y) - radius;
    if (gap > bestGap) continue;
    best = action;
    bestGap = gap;
  }
  return best;
}
