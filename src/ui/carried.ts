/** Was in der Tasche liegt, in Gruppen, und wofür man es braucht. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, ItemId, PlayerState, RecipeDef } from "../contracts";
import { finds, groupOfItem, GROUPS, type Group } from "./recipes";
import { countOf, itemName } from "./views";

export interface CarriedGroup {
  readonly id: Group;
  readonly items: readonly ItemId[];
}

/** Alles, was man dabeihat, in denselben Gruppen wie beim Craften. Leere Gruppen fehlen. */
export function carriedGroups(content: GameContent, { inventory }: PlayerState, query = ""): readonly CarriedGroup[] {
  const found = content.items.filter(({ id }) => countOf(inventory, id) > 0 && finds(query, itemName(content, id))).map(({ id }) => id);
  return GROUPS.map((group) => ({ id: group, items: found.filter((id) => groupOfItem(content, id) === group) })).filter(({ items }) => items.length > 0);
}

export interface Use {
  readonly recipe: RecipeDef;
  readonly need: number;
}

/** Wofür man es beim Craften braucht. */
export const usesOf = ({ recipes }: GameContent, id: ItemId): readonly Use[] =>
  recipes.flatMap((recipe) => {
    const need = recipe.cost.find(({ item }) => item === id)?.count;
    return need === undefined ? [] : [{ recipe, need }];
  });

export interface Spot {
  readonly x: number;
  readonly y: number;
}
export type Step = "left" | "right" | "up" | "down" | "first" | "last";

/**
 * Wohin die Auswahl zwischen den Feldern wandert, mit ihren Mitten in Lesereihenfolge. Seitlich geht es der Reihe nach, hinauf und
 * hinunter in die nächste Reihe, dort auf das nächstgelegene Feld. An den Enden bleibt sie stehen.
 */
export function stepped(spots: readonly Spot[], at: number, step: Step): number {
  const here = spots[at];
  const last = spots.length - 1;
  if (!here || step === "first") return 0;
  if (step === "last") return last;
  if (step === "left") return Math.max(0, at - 1);
  if (step === "right") return Math.min(last, at + 1);
  const way = step === "down" ? 1 : -1;
  const ahead = spots.filter(({ y }) => (y - here.y) * way > 1);
  if (ahead.length === 0) return at;
  const row = Math.min(...ahead.map(({ y }) => (y - here.y) * way));
  const nearest = ahead.filter(({ y }) => (y - here.y) * way < row + 1).toSorted((a, b) => Math.abs(a.x - here.x) - Math.abs(b.x - here.x))[0];
  return nearest ? spots.indexOf(nearest) : at;
}
