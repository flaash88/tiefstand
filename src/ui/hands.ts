import type { EquipmentSlot, GameHandle, Hand, ItemId } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { slotOf, wornAt } from "../core/clothes";
import { foodFor, isHolding, isRefusal, toHold, weaponOf, whyNotEat, type Grip } from "./fight";
import { itemAt, wear } from "./places";
import { countOf, itemDef, itemName, ownPlayer } from "./views";

/** In die Hand nehmen, bauen, tragen, essen: für die Schnellleiste und die Tasche dasselbe. */
export interface Hands {
  /** Nimmt genau das, oder tut nichts, wenn man es schon hält. */
  grip(next: Grip): void;
  /**
   * Macht mit einem Ding, wofür es da ist. Hält man es schon, legt man es weg. Liefert, warum es nicht geht, und `null`, wenn es
   * geht oder dazu nichts zu sagen ist.
   */
  use(item: ItemId): string | null;
  /** Dasselbe von der Schnellleiste aus. Dort bleibt eine Waffe in der Hand, auch wenn man ihre Zahl noch einmal drückt. */
  take(item: ItemId): string | null;
  /** Hält oder trägt man es gerade? */
  isUsed(item: ItemId): boolean;
  /** Q: isst, was gerade am besten passt. */
  eat(): string | null;
}

export function createHands(game: GameHandle): Hands {
  const { content } = game;
  const words = texts.hotbar;
  const noneOf = (item: ItemId) => (words.noneOf as Readonly<Partial<Record<ItemId, string>>>)[item] ?? words.none;

  const grip = (next: Grip) => {
    for (const command of toHold(ownPlayer(game), next)) game.dispatch(command);
  };
  const putOn = (item: ItemId, slot: EquipmentSlot) => {
    for (const command of wear(ownPlayer(game), item, slot)) game.dispatch(command);
  };
  const holdWeapon = (item: ItemId, hand: Exclude<Hand, "tool">) => {
    const { fighter, selectedPlaceable } = ownPlayer(game);
    const isWorn = fighter?.equipment[hand] === item;
    if (!isWorn) putOn(item, hand);
    grip({ hand: isWorn && fighter.hand === hand ? "tool" : hand, placeable: selectedPlaceable });
    return null;
  };
  /** Das Hilfsmittel wirkt nur neben einer Waffe. Also nimmt man eine dazu. */
  const holdGadget = (item: ItemId) => {
    const { fighter } = ownPlayer(game);
    if (!fighter) return null;
    if (fighter.equipment.gadget !== item) putOn(item, "gadget");
    if (fighter.hand !== "tool") return null;
    const weapon = (["melee", "ranged"] as const).find((slot) => fighter.equipment[slot] !== null);
    if (!weapon) return words.needsWeapon;
    grip({ hand: weapon, placeable: null });
    return null;
  };
  const isUsed = (item: ItemId) => {
    const player = ownPlayer(game);
    const weapon = weaponOf(content, item);
    if (weapon) return player.fighter?.hand === weapon.slot && player.fighter.equipment[weapon.slot] === item;
    const def = itemDef(content, item);
    const { kind } = def;
    const slot = slotOf(def);
    if (slot) return wornAt(content, player, slot)?.id === item;
    if (kind === "tool") return itemAt(content, player, 0) === item && (player.fighter?.hand ?? "tool") === "tool" && player.selectedPlaceable === null;
    return kind === "gadget" ? player.fighter?.equipment.gadget === item : isHolding(player, item);
  };

  const hands: Hands = {
    grip,
    isUsed,
    take: (item) => (weaponOf(content, item) && isUsed(item) ? null : hands.use(item)),
    use(item) {
      const player = ownPlayer(game);
      const def = itemDef(content, item);
      const isHeld = isUsed(item);
      // Weglegen geht auch, wenn das letzte Stück schon verbaut ist.
      if (countOf(player.inventory, item) === 0 && !((def.kind === "placeable" || def.kind === "fixture") && isHeld)) return `${itemName(content, item)}: ${noneOf(item)}`;
      const slot = slotOf(def);
      if (slot) {
        game.dispatch(isHeld ? { type: "takeOff", slot } : { type: "wear", item });
        return null;
      }
      switch (def.kind) {
        case "tool":
          if (def.miningPower !== undefined) grip({ hand: "tool", placeable: null });
          return null;
        case "placeable":
        case "fixture":
          grip({ hand: "tool", placeable: isHeld ? null : item });
          return null;
        case "weapon":
          return player.fighter ? holdWeapon(item, def.slot) : null;
        case "gadget":
          return holdGadget(item);
        case "food": {
          const refusal = whyNotEat(content, player, item);
          if (refusal) return words.food[refusal];
          game.dispatch({ type: "eat", item });
          return null;
        }
        case "clothing":
        case "material":
        case "bag":
          return null;
      }
    },
    eat() {
      const player = ownPlayer(game);
      if (!player.fighter) return null;
      const food = foodFor(content, player);
      if (isRefusal(food)) return words.food[food];
      game.dispatch({ type: "eat", item: food });
      return null;
    },
  };
  return hands;
}
