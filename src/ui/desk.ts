import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import type { Bag } from "./bag";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, replay, setText } from "./dom";
import type { Tooltip } from "./tooltip";
import { countOf, itemDef, itemName, ownPlayer, recipeView, timesCraftable } from "./views";

/** So viele macht ein Rechtsklick höchstens. */
const MANY = 5;

const onRightClick = (node: HTMLElement, act: () => void) =>
  node.addEventListener("pointerdown", (event) => {
    if (event.button === 2) act();
  });

/**
 * Die Tasche am PC: links, was man dabeihat, rechts alle Rezepte. Beschreibungen erscheinen beim Überfahren.
 * Sie liegt neben der Figur und hält das Spiel nicht an.
 */
export function createDesk(game: GameHandle, tooltip: Tooltip, onToggle: (isOpen: boolean) => void): Bag {
  const { content } = game;
  let isOpen = false;
  let seen: readonly unknown[] = [];

  const icon = (id: ItemId, scale: number) => pixelArt(drawItem(itemDef(content, id)), scale);
  const about = (id: ItemId) => [
    el("strong", "", itemName(content, id)),
    el("p", "", content.texts.items[id]?.description ?? ""),
  ];
  const owned = content.items.map(({ id, kind }) => {
    const count = el("span", "count");
    const node = button("slot", itemName(content, id), icon(id, 3), count);
    const isPlaceable = kind === "placeable";
    if (isPlaceable) {
      const isInHand = () => ownPlayer(game).selectedPlaceable === id;
      onTap(node, () => game.dispatch({ type: "selectPlaceable", item: isInHand() ? null : id }));
      onRightClick(node, () => {
        game.dispatch({ type: "selectPlaceable", item: id });
        close();
      });
    }
    tooltip.attach(node, () => [
      ...about(id),
      ...(kind !== "tool" && kind !== "placeable" ? [] : [el("small", "", texts.desk[kind])]),
    ]);
    return { id, node, count };
  });
  const empty = el("p", "empty", texts.bag.nothingCarried);

  const recipes = content.recipes.map((recipe) => {
    const { item, count } = recipe.result;
    const costs = recipe.cost.map((part) => {
      const amount = el("span");
      return { amount, chip: el("span", "chip", icon(part.item, 2), amount) };
    });
    const state = el("span", "state");
    const node = button(
      "recipe",
      `${itemName(content, item)}: ${texts.bag.make}`,
      el("div", "picture", icon(item, 3), ...(count > 1 ? [el("span", "count", `×${count}`)] : [])),
      el("div", "about", el("strong", "", itemName(content, item)), el("div", "chips", ...costs.map(({ chip }) => chip)), state),
    );
    node.dataset.recipe = recipe.id;
    const craft = () => game.dispatch({ type: "craft", recipe: recipe.id });
    // Auch wenn etwas fehlt: Die Spiellogik lehnt ab, und der Hinweis sagt, warum.
    onTap(node, craft);
    onRightClick(node, () => {
      const isTool = itemDef(content, item).kind === "tool";
      for (let times = isTool ? 1 : Math.max(1, Math.min(MANY, timesCraftable(recipe, ownPlayer(game)))); times > 0; times--) craft();
    });
    tooltip.attach(node, () => [
      ...about(item),
      ...recipe.cost.map(({ item: part, count: need }) => {
        const have = countOf(ownPlayer(game).inventory, part);
        return el("div", have < need ? "need short" : "need", el("span", "", itemName(content, part)), el("b", "", `${have}/${need}`));
      }),
      el("small", "", recipe.station === "harbor" ? texts.desk.harborRecipe : texts.desk.recipe),
    ]);
    return { recipe, costs, state, node };
  });

  const closeButton = button("square", texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(closeButton, () => close());
  const node = el(
    "section",
    "side desk framed hidden",
    el("header", "", el("strong", "title", texts.hud.bag), closeButton),
    el(
      "div",
      "page columns",
      el("div", "", el("h2", "", texts.bag.tabs.carried), empty, el("div", "slots", ...owned.map((entry) => entry.node))),
      el("div", "", el("h2", "", texts.bag.tabs.craft), el("div", "recipes", ...recipes.map((entry) => entry.node))),
    ),
  );
  node.setAttribute("aria-label", texts.hud.bag);
  keepConfirmKeys(node);

  const stopListening = game.events.on("itemCrafted", ({ player, recipe: id }) => {
    const made = player === game.localPlayer && recipes.find(({ recipe }) => recipe.id === id);
    if (made) replay(made.node, "made");
  });

  function open(): void {
    if (isOpen) return;
    isOpen = true;
    seen = [];
    for (const { node: card } of recipes) card.classList.remove("made");
    node.classList.remove("hidden");
    onToggle(true);
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    node.classList.add("hidden");
    tooltip.hide();
    dropFocus();
    onToggle(false);
  }

  return {
    node,
    open,
    close,
    isOpen: () => isOpen,
    toggle: () => (isOpen ? close() : open()),
    /** Tab springt von der Figur in das Fenster. */
    focus: () => recipes[0]?.node.focus(),
    update(player: PlayerState, inHarbor: boolean) {
      if (!isOpen) return;
      const now = [player.inventory, player.selectedPlaceable, inHarbor];
      if (now.every((value, index) => value === seen[index])) return;
      seen = now;
      for (const { id, node: slot, count } of owned) {
        slot.classList.toggle("hidden", countOf(player.inventory, id) === 0);
        slot.classList.toggle("in-hand", player.selectedPlaceable === id);
        setText(count, String(countOf(player.inventory, id)));
      }
      empty.classList.toggle("hidden", owned.some(({ id }) => countOf(player.inventory, id) > 0));
      for (const { recipe, costs, state, node: card } of recipes) {
        const { cost, status } = recipeView(content, recipe, player, inHarbor);
        cost.forEach(({ need, have }, index) => {
          const view = costs[index];
          if (!view) return;
          setText(view.amount, `${have}/${need}`);
          view.chip.classList.toggle("short", have < need);
        });
        card.classList.toggle("ready", status === "ready");
        setText(state, status === "owned" || status === "harborOnly" ? texts.bag[status] : "");
      }
      tooltip.refresh();
    },
    destroy: stopListening,
  };
}
