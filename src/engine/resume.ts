import type { SaveSlotId } from "../contracts/modules";
import { SLOT_IDS } from "./saves";

const KEY = "tiefstand.weiter";

/**
 * Lädt sich die Seite selbst neu, geht es auf demselben Platz gleich weiter. Lädt sie jemand anders, steht der
 * Startbildschirm da. Das weiß nur dieser Reiter, darum `sessionStorage`.
 */
export function createResume(storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">) {
  return {
    remember(slot: SaveSlotId | null): void {
      try {
        if (slot === null) storage().removeItem(KEY);
        else storage().setItem(KEY, String(slot));
      } catch {
        // Dann führt der Weg eben über den Startbildschirm.
      }
    },
    /** Gilt genau einmal. */
    take(): SaveSlotId | null {
      try {
        const kept = storage().getItem(KEY);
        storage().removeItem(KEY);
        return SLOT_IDS.find((slot) => String(slot) === kept) ?? null;
      } catch {
        return null;
      }
    },
  };
}
