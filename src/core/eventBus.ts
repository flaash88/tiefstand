import type { GameEvent, GameEventHandler, GameEventName, GameEvents } from "../contracts";

export interface EventBus extends GameEvents {
  emit(event: GameEvent): void;
}

export function createEventBus(): EventBus {
  // Der Name bestimmt den Typ des Zuhörers. Das kann eine Map nicht ausdrücken, `on` und `GameEvent` sichern es ab.
  const handlers = new Map<GameEventName, Set<GameEventHandler<never>>>();

  return {
    on(name, handler) {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    },
    emit({ name, payload }) {
      for (const handler of handlers.get(name) ?? []) handler(payload as never);
    },
  };
}
