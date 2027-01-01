import type {
  CombatTuning,
  DifficultyTuning,
  EquipmentSlot,
  FighterState,
  FoodBoost,
  GadgetDef,
  GameContent,
  PlayerId,
  PlayerState,
  Vec2,
  WeaponDef,
} from "../contracts";
import { hasItems } from "./inventory";
import { findPlayer, updatePlayer, type Step } from "./step";
import { weaponOf } from "./pieces";

/** Aus dieser Höhe schlägt, wirft und schießt die Figur, als Anteil ihrer Größe über den Füßen. */
const HAND_LINE = 0.55;

export function createFighter({ health }: CombatTuning): FighterState {
  return {
    health,
    maxHealth: health,
    equipment: { melee: null, ranged: null, gadget: null },
    hand: "tool",
    charges: {},
    action: null,
    graceSeconds: 0,
    dodgeCooldownSeconds: 0,
    eatCooldownSeconds: 0,
    healing: null,
    boost: null,
    difficulty: "normal",
  };
}

/** Kann die Figur kämpfen, aber hat noch nichts dafür, etwa in einem alten Stand, bekommt sie es hier. */
export function fighterOf(step: Step, id: PlayerId): FighterState | null {
  const { combat } = step.content.tuning;
  const player = findPlayer(step.state, id);
  if (!combat || !player) return null;
  if (player.fighter) return player.fighter;
  const fighter = createFighter(combat);
  updatePlayer(step, id, { fighter });
  return fighter;
}

export function updateFighter(step: Step, id: PlayerId, change: Partial<FighterState>): void {
  const fighter = fighterOf(step, id);
  if (fighter) updatePlayer(step, id, { fighter: { ...fighter, ...change } });
}

/** Ausgeschlafen: volles Leben, und alles Angefangene ist vergessen. */
export const rested = (fighter: FighterState): FighterState => ({
  ...fighter,
  health: fighter.maxHealth,
  action: null,
  queued: null,
  shove: null,
  healing: null,
  graceSeconds: 0,
  dodgeCooldownSeconds: 0,
});

/** Passt einen geladenen Stand an die heutigen Inhalte an. Was es nicht mehr gibt, liegt nicht mehr in der Hand. */
export function fitFighter({ items }: GameContent, fighter: FighterState): FighterState {
  const kindOf = (id: string) => items.find((item) => item.id === id);
  const fits = (slot: EquipmentSlot) => {
    const item = kindOf(fighter.equipment[slot] ?? "");
    return (item?.kind === "weapon" && item.slot === slot) || (item?.kind === "gadget" && slot === "gadget") ? item.id : null;
  };
  const equipment = { melee: fits("melee"), ranged: fits("ranged"), gadget: fits("gadget") };
  const { action, hand, boost } = fighter;
  const used = action && (action.kind === "attack" ? action.weapon : action.kind === "eat" ? action.food : action.kind === "dodge" ? null : action.gadget);
  return {
    ...fighter,
    health: Math.min(fighter.health, fighter.maxHealth),
    equipment,
    hand: hand !== "tool" && equipment[hand] === null ? "tool" : hand,
    charges: Object.fromEntries(
      Object.entries(fighter.charges).flatMap(([id, count]) => {
        const item = kindOf(id);
        return item?.kind === "gadget" && item.use.kind === "pour" ? [[id, Math.min(count, item.use.charges)]] : [];
      }),
    ),
    boost: boost && kindOf(boost.food) ? boost : null,
    action: used && !kindOf(used) ? null : action,
  };
}

const difficultyOf = ({ tuning }: GameContent, { fighter }: PlayerState): DifficultyTuning | undefined =>
  fighter && tuning.combat?.difficulties[fighter.difficulty];

export const lossesOf = (content: GameContent, player: PlayerState): DifficultyTuning["loses"] => difficultyOf(content, player)?.loses ?? "gathered";
export const airFactorOf = (content: GameContent, player: PlayerState): number => difficultyOf(content, player)?.airFactor ?? 1;
export const hurtFactorOf = (content: GameContent, player: PlayerState): number => difficultyOf(content, player)?.damageFactor ?? 1;

/** Was das letzte Gericht gerade bewirkt. */
export function boostOf({ items }: GameContent, { fighter }: PlayerState): FoodBoost | undefined {
  const food = fighter?.boost && items.find(({ id }) => id === fighter.boost?.food);
  return food?.kind === "food" ? food.boost : undefined;
}

/** Ausgerüstetes zählt nur, solange man es auch hat. */
function carried(content: GameContent, { fighter, inventory }: PlayerState, slot: EquipmentSlot) {
  const id = fighter?.equipment[slot];
  if (!id || !hasItems(inventory, { item: id, count: 1 })) return undefined;
  return content.items.find((item) => item.id === id);
}

export function weaponInHand(content: GameContent, player: PlayerState): WeaponDef | null {
  const hand = player.fighter?.hand ?? "tool";
  const item = hand === "tool" ? undefined : carried(content, player, hand);
  return item?.kind === "weapon" ? weaponOf(content, player.inventory, item.id) : null;
}

export function gadgetOf(content: GameContent, player: PlayerState): GadgetDef | null {
  const item = carried(content, player, "gadget");
  return item?.kind === "gadget" ? item : null;
}

/** Mit einer Waffe in der Hand wird nichts abgebaut und nichts gebaut. */
export const worksWithTool = ({ fighter }: PlayerState): boolean => !fighter || fighter.hand === "tool";

export const handOf = ({ position: { x, y } }: PlayerState, { tuning }: GameContent): Vec2 => ({ x, y: y - tuning.player.height * HAND_LINE });

/** Hier ist die Figur gerade nicht zu treffen. */
export const isSafe = ({ presence, blackout, fighter }: PlayerState): boolean =>
  presence !== "here" || Boolean(blackout) || !fighter || fighter.graceSeconds > 0 || fighter.action?.kind === "dodge";
