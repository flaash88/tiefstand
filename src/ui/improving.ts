/** Was sich aus einem Ding machen lässt, das man schon hat, und ob es mit der Hand oder per Knopf geht. Ohne Browser, damit es sich testen lässt. */
import type { GameCommand, GameContent, GameState, ItemId, ItemPlace, PieceState, PlayerState, RecipeDef, UpgradeDef, WorkTarget } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { jobOf, pieceAt } from "../core/craftable";
import { costFor, mustMakeByHand } from "../core/crafting";
import { countedFor } from "../core/storage";

export type Step = "upgrade" | "refine";

export interface Improvement {
  readonly step: Step;
  /** Fehlt beim Nachbessern. */
  readonly upgrade?: UpgradeDef;
  readonly at: ItemPlace;
  /** So ist das Stück jetzt. */
  readonly piece: PieceState;
  /** Auch der andere Schritt ginge. */
  readonly hasOther: boolean;
}

/** Ein Rezept, wie es im Fenster steht. Hat man das Ding schon, geht es darin um den nächsten Schritt an diesem Stück, mit dessen Preis. */
export interface Listed extends RecipeDef {
  readonly improves?: Improvement;
}

/** „Verbessert und gut gelungen.“ Leer: ein gewöhnliches Stück. */
export function pieceWords({ upgrades = 0, isFine = false }: PieceState = {}): string {
  const { pieces } = texts.desk.smith;
  return upgrades > 0 ? pieces[isFine ? "both" : "upgraded"] : isFine ? pieces.fine : "";
}

interface Found {
  readonly at: ItemPlace;
  readonly piece: PieceState;
}

const worthOf = ({ upgrades = 0, isFine = false }: PieceState) => upgrades * 2 + Number(isFine);

/** Das beste Stück davon: erst in der Tasche, dann in den Truhen, die hier mitzählen. */
export function bestOf(content: GameContent, state: GameState, player: PlayerState, item: ItemId): Found | null {
  const inside = (slots: PlayerState["inventory"]["slots"], place: (slot: number) => ItemPlace): readonly Found[] =>
    (slots ?? []).flatMap((stack, slot) => (stack?.item === item && stack.count === 1 ? [{ at: place(slot), piece: stack.piece ?? {} }] : [])).toSorted((a, b) => worthOf(b.piece) - worthOf(a.piece));
  const [own] = inside(player.inventory.slots, (slot) => ({ at: "bag", slot }));
  if (own) return own;
  return countedFor(content, state, player).flatMap(({ id, inventory }) => inside(inventory.slots, (slot) => ({ at: "storage", storage: id, slot })))[0] ?? null;
}

/** Derselbe Eintrag, aber für den nächsten Schritt. Gibt es keinen, bleibt das Rezept, wie es ist. */
export function improved(content: GameContent, state: GameState, player: PlayerState, recipe: RecipeDef, wanted: Step = "upgrade"): Listed {
  const { item } = recipe.result;
  const upgrades = (content.upgrades ?? []).filter((upgrade) => upgrade.item === item);
  const canRefine = jobOf(content, { kind: "refine", item, at: { at: "bag", slot: 0 } });
  if (upgrades.length === 0 && !canRefine) return recipe;
  const found = bestOf(content, state, player, item);
  if (!found) return recipe;
  const { at, piece } = found;
  const upgrade = upgrades.find(({ step }) => step === (piece.upgrades ?? 0) + 1);
  const refine = piece.isFine ? null : canRefine;
  const hasOther = upgrade !== undefined && refine !== null;
  // Was nur für das Rezept gilt, gilt für das fertige Stück nicht mehr.
  const { id, result, group } = recipe;
  const base = { id, result, station: "harbor" as const, ...(group && { group }) };
  if (upgrade && (wanted === "upgrade" || !refine)) {
    const { needs, level, handiwork } = upgrade;
    return { ...base, needs, cost: costFor(content, state, player.id, upgrade), ...(level !== undefined && { level }), ...(handiwork && { handiwork }), improves: { step: "upgrade", upgrade, at, piece, hasOther } };
  }
  if (!refine) return recipe;
  return { ...base, needs: refine.needs, level: refine.level, cost: refine.cost, handiwork: refine.kind, improves: { step: "refine", at, piece, hasOther } };
}

