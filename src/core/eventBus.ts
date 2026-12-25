import type { GameEventEmitter, GameEventHandler, GameEventName } from "../contracts";

export function createEventBus(): GameEventEmitter {
  // Der Name bestimmt den Typ des Zuhörers. Das kann eine Map nicht ausdrücken, `on` und `emit` sichern es ab.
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
    emit(name, payload) {
      for (const handler of handlers.get(name) ?? []) handler(payload as never);
    },
  };
}
