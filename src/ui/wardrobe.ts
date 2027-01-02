/** Die sechs Plätze um die Figur: was wohin passt und wie man zwischen ihnen und der Tasche wandert. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, ItemId, PlayerState, RecipeDef, WornSlot } from "../contracts";
import type { Benches } from "./benches";
import type { Worn } from "../art/self";
import { slotOf, wornAt } from "../core/clothes";
import { bestPiece } from "../core/inventory";
import { fittingOf } from "../core/striking";
import { countOf, itemDef, recipeView, type CostView, type RecipeView } from "./views";

/** Flossen haben keinen eigenen Platz. Sie liegen neben den Stiefeln bereit und wechseln im Wasser von selbst. */
export type WearSlot = Exclude<WornSlot, "fins">;
export const LEFT = ["head", "chest", "legs"] as const satisfies readonly WearSlot[];
export const RIGHT = ["feet", "air", "light"] as const satisfies readonly WearSlot[];
/** In Lesereihenfolge: links, rechts, dann die nächste Reihe. */
export const WEAR_SLOTS: readonly WearSlot[] = LEFT.flatMap((slot, row) => [slot, RIGHT[row] ?? slot]);

/** Der Platz um die Figur, zu dem ein Platz im Kern gehört. */
const shownAt = (slot: WornSlot | null) => (slot === "fins" ? "feet" : slot);

/** Etwas, das auf einen Platz passt. */
export type Fitting =
  | { readonly kind: "worn" | "carried"; readonly item: ItemId }
  | { readonly kind: "recipe"; readonly item: ItemId; readonly recipe: RecipeDef; readonly status: RecipeView["status"]; readonly missing: readonly CostView[] };

const ORDER: readonly Fitting["kind"][] = ["worn", "carried", "recipe"];
const isAt = (content: GameContent, item: ItemId, slot: WearSlot) => shownAt(slotOf(itemDef(content, item))) === slot;

/** Was auf einen Platz passt: zuerst, was man trägt, dann, was in der Tasche liegt, dann, was man craften könnte. */
export function fittingsFor(content: GameContent, slot: WearSlot, player: PlayerState, crafter: PlayerState, benches: Benches): readonly Fitting[] {
  const owned = content.items.filter(({ id }) => countOf(player.inventory, id) > 0 && isAt(content, id, slot));
  const recipes = content.recipes.filter(({ result }) => countOf(player.inventory, result.item) === 0 && isAt(content, result.item, slot));
  return [
    ...owned.map((def): Fitting => {
      const at = slotOf(def);
      return { kind: at && wornAt(content, player, at)?.id === def.id ? "worn" : "carried", item: def.id };
    }),
    ...recipes.map((recipe): Fitting => {
      const { cost, status } = recipeView(content, recipe, crafter, benches);
      return { kind: "recipe", item: recipe.result.item, recipe, status, missing: cost.filter(({ need, have }) => have < need) };
    }),
  ].toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** Liegt für diesen Platz noch etwas im Dunkeln? */
export const hasVeiled = (content: GameContent, slot: WearSlot, veiled: readonly RecipeDef[]) => veiled.some(({ result }) => isAt(content, result.item, slot));

/** Was sie in der Hand, auf dem Rücken und am Gürtel trägt, und was daran schon gemacht ist. */
export function gearOf(player: PlayerState, hasAir: boolean): Worn {
  const { equipment, hand = "tool" } = player.fighter ?? {};
  const held = hand === "tool" ? null : (equipment?.[hand] ?? null);
  const back = [equipment?.melee, equipment?.ranged].filter((item): item is ItemId => !!item && item !== held);
  const pieces = Object.fromEntries([equipment?.melee, equipment?.ranged].flatMap((item) => (item ? [[item, bestPiece(player.inventory, item)]] : [])));
  return { hand: held, back, belt: equipment?.gadget ?? null, pouch: hasAir, pieces };
}

/** Was an einer der Waffen sitzt, die sie in der Hand oder auf dem Rücken trägt. */
export const fittedOn = (content: GameContent, player: PlayerState, { hand, back = [] }: Worn): ItemId | undefined =>
  [hand, ...back].flatMap((weapon) => (weapon ? (fittingOf(content, player, weapon)?.id ?? []) : []))[0];
