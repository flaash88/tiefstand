import type { GameState, PlacedId, PlayerId, Vec2 } from "../../contracts";

/** So weit darf man sich bewegen, bevor der Deckel zufällt, in Feldern. */
const STEP_AWAY = 0.7;

/**
 * Welche Truhen gerade offen stehen. Offen ist sie, bis jeder, der hineingesehen hat, einen Schritt weggeht. Bild und Ton
 * richten sich beide danach, darum steht es hier und nicht zweimal.
 */
export interface Lids {
  /** Jemand hat sie geöffnet. `true`: Sie war bis eben zu. */
  open(storage: PlacedId, player: PlayerId, state: GameState): boolean;
  isOpen(storage: PlacedId): boolean;
  /** Truhen, deren Deckel seit dem letzten Aufruf zugefallen ist. Was abgebaut wurde, fällt nicht zu. */
  settle(state: GameState): readonly PlacedId[];
}

const playerOf = (state: GameState, id: PlayerId) => state.players.find((player) => player.id === id && player.presence !== "gone");

export function createLids(): Lids {
  const guests = new Map<PlacedId, Map<PlayerId, Vec2>>();
  return {
    open(storage, player, state) {
      const wasShut = !guests.has(storage);
      const from = playerOf(state, player)?.position;
      if (!from) return false;
      guests.set(storage, (guests.get(storage) ?? new Map<PlayerId, Vec2>()).set(player, from));
      return wasShut;
    },
    isOpen: (storage) => guests.has(storage),
    settle(state) {
      const fallen: PlacedId[] = [];
      for (const [storage, around] of guests) {
        for (const [id, from] of around) {
          const now = playerOf(state, id)?.position;
          if (!now || Math.hypot(now.x - from.x, now.y - from.y) > STEP_AWAY) around.delete(id);
        }
        const stands = (state.placed ?? []).some(({ id }) => id === storage);
        if (stands && around.size > 0) continue;
        guests.delete(storage);
        if (stands) fallen.push(storage);
      }
      return fallen;
    },
  };
}
