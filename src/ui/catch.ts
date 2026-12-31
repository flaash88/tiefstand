/** Was ein Tier hergegeben hat und ob noch mehr drin gewesen wäre. Ohne Browser, damit es sich testen lässt. */
import type { ItemId, ItemStack, SpeciesDef } from "../contracts";
import { bonusOf } from "../core/stranded";

export interface Catch {
  /** Ein Platz je Stück, das es geben kann. `null`: Der blieb leer. Was dort läge, verrät er nicht. */
  readonly places: readonly (ItemId | null)[];
  /** Es war alles, was zu holen ist, und das waren mehrere Stücke. */
  readonly isWhole: boolean;
}

/** `def` fehlt, wenn die Beute von keinem Tier kommt. Dann gibt es nur, was da ist. */
export function catchOf(def: SpeciesDef | undefined, stacks: readonly ItemStack[]): Catch {
  const got = piecesOf(stacks);
  const most = def ? piecesOf([...def.drops, ...bonusOf(def)]).length : 0;
  return { places: [...got, ...Array.from({ length: Math.max(0, most - got.length) }, () => null)], isWhole: most > 1 && got.length >= most };
}

const piecesOf = (stacks: readonly ItemStack[]): readonly ItemId[] => stacks.flatMap(({ item, count }) => Array.from({ length: count }, () => item));
