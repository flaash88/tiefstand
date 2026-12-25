import type { ItemId } from "./world";

export interface ItemStack {
  readonly item: ItemId;
  readonly count: number;
}

/** Anzahl pro Gegenstand. Fehlender Eintrag bedeutet 0. Es gibt keine Plätze und kein Gewicht. */
export interface InventoryState {
  readonly counts: Readonly<Record<ItemId, number>>;
}
