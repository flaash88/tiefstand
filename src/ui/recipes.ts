/** Ordnet die Rezepte: was gerade geht, Lieblinge, Gruppen, Suche. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, ItemId, PlayerState, RecipeDef, RecipeGroup, RecipeId, StationId } from "../contracts";
import { itemDef, itemName, recipeView, type CostView, type RecipeView } from "./views";

/** Gruppen für Tasche und Craften. `material`: Was nur in etwas anderem steckt, auch wenn man es selbst craftet. */
export type Group = RecipeGroup | "material";
export const GROUPS: readonly Group[] = ["tool", "diving", "weapon", "building", "furniture", "food", "clothing", "material"];

/** Wo man etwas macht: in der Hand, an der Werkbank oder an einem Werkplatz, den man aufbaut. */
export type PlaceId = "hand" | "bench" | (StationId & {});
export const placeOfRecipe = ({ station, needs }: RecipeDef): PlaceId => needs ?? (station === "harbor" ? "bench" : "hand");
/** Alles von einem Werkplatz. */
export type AtPlace = `at:${string}`;

/** `named` und `needing` gibt es nur beim Suchen: Treffer im Namen und Treffer in den Zutaten. */
export type SectionId = "now" | "favourites" | Group | "named" | "needing" | AtPlace;

export interface Section {
  readonly id: SectionId;
  readonly recipes: readonly RecipeDef[];
}

/** Steht im Rezept keine Gruppe, folgt sie aus dem, was dabei entsteht. */
export const groupOf = (content: GameContent, { group, result }: RecipeDef): Group => group ?? groupByKind(content, result.item);

/** Dieselbe Gruppe, wenn man es schon hat. */
export function groupOfItem(content: GameContent, id: ItemId): Group {
  const recipe = content.recipes.find(({ result }) => result.item === id);
  return recipe ? groupOf(content, recipe) : groupByKind(content, id);
}

function groupByKind(content: GameContent, id: ItemId): Group {
  const item = itemDef(content, id);
  switch (item.kind) {
    case "material":
    case "weapon":
    case "food":
      return item.kind;
    case "gadget":
      return "tool";
    case "clothing":
      return item.slot === "fins" ? "diving" : "clothing";
    case "bag":
      return "clothing";
    case "tool":
      return item.airBonusSeconds === undefined ? "tool" : "diving";
    case "placeable":
    case "fixture":
      return "building";
  }
}

const plain = (text: string) => text.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/\p{M}/gu, "");
const spelledOut = (text: string) => text.toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss");
/** Lange Namen sagen mit einem unsichtbaren Zeichen, wo sie umbrechen dürfen. Danach sucht niemand. */
const unbroken = (text: string) => text.replaceAll("\u00ad", "");
/** Findet „Säge“ mit säge, sage und saege. */
const searchable = (text: string) => `${plain(unbroken(text))} ${spelledOut(unbroken(text))}`;
const wordsOf = (query: string) => plain(unbroken(query)).split(/\s+/).filter(Boolean);
/** Stehen alle gesuchten Wörter in diesem Text? Wer nichts sucht, findet alles. */
export const finds = (query: string, text: string) => {
  const target = searchable(text);
  return wordsOf(query).every((word) => target.includes(word));
};

/** Was man einzeln ansehen kann, in der Reihenfolge der Zeichen über der Liste. */
export type Filter = "now" | "favourites" | Group | AtPlace;
const FILTERS: readonly Filter[] = ["now", "favourites", ...GROUPS];
/** Bis hierher sieht man die ganze Liste auf einen Blick. */
const FEW = 6;

function entriesOf(content: GameContent, player: PlayerState, inHarbor: boolean, favourites: ReadonlySet<RecipeId>, stations: readonly StationId[]) {
  return content.recipes.map((recipe, index) => {
    const { status, cost } = recipeView(content, recipe, player, inHarbor, stations);
    const missing = cost.reduce((sum, { need, have }) => sum + Math.max(0, need - have), 0);
    // Was fast geht, steht oben. Werkzeug, das man schon hat, steht unten.
    const rank = status === "ready" ? -1 : status === "owned" ? Infinity : missing;
    return { recipe, index, rank, isReady: status === "ready", isFavourite: favourites.has(recipe.id), group: groupOf(content, recipe) };
  });
}
type Entry = ReturnType<typeof entriesOf>[number];

const byRank = (a: Entry, b: Entry) => (a.rank === b.rank ? a.index - b.index : a.rank - b.rank);
const section = (id: SectionId, found: readonly Entry[]): readonly Section[] => (found.length === 0 ? [] : [{ id, recipes: found.map(({ recipe }) => recipe) }]);
const likedFirst = (a: Entry, b: Entry) => Number(b.isFavourite) - Number(a.isFavourite) || a.index - b.index;
const belongsTo = (filter: Filter, { isReady, isFavourite, group, recipe }: Entry) =>
  filter === "now" ? isReady : filter === "favourites" ? isFavourite : filter.startsWith("at:") ? `at:${placeOfRecipe(recipe)}` === filter : group === filter;

/** Welche Zeichen über der Liste stehen. Leere Gruppen fehlen, und bei wenigen Rezepten braucht es gar keine. */
export function filtersOf(content: GameContent, player: PlayerState, inHarbor: boolean, favourites: ReadonlySet<RecipeId>, stations: readonly StationId[] = []): readonly Filter[] {
  if (content.recipes.length <= FEW) return [];
  const entries = entriesOf(content, player, inHarbor, favourites, stations);
  return FILTERS.filter((filter) => entries.some((entry) => belongsTo(filter, entry)));
}

/**
 * Alle Rezepte, jedes genau einmal. Leere Abschnitte fehlen.
 * Mit `only` nur diese Gruppe, dann aber ganz: auch, was sonst unter „Sofort craftbar“ oder bei den Lieblingen steht.
 */
