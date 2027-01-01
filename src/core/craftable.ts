/** Ob sich etwas gerade craften lässt. Die Oberfläche fragt dasselbe wie der Kern, so sieht man es vorher. */
import type { CommandFailure, GameContent, GameState, ItemDef, PlayerState, RecipeDef } from "../contracts";
import { bagSize, putInBag } from "./bag";
import { costFor } from "./crafting";
import { hasItems } from "./inventory";
import { isInHarbor } from "./objects";
import { isKnownRecipe } from "./spoils";
import { findPlayer, type Step } from "./step";
import { pay, stockOf } from "./storage";

/** Ein zweites davon bringt nichts, auch wenn das erste in einer Truhe liegt, die hier mitzählt, und könnte Material kosten, das man noch braucht. */
const ONE_IS_ENOUGH: readonly ItemDef["kind"][] = ["weapon", "gadget", "tool", "clothing"];

/** Warum es nicht geht, der wichtigste Grund zuerst. `null`: Es geht. `noSpace` rechnet mit, was beim Bezahlen frei wird. */
export function craftProblem(content: GameContent, state: GameState, player: PlayerState, recipe: RecipeDef): CommandFailure | null {
  const { result, needs, station } = recipe;
  if (!isKnownRecipe(content, state, recipe)) return "notReady";
  if (station === "harbor" && !isInHarbor(content, state, player)) return "wrongPlace";
  if (needs !== undefined && !(state.progress.stations ?? []).includes(needs)) return "wrongPlace";
  const made = content.items.find((item) => item.id === result.item);
  if (made && ONE_IS_ENOUGH.includes(made.kind) && hasItems(stockOf(content, state, player), { item: made.id, count: 1 })) return "alreadyDone";
  if (made?.kind === "bag" && made.slots <= bagSize(content, player)) return "alreadyDone";
  const poorer = paidBy(content, state, player, recipe);
  if (!poorer) return "missingItems";
  return made?.kind === "bag" || putInBag(content, poorer, result).left === 0 ? null : "noSpace";
}

/** Die Figur nach dem Bezahlen. Der Zustand selbst bleibt, wie er ist. */
function paidBy(content: GameContent, state: GameState, { id }: PlayerState, recipe: RecipeDef): PlayerState | null {
  const trial: Step = { content, state, events: [], worldOf: () => { throw new Error("Bezahlen braucht keine Welt"); } };
  return pay(trial, id, costFor(content, state, id, recipe)) ? (findPlayer(trial.state, id) ?? null) : null;
}
