/** Was in der Tasche liegt, in Gruppen, und wofür man es braucht. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, GameHandle, ItemId, PlayerState, RecipeDef, StationId, StorageState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { isInHarborAt } from "../core/objects";
import { bonusOf } from "../core/stranded";
import { finds, groupOfItem, GROUPS, type Group } from "./recipes";
import { costView, countOf, itemName, recipeView, type CostView, type RecipeView } from "./views";

export interface CarriedGroup {
  readonly id: Group;
  readonly items: readonly ItemId[];
}

/** Alles, was man dabeihat, in denselben Gruppen wie beim Craften. Leere Gruppen fehlen. */
export function carriedGroups(content: GameContent, { inventory }: PlayerState, query = ""): readonly CarriedGroup[] {
  const found = content.items.filter(({ id }) => countOf(inventory, id) > 0 && finds(query, itemName(content, id))).map(({ id }) => id);
  return GROUPS.map((group) => ({ id: group, items: found.filter((id) => groupOfItem(content, id) === group) })).filter(({ items }) => items.length > 0);
}

export const SORTS = ["group", "new", "name", "amount"] as const;
export type Sort = (typeof SORTS)[number];

/** Alles in einer einzigen Reihe, ohne Gruppen. `owned`: in der Reihenfolge, in der man es zum ersten Mal hatte. */
export function sorted(content: GameContent, { inventory }: PlayerState, by: Exclude<Sort, "group">, owned: readonly ItemId[], query = ""): readonly ItemId[] {
  const found = content.items.filter(({ id }) => countOf(inventory, id) > 0 && finds(query, itemName(content, id))).map(({ id }) => id);
  if (by === "name") return found.toSorted((a, b) => itemName(content, a).localeCompare(itemName(content, b), "de"));
  if (by === "amount") return found.toSorted((a, b) => countOf(inventory, b) - countOf(inventory, a));
  return found.toSorted((a, b) => owned.indexOf(b) - owned.indexOf(a));
}

/** Etwas, wofür nicht mehr viel fehlt: ein Rezept oder ein Werkplatz. */
export interface Almost {
  readonly kind: "recipe" | "station";
  readonly id: string;
  readonly missing: readonly CostView[];
  /** So viele Stück braucht es insgesamt, so viele davon hat man. */
  readonly need: number;
  readonly have: number;
}

/** Was fast beisammen ist, das Nächste zuerst. Was gleich geht, steht schon beim Craften ganz oben. */
export function almostReady(content: GameContent, player: PlayerState, stations: readonly StationId[] = []): readonly Almost[] {
  const near = (kind: Almost["kind"], id: string, cost: readonly CostView[]): readonly Almost[] => {
    const need = cost.reduce((sum, part) => sum + part.need, 0);
    const have = cost.reduce((sum, part) => sum + Math.min(part.need, part.have), 0);
    return have === 0 || have === need ? [] : [{ kind, id, missing: cost.filter((part) => part.have < part.need), need, have }];
  };
  return [
    ...content.recipes.filter(({ result }) => countOf(player.inventory, result.item) === 0).flatMap((recipe) => near("recipe", recipe.id, costView(recipe.cost, player))),
    ...(content.stations ?? []).filter(({ id }) => !stations.includes(id)).flatMap(({ id, cost }) => near("station", id, costView(cost, player))),
  ].toSorted((a, b) => a.need - a.have - (b.need - b.have) || b.have / b.need - a.have / a.need);
}

/** So viele Truhen mit eigenem Namen nennt ein Hinweis, der Rest heißt „Lager“. */
const NAMED = 2;

/** Woher eine Zutat käme: „Tasche 7, Lager 4“. Hat eine Truhe einen Namen, steht der da. Leer: Alles liegt in der Tasche. */
export function storedText(game: Pick<GameHandle, "content" | "state">, { inventory }: PlayerState, item: ItemId): string {
  const { content, state } = game;
  const chests = (state.placed ?? [])
    .filter((thing): thing is StorageState => thing.kind === "storage" && countOf(thing.inventory, item) > 0 && isInHarborAt(content, state, { x: thing.x + 0.5, y: thing.y + 0.5 }))
    .map(({ name = "", inventory: stored }) => ({ name, count: countOf(stored, item) }));
  if (chests.length === 0) return "";
  const named = chests.filter(({ name }) => name !== "").toSorted((a, b) => b.count - a.count).slice(0, NAMED);
  const rest = chests.filter((chest) => !named.includes(chest)).reduce((sum, { count }) => sum + count, 0);
  const inBag = countOf(inventory, item);
  return [
    ...(inBag > 0 ? [{ name: texts.desk.inBag, count: inBag }] : []),
    ...named,
    ...(rest > 0 ? [{ name: texts.desk.inStore, count: rest }] : []),
  ].map(({ name, count }) => `${name} ${count}`).join(", ");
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
