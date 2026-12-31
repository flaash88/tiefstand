/** Was in der Tasche liegt, in Gruppen, und wofür man es braucht. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, ItemId, PlayerState, RecipeDef, StationId } from "../contracts";
import { bonusOf } from "../core/stranded";
import { finds, groupOfItem, GROUPS, type Group } from "./recipes";
import { countOf, itemName, recipeView, type CostView, type RecipeView } from "./views";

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
  readonly status: RecipeView["status"];
  /** Was dafür noch fehlt. */
  readonly missing: readonly CostView[];
}

/** Wofür man es beim Craften braucht. Zuerst, was gleich geht, dann, was am wenigsten braucht. Was man schon hat, steht unten. */
export function usesOf(content: GameContent, id: ItemId, player: PlayerState, inHarbor: boolean, stations: readonly StationId[] = []): readonly Use[] {
  const lacks = ({ status, missing }: Use) => (status === "owned" ? Infinity : missing.reduce((sum, { need, have }) => sum + need - have, status === "stationMissing" ? 0.5 : 0));
  return content.recipes
    .flatMap((recipe): readonly Use[] => {
      const need = recipe.cost.find(({ item }) => item === id)?.count;
      if (need === undefined) return [];
      const { cost, status } = recipeView(content, recipe, player, inHarbor, stations);
      return [{ recipe, need, status, missing: cost.filter((part) => part.have < part.need) }];
    })
    .toSorted((a, b) => (lacks(a) === lacks(b) ? 0 : lacks(a) - lacks(b)));
}

/** Hat man alles dafür beisammen? Zum Craften muss man vielleicht noch ins Haus. */
export const isAtHand = ({ status }: Pick<Use, "status">) => status === "ready" || status === "harborOnly";

/** Lässt ein Tier das zurück? */
export const isLoot = ({ species = [] }: Pick<GameContent, "species">, id: ItemId) => species.some((def) => [...def.drops, ...bonusOf(def)].some(({ item }) => item === id));

/** Welches neue Beutestück die Tasche zuerst zeigt: möglichst eines, aus dem man gleich etwas bauen kann. */
export function lootToShow(content: GameContent, fresh: ReadonlySet<ItemId>, player: PlayerState, inHarbor: boolean, stations: readonly StationId[] = []): ItemId | null {
  const loot = content.items.filter(({ id }) => fresh.has(id) && isLoot(content, id) && countOf(player.inventory, id) > 0).map(({ id }) => id);
  return loot.find((id) => usesOf(content, id, player, inHarbor, stations).some(isAtHand)) ?? loot[0] ?? null;
}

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