/** Alle Rezepte so, wie sie im Fenster stehen. Ändert sich nichts, kommt dasselbe zurück. */
export function withImprovements(content: GameContent, state: GameState, player: PlayerState, steps: ReadonlyMap<string, Step> = new Map()): GameContent & { readonly recipes: readonly Listed[] } {
  const recipes = content.recipes.map((recipe) => improved(content, state, player, recipe, steps.get(recipe.id)));
  return recipes.every((recipe, index) => recipe === content.recipes[index]) ? content : { ...content, recipes };
}

/** Woran der Zettel am Rand erinnert: an ein Rezept oder an eine Verbesserung. */
export function pinnedAs(content: GameContent, state: GameState, player: PlayerState, pinned: string | null): Listed | null {
  const recipe = content.recipes.find(({ id }) => id === pinned);
  if (recipe) return recipe;
  const upgrade = content.upgrades?.find(({ id }) => id === pinned);
  const maker = upgrade && content.recipes.find(({ result }) => result.item === upgrade.item);
  const next = maker ? improved(content, state, player, maker) : null;
  return next?.improves?.upgrade?.id === pinned ? next : null;
}

/** Wie es danach ist, damit man vorher sieht, was es bringt. `isSure`: Das gelingt einem immer gut. */
export const pieceAfter = ({ step, upgrade, piece }: Improvement, isSure = false): PieceState => (step === "refine" ? { ...piece, isFine: true } : { ...piece, upgrades: upgrade?.step ?? 0, ...(isSure && { isFine: true }) });

/** Womit es geht. Nachgebessert wird immer mit der Hand. */
export function waysFor(content: GameContent, player: PlayerState, { id, handiwork, improves }: Listed): { readonly byHand: boolean; readonly byButton: boolean } {
  if (improves?.step === "refine") return { byHand: true, byButton: false };
  const byHand = handiwork !== undefined && content.tuning.handiwork !== undefined;
  return { byHand, byButton: !mustMakeByHand(content, player, { id: improves?.upgrade?.id ?? id, ...(handiwork && { handiwork }) }) };
}

const workOf = ({ id, result, improves }: Listed): WorkTarget => {
  if (!improves) return { kind: "recipe", recipe: id };
  const { upgrade, at } = improves;
  return upgrade ? { kind: "upgrade", upgrade: upgrade.id, at } : { kind: "refine", item: result.item, at };
};

/** Liegt genau das schon auf dem Amboss? Noch einmal anfangen hieße, die Schläge bis dahin zu verlieren. */
export const isUnderWay = (recipe: Listed, { handiwork }: PlayerState): boolean => Boolean(handiwork) && JSON.stringify(handiwork?.work) === JSON.stringify(workOf(recipe));

/** Der Befehl dazu. */
export function commandFor(recipe: Listed, isByHand: boolean): GameCommand {
  if (isByHand) return { type: "startWork", work: workOf(recipe) };
  const { id, improves } = recipe;
  return improves?.upgrade ? { type: "upgradeItem", upgrade: improves.upgrade.id, at: improves.at } : { type: "craft", recipe: id };
}

/** So ist das Stück, das gerade auf dem Amboss liegt, ob aus der Tasche oder aus einer Truhe. Was neu entsteht, ist vorher noch nichts. */
export function pieceUnder(content: GameContent, state: GameState, player: PlayerState, work: WorkTarget): PieceState {
  const item = itemOfWork(content, work);
  return (work.kind !== "recipe" && item !== null && pieceAt(content, state, player, work.at, item)?.piece) || {};
}

/** Und so ist es nach dem letzten Schlag. Nachsehen geht dann nicht mehr sicher: Die Truhe kann vom Amboss aus zu weit weg sein. */
export function pieceFrom(content: GameContent, work: WorkTarget, before: PieceState, isFineNow: boolean): PieceState {
  const isFine = Boolean(before.isFine) || isFineNow;
  const upgrades = work.kind === "upgrade" ? content.upgrades?.find(({ id }) => id === work.upgrade)?.step : before.upgrades;
  return { ...(upgrades !== undefined && { upgrades }), ...(isFine && { isFine }) };
}

/** Um welches Ding es bei dieser Arbeit geht. */
export const itemOfWork = (content: GameContent, work: WorkTarget): ItemId | null => jobOf(content, work)?.item ?? null;
