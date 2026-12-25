import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, pixelArt, replay, setText } from "./dom";
import { countOf, itemDef, itemName, recipeView } from "./views";

export type BagTab = "carried" | "craft" | "build";
const TABS: readonly BagTab[] = ["carried", "craft", "build"];

export interface Bag {
  readonly node: HTMLElement;
  readonly isOpen: boolean;
  /** Ohne Angabe der Reiter, der zuletzt offen war. */
  open(tab?: BagTab): void;
  close(): void;
  /** Schließt, wenn genau dieser Reiter offen ist, sonst öffnet er ihn. */
  toggle(tab: BagTab): void;
  update(player: PlayerState, inHarbor: boolean): void;
  destroy(): void;
}

type Refresh = (player: PlayerState, inHarbor: boolean) => void;

/**
 * Tasche mit drei Reitern: Dabei, Herstellen, Bauen. Sie deckt nur die rechte Hälfte ab, weil das Spiel weiterläuft:
 * Figur und Luft bleiben sichtbar, der linke Daumen kann weiter steuern.
 * Alle Zeilen entstehen einmal und werden nur aufgefrischt, sonst verschwände eine Zeile unter dem tippenden Finger.
 */
export function createBag(game: GameHandle, onToggle: (open: boolean) => void): Bag {
  const { content } = game;
  let current: BagTab | null = null;
  let lastTab: BagTab = "craft";
  let seen: readonly unknown[] = [];

  const icon = (id: ItemId, scale: number) => pixelArt(drawItem(itemDef(content, id)), scale);
  const about = (id: ItemId) =>
    el(
      "div",
      "about",
      el("strong", "", itemName(content, id)),
      el("p", "", content.texts.items[id]?.description ?? ""),
    );

  const pages: Record<BagTab, { readonly node: HTMLElement; readonly refresh: Refresh }> = {
    carried: carriedPage(),
    craft: craftPage(),
    build: buildPage(),
  };

  const tabs = TABS.map((tab) => {
    const node = button("tab", texts.bag.tabs[tab], texts.bag.tabs[tab], el("kbd", "", texts.bag.keys[tab]));
    node.setAttribute("role", "tab");
    node.addEventListener("click", () => show(tab));
    return { tab, node };
  });
  const closeButton = button("square", texts.bag.close, pixelArt(drawGlyph("close"), 2));
  closeButton.addEventListener("click", () => close());
  const tabList = el("div", "tabs", ...tabs.map(({ node }) => node));
  tabList.setAttribute("role", "tablist");
  const node = el(
    "section",
    "bag framed hidden",
    el("header", "", tabList, closeButton),
    ...TABS.map((tab) => pages[tab].node),
  );
  node.setAttribute("aria-label", texts.hud.bag);

  // Mit der Tastatur bedient Leertaste oder Eingabe den gewählten Knopf und lässt die Figur in Ruhe.
  node.addEventListener("keydown", (event) => {
    if (event.code === "Space" || event.code === "Enter") event.stopPropagation();
  });

  const stopListening = game.events.on("itemCrafted", ({ player, recipe }) => {
    const row = player === game.localPlayer && pages.craft.node.querySelector<HTMLElement>(`[data-recipe="${CSS.escape(recipe)}"]`);
    if (row) replay(row, "made");
  });

  function show(tab: BagTab): void {
    const wasOpen = current !== null;
    current = tab;
    lastTab = tab;
    seen = [];
    node.classList.remove("hidden");
    for (const entry of tabs) entry.node.setAttribute("aria-selected", String(entry.tab === tab));
    for (const other of TABS) pages[other].node.classList.toggle("hidden", other !== tab);
    if (!wasOpen) onToggle(true);
  }

  function close(): void {
    if (current === null) return;
    current = null;
    node.classList.add("hidden");
    // Sonst löst die Leertaste danach den unsichtbaren Knopf aus, statt zu springen.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onToggle(false);
  }

  function carriedPage() {
    const rows = content.items.map(({ id }) => {
      const count = el("span", "count");
      return { id, count, row: el("li", "", icon(id, 3), about(id), count) };
    });
    const empty = el("p", "empty", texts.bag.nothingCarried);
    const refresh: Refresh = ({ inventory }) => {
      for (const { id, count, row } of rows) {
        row.classList.toggle("hidden", countOf(inventory, id) === 0);
        setText(count, String(countOf(inventory, id)));
      }
      empty.classList.toggle("hidden", rows.some(({ id }) => countOf(inventory, id) > 0));
    };
    return { node: el("div", "page", empty, el("ul", "", ...rows.map(({ row }) => row))), refresh };
  }

  function craftPage() {
    const rows = content.recipes.map((recipe) => {
      const { item, count } = recipe.result;
      const name = itemName(content, item);
      const costs = recipe.cost.map((part) => {
        const amount = el("span");
        return { amount, chip: el("span", "chip", icon(part.item, 2), amount) };
      });
      const label = el("span", "", texts.bag.make);
      const make = button("make", `${name}: ${texts.bag.make}`, label);
      make.addEventListener("click", () => game.dispatch({ type: "craft", recipe: recipe.id }));
      const picture = el("div", "picture", icon(item, 3), ...(count > 1 ? [el("span", "count", `×${count}`)] : []));
      const text = about(item);
      text.append(el("div", "chips", ...costs.map(({ chip }) => chip)));
      const row = el("li", "", picture, text, make);
      row.dataset.recipe = recipe.id;
      return { recipe, costs, label, make, row };
    });
    const refresh: Refresh = (player, inHarbor) => {
      for (const { recipe, costs, label, make, row } of rows) {
        const { cost, status } = recipeView(content, recipe, player, inHarbor);
        cost.forEach(({ need, have }, index) => {
          const view = costs[index];
          if (!view) return;
          setText(view.amount, `${have}/${need}`);
          view.chip.classList.toggle("short", have < need);
        });
        make.disabled = status !== "ready";
        row.dataset.status = status;
        setText(label, status === "owned" || status === "harborOnly" ? texts.bag[status] : texts.bag.make);
      }
    };
    return { node: el("div", "page", el("ul", "", ...rows.map(({ row }) => row))), refresh };
  }

  function buildPage() {
    const placeables = content.items.filter(({ kind }) => kind === "placeable");
    const rows = placeables.map(({ id }) => {
      const count = el("span", "count");
      const label = el("span");
      const take = button("make", itemName(content, id), label);
      take.addEventListener("click", () => {
        const isInHand = ownSelection() === id;
        game.dispatch({ type: "selectPlaceable", item: isInHand ? null : id });
        if (!isInHand) close();
      });
      return { id, count, label, row: el("li", "", el("div", "picture", icon(id, 3), count), about(id), take) };
    });
    const empty = el("p", "empty", texts.bag.nothingToBuild);
    const refresh: Refresh = ({ inventory, selectedPlaceable }) => {
      for (const { id, count, label, row } of rows) {
        const isInHand = selectedPlaceable === id;
        row.classList.toggle("hidden", countOf(inventory, id) === 0 && !isInHand);
        row.classList.toggle("in-hand", isInHand);
        setText(count, `×${countOf(inventory, id)}`);
        setText(label, isInHand ? texts.bag.putAway : texts.bag.take);
      }
      empty.classList.toggle("hidden", rows.some(({ row }) => !row.classList.contains("hidden")));
    };
    return { node: el("div", "page", empty, el("ul", "", ...rows.map(({ row }) => row))), refresh };
  }

  const ownSelection = () => game.state.players.find(({ id }) => id === game.localPlayer)?.selectedPlaceable ?? null;

  return {
    node,
    get isOpen() {
      return current !== null;
    },
    open: (tab = lastTab) => show(tab),
    close,
    toggle: (tab) => (current === tab ? close() : show(tab)),
    update(player, inHarbor) {
      if (current === null) return;
      const now = [player.inventory, player.selectedPlaceable, inHarbor];
      if (now.every((value, index) => value === seen[index])) return;
      seen = now;
      pages[current].refresh(player, inHarbor);
    },
    destroy: stopListening,
  };
}