export function sectionsOf(
  content: GameContent,
  player: PlayerState,
  inHarbor: boolean,
  favourites: ReadonlySet<RecipeId>,
  query = "",
  only: Filter | null = null,
  stations: readonly StationId[] = [],
): readonly Section[] {
  const entries = entriesOf(content, player, inHarbor, favourites, stations);

  if (query.trim()) {
    const named = entries.filter(({ recipe }) => finds(query, itemName(content, recipe.result.item)));
    const needing = entries.filter(
      (entry) => !named.includes(entry) && finds(query, [entry.recipe.result, ...entry.recipe.cost].map(({ item }) => itemName(content, item)).join(" ")),
    );
    return [...section("named", named.toSorted(byRank)), ...section("needing", needing.toSorted(byRank))];
  }

  if (only) return section(only, entries.filter((entry) => belongsTo(only, entry)).toSorted(only === "now" ? likedFirst : byRank));

  const rest = entries.filter(({ isReady }) => !isReady);
  return [
    ...section("now", entries.filter(({ isReady }) => isReady).toSorted(likedFirst)),
    ...section("favourites", rest.filter(({ isFavourite }) => isFavourite).toSorted(byRank)),
    ...GROUPS.flatMap((group) => section(group, rest.filter((entry) => !entry.isFavourite && entry.group === group).toSorted(byRank))),
  ];
}

/** Das angeheftete Rezept am Bildschirmrand. */
export interface PinView {
  /** Nur, was noch fehlt. */
  readonly missing: readonly CostView[];
  readonly status: Exclude<RecipeView["status"], "owned">;
}

/** `null`: Es ist fertig, man hat es schon, und ein zweites braucht niemand. */
export function pinView(content: GameContent, recipe: RecipeDef, player: PlayerState, inHarbor: boolean, stations: readonly StationId[] = []): PinView | null {
  const { cost, status } = recipeView(content, recipe, player, inHarbor, stations);
  return status === "owned" ? null : { missing: cost.filter(({ need, have }) => have < need), status };
}

export type Move = "next" | "previous" | "nextSection" | "previousSection" | "first" | "last";

/** Wohin die Auswahl mit einer Taste wandert. An den Enden bleibt sie stehen. */
export function moved(sections: readonly Section[], selected: RecipeId | null, move: Move): RecipeId | null {
  const all = sections.flatMap(({ recipes }) => recipes);
  const at = all.findIndex(({ id }) => id === selected);
  if (at < 0) return all[0]?.id ?? null;
  const here = sections.findIndex(({ recipes }) => recipes.some(({ id }) => id === selected));
  switch (move) {
    case "first":
      return all[0]?.id ?? null;
    case "last":
      return all.at(-1)?.id ?? null;
    case "next":
      return all[Math.min(all.length - 1, at + 1)]?.id ?? null;
    case "previous":
      return all[Math.max(0, at - 1)]?.id ?? null;
    case "nextSection":
      return (sections[here + 1]?.recipes[0] ?? all.at(-1))?.id ?? null;
    case "previousSection": {
      // Wie beim Blättern in Musik: erst zum Anfang dieses Abschnitts, dann zum vorigen.
      const start = sections[here]?.recipes[0]?.id;
      return (start !== selected ? start : (sections[here - 1]?.recipes[0]?.id ?? start)) ?? null;
    }
  }
}

export type Amount = "one" | "five" | "most";
export const FIVE = 5;
/** Mehr auf einmal craftet niemand, und jedes Stück ist ein eigener Befehl. */
const MOST = 99;

/** Wie oft „×1“, „×5“ und „Max“ gerade craften. `possible`: so oft reicht das Material. */
export const timesOf = (amount: Amount, possible: number) => (amount === "one" || possible <= 1 ? 1 : amount === "five" ? Math.min(FIVE, possible) : Math.min(MOST, possible));
/** Was sich gerade wählen lässt. ×5 gibt es erst, wenn es für fünf reicht. */
export const amountsFor = (possible: number): readonly Amount[] => (possible <= 1 ? ["one"] : possible < FIVE ? ["one", "most"] : ["one", "five", "most"]);

/** Höchstens so viele Schattenrisse stehen in einer Gruppe. */
const SHADES = 3;

export interface ShadedSection extends Section {
  /** Was hier noch im Dunkeln liegt. */
  readonly shades: readonly RecipeDef[];
}

/**
 * Setzt die Schattenrisse in ihre Gruppen, auch in solche, in denen man noch gar nichts kennt. In „Sofort craftbar“, bei den
 * Lieblingen und beim Suchen verrät das Fenster davon nichts.
 */
export function withShades(content: GameContent, sections: readonly Section[], veiled: readonly RecipeDef[], query = "", only: Filter | null = null): readonly ShadedSection[] {
  const shadesOf = (id: SectionId) => veiled.filter((recipe) => (id.startsWith("at:") ? `at:${placeOfRecipe(recipe)}` === id : groupOf(content, recipe) === id)).slice(0, SHADES);
  if (query.trim() || veiled.length === 0) return sections.map((known) => ({ ...known, shades: [] }));
  const isGroup = (id: SectionId): id is Group => (GROUPS as readonly SectionId[]).includes(id);
  const listed = (id: SectionId): readonly ShadedSection[] => {
    const recipes = sections.find((known) => known.id === id)?.recipes ?? [];
    const shades = shadesOf(id);
    return recipes.length + shades.length === 0 ? [] : [{ id, recipes, shades }];
  };
  if (only) return listed(only);
  return [...sections.filter(({ id }) => !isGroup(id)).map((known) => ({ ...known, shades: [] })), ...GROUPS.flatMap(listed)];
}
