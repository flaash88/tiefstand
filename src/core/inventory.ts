import type { GameContent, InventoryState, ItemStack } from "../contracts";

const countOf = (inventory: InventoryState, item: string) => inventory.counts[item] ?? 0;

export const hasItems = (inventory: InventoryState, { item, count }: ItemStack) => countOf(inventory, item) >= count;

export function addItems(inventory: InventoryState, { item, count }: ItemStack): InventoryState {
  return { counts: { ...inventory.counts, [item]: countOf(inventory, item) + count } };
}

/** Liefert das Inventar nach dem Bezahlen, oder null, wenn etwas fehlt. */
export function payItems(inventory: InventoryState, cost: readonly ItemStack[]): InventoryState | null {
  const counts = { ...inventory.counts };
  for (const { item, count } of cost) {
    const left = (counts[item] ?? 0) - count;
    if (left < 0) return null;
    if (left === 0) delete counts[item];
    else counts[item] = left;
  }
  return { counts };
}

/** Bester Wert unter den Werkzeugen, die jemand besitzt. */
export function bestTool(content: GameContent, inventory: InventoryState, value: "miningPower" | "airBonusSeconds"): number {
  let best = 0;
  for (const item of content.items) {
    if (item.kind === "tool" && countOf(inventory, item.id) > 0) best = Math.max(best, item[value] ?? 0);
  }
  return best;
}
