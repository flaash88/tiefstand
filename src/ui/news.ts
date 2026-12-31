/** Was neu ist und noch niemand angesehen hat. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, InventoryState, ItemId, RecipeId } from "../contracts";
import type { Memories } from "./memory";

export interface News {
  readonly items: ReadonlySet<ItemId>;
  readonly recipes: ReadonlySet<RecipeId>;
}

/** Diese Rezepte kennt man wirklich: Man hatte alles, was dafür nötig ist, schon einmal in der Hand. */
const understood = ({ recipes }: Pick<GameContent, "recipes">, owned: readonly ItemId[]) =>
  recipes.filter(({ cost }) => cost.every(({ item }) => owned.includes(item))).map(({ id }) => id);

const carried = ({ counts }: InventoryState) => Object.keys(counts).filter((item) => (counts[item] ?? 0) > 0);

/** Womit ein Spiel ohne Gedächtnis beginnt. Was man schon dabeihat, ist nicht neu, sonst trüge in alten Ständen alles einen Punkt. */
export function firstMemories(content: Pick<GameContent, "recipes">, inventory: InventoryState): Memories {
  const owned = carried(inventory);
  return { owned, items: owned, recipes: understood(content, owned), pinned: null, talks: {}, found: {} };
}

/** Was in der Tasche zum ersten Mal liegt. Leer: nichts. */
export const firstSeen = ({ owned }: Pick<Memories, "owned">, inventory: InventoryState): readonly ItemId[] => carried(inventory).filter((item) => !owned.includes(item));

export function newsOf(content: Pick<GameContent, "recipes">, { owned, items, recipes }: Pick<Memories, "owned" | "items" | "recipes">, inventory: InventoryState): News {
  return {
    // Einen Punkt trägt nur, was man auch ansehen kann.
    items: new Set(carried(inventory).filter((item) => owned.includes(item) && !items.includes(item))),
    recipes: new Set(understood(content, owned).filter((id) => !recipes.includes(id))),
  };
}
