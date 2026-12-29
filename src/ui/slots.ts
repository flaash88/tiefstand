import type { SaveSlot, SaveSlotId } from "../contracts/modules";

/** Texte für die Spielzeit aus `oberflaeche.json`. */
export interface TimeWords {
  readonly hours: string;
  readonly minutes: string;
  readonly fresh: string;
}

/** Gespielte Zeit, abgerundet auf Minuten. */
export function playTime(playSeconds: number, { hours, minutes, fresh }: TimeWords): string {
  const total = Math.floor(playSeconds / 60);
  if (total < 1) return fresh;
  const [whole, rest] = [Math.floor(total / 60), total % 60];
  return whole === 0 ? `${rest} ${minutes}` : `${whole} ${hours} ${rest} ${minutes}`;
}

/** Hier beginnt „Neues Spiel“. `null`: Alle Plätze sind belegt. */
export const firstFree = (slots: readonly SaveSlot[]): SaveSlotId | null => slots.find(({ summary }) => summary === null)?.id ?? null;

/** Der nächste Platz in der Liste. An den Enden ist Schluss. */
export function neighbour(slots: readonly SaveSlot[], from: SaveSlotId, step: 1 | -1): SaveSlotId {
  const index = slots.findIndex(({ id }) => id === from) + step;
  return slots[index]?.id ?? from;
}

/** Hat sich an den Plätzen etwas geändert, etwa in einem anderen Reiter? */
export const sameSlots = (a: readonly SaveSlot[], b: readonly SaveSlot[]): boolean =>
  a.length === b.length && a.every(({ id, summary }, i) => id === b[i]?.id && summary?.savedAt === b[i]?.summary?.savedAt);
