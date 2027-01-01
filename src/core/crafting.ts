import type { GameContent, GameState, ItemStack, PlayerId, RecipeDef } from "../contracts";
import { updateProgress, type Step } from "./step";

/** Lässt ein Tier das zurück? */
export const isLoot = ({ species = [] }: GameContent, item: string): boolean => species.some(({ drops, bonus = [] }) => [...drops, ...bonus].some((stack) => stack.item === item));

const craftersOf = ({ progress }: GameState, { id }: RecipeDef): readonly PlayerId[] => progress.crafted?.find(({ recipe }) => recipe === id)?.players ?? [];

/** Was dieser Spieler dafür zahlt. Hat es ein anderer schon gebaut, kostet ihn das erste keine Tierbeute. */
export function costFor(content: GameContent, state: GameState, player: PlayerId, recipe: RecipeDef): readonly ItemStack[] {
  const crafters = craftersOf(state, recipe);
  return crafters.length === 0 || crafters.includes(player) ? recipe.cost : recipe.cost.filter(({ item }) => !isLoot(content, item));
}

/** Merkt sich, wer es gebaut hat. Nur bei Rezepten mit Tierbeute, sonst wächst der Stand für nichts. */
export function noteCrafted(step: Step, player: PlayerId, recipe: RecipeDef): void {
  const crafters = craftersOf(step.state, recipe);
  if (crafters.includes(player) || !recipe.cost.some(({ item }) => isLoot(step.content, item))) return;
  const others = (step.state.progress.crafted ?? []).filter((entry) => entry.recipe !== recipe.id);
  updateProgress(step, { crafted: [...others, { recipe: recipe.id, players: [...crafters, player] }] });
}
