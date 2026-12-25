import type { GameHandle, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt, setText } from "./dom";
import type { Tooltip } from "./tooltip";
import { countOf, hotbarView, itemDef, itemName, nextPlaceable, ownPlayer } from "./views";

export interface Hotbar {
  readonly node: HTMLElement;
  update(player: PlayerState): void;
  /** Taste 1 bis 9. Dieselbe noch einmal legt das Bauteil weg. */
  pick(index: number): void;
  turn(direction: 1 | -1): void;
}

/** Schnellleiste für Bauteile. Werkzeug muss man nicht wählen, es wirkt von selbst. */
export function createHotbar(game: GameHandle, tooltip: Tooltip, note: (text: string) => void): Hotbar {
  const { content } = game;

  const pick = (index: number) => {
    const slot = hotbarView(content, ownPlayer(game))[index];
    if (!slot) return;
    if (slot.count === 0 && !slot.inHand) note(`${itemName(content, slot.item)}: ${texts.hotbar.none}`);
    else game.dispatch({ type: "selectPlaceable", item: slot.inHand ? null : slot.item });
  };

  const slots = hotbarView(content, ownPlayer(game)).map(({ item }, index) => {
    const count = el("span", "count");
    const node = button("slot", itemName(content, item), el("kbd", "", String(index + 1)), pixelArt(drawItem(itemDef(content, item)), 3), count);
    onTap(node, () => pick(index));
    tooltip.attach(node, () => [
      el("strong", "", itemName(content, item)),
      el("p", "", content.texts.items[item]?.description ?? ""),
      el("small", "", countOf(ownPlayer(game).inventory, item) > 0 ? texts.hotbar.how : texts.hotbar.none),
    ]);
    return { node, count };
  });

  return {
    node: el("div", "hotbar", ...slots.map(({ node }) => node)),
    update(player) {
      hotbarView(content, player).forEach(({ count, inHand }, index) => {
        const slot = slots[index];
        if (!slot) return;
        setText(slot.count, count > 0 ? String(count) : "");
        slot.node.classList.toggle("none", count === 0);
        slot.node.classList.toggle("in-hand", inHand);
      });
    },
    pick,
    turn(direction) {
      const player = ownPlayer(game);
      const item = nextPlaceable(content, player, direction);
      if (item !== null && item !== player.selectedPlaceable) game.dispatch({ type: "selectPlaceable", item });
    },
  };
}
