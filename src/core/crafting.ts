import type { CraftSkill, GameContent, GameState, HandiworkKind, ItemId, ItemStack, PlayerId, PlayerState } from "../contracts";
import { updateProgress, type Step } from "./step";

/** Lässt ein Tier das zurück? */
export const isLoot = ({ species = [] }: GameContent, item: string): boolean => species.some(({ drops, bonus = [] }) => [...drops, ...bonus].some((stack) => stack.item === item));

/** Was man craftet oder verbessert. Ihre Kennungen sind alle verschieden. */
interface Priced {
  readonly id: string;
  readonly cost: readonly ItemStack[];
}

const craftersOf = ({ progress }: GameState, { id }: Priced): readonly PlayerId[] => progress.crafted?.find(({ recipe }) => recipe === id)?.players ?? [];

/** Was dieser Spieler dafür zahlt. Hat es ein anderer schon gebaut, kostet ihn das erste keine Tierbeute. */
export function costFor(content: GameContent, state: GameState, player: PlayerId, recipe: Priced): readonly ItemStack[] {
  const crafters = craftersOf(state, recipe);
  return crafters.length === 0 || crafters.includes(player) ? recipe.cost : recipe.cost.filter(({ item }) => !isLoot(content, item));
}

/** Merkt sich, wer es gebaut hat. Nur bei Rezepten mit Tierbeute, sonst wächst der Stand für nichts. */
export function noteCrafted(step: Step, player: PlayerId, recipe: Priced): void {
  const crafters = craftersOf(step.state, recipe);
  if (crafters.includes(player) || !recipe.cost.some(({ item }) => isLoot(step.content, item))) return;
  const others = (step.state.progress.crafted ?? []).filter((entry) => entry.recipe !== recipe.id);
  updateProgress(step, { crafted: [...others, { recipe: recipe.id, players: [...crafters, player] }] });
}

const UNSKILLED: CraftSkill = { made: [], fine: [], byButton: false };
export const skillOf = ({ skill = UNSKILLED }: Pick<PlayerState, "skill">): CraftSkill => skill;

/** Das macht man beim ersten Mal selbst. Danach, mit dem Schalter oder ohne Handgriff geht es per Knopf. */
export function mustMakeByHand({ tuning }: GameContent, player: PlayerState, { id, handiwork }: { readonly id: string; readonly handiwork?: HandiworkKind }): boolean {
  const { made, byButton } = skillOf(player);
  return handiwork !== undefined && tuning.handiwork !== undefined && !byButton && !made.includes(id);
}

/** Gelingt dieser Figur das immer gut, auch per Knopf? */
export const isMastered = ({ items }: GameContent, player: PlayerState, item: ItemId): boolean =>
  skillOf(player).fine.includes(item) && items.some(({ id, fine }) => id === item && fine !== undefined);
