import type { CommandFailure, GameHandle, PlayerState, RecipeId } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { drawGlyph } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import type { Bag } from "./bag";
import { createBagPage } from "./bagPage";
import { createCraftPage } from "./craftPage";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, sizedArt } from "./dom";
import { createDot } from "./dot";
import type { Hands } from "./hands";
import type { Hotbar } from "./hotbar";
import type { Memory } from "./memory";
import type { News } from "./news";
import type { Page, PageTools } from "./page";
import { figureOnScreen } from "./place";
import { drawSign } from "./signs";
import type { Tooltip } from "./tooltip";

/** Halbe Breite der Figur mit etwas Luft, in Feldern. */
const HALF_FIGURE = 0.45;
const DULL = [203, 178, 135] as const;

/** Diese Tasten wählen etwas aus. */
const CHOOSES = /^(?:Arrow|Home|End|Page)/;

type Tab = "carried" | "craft";

export interface Desk extends Bag {
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  /** Eine Ablehnung beim Craften, siehe `CraftPage`. */
  refuse(id: RecipeId, reason: CommandFailure): void;
}

/** Was das Fenster außer dem Spiel braucht. */
export interface DeskOptions {
  readonly tooltip: Tooltip;
  readonly hands: Hands;
  readonly hotbar: Hotbar;
  readonly memory: Memory;
  news(): News;
  onToggle(isOpen: boolean): void;
  /** Lässt alle gehaltenen Tasten los, bevor jemand tippt. */
  release(): void;
  readonly locate?: LocateWorld | undefined;
}

/** Tasche und Craften am PC, zwei Reiter in einem Fenster. Es liegt neben der Figur und hält das Spiel nicht an. */
export function createDesk(game: GameHandle, { tooltip, hands, hotbar, memory, news, onToggle, release, locate }: DeskOptions): Desk {
  let isOpen = false;
  /** C öffnet wieder, was zuletzt vorn war. */
  let tab: Tab = "craft";
  /** Zuletzt haben Pfeile oder Suche gewählt. Eine Maus, die nur daliegt, zählt dann nicht. */
  let byKeys = false;
  /** R hat das Suchfeld geöffnet und ist noch gedrückt. */
  let isStillR = false;
  let latest: { readonly player: PlayerState; readonly inHarbor: boolean } | null = null;

  /* ---- Suchen ---- */

  const search = el("input", "search");
  search.type = "text";
  // Vorlesehilfen erfahren so beim Tippen, welcher Treffer gewählt ist.
  search.setAttribute("role", "combobox");
  search.setAttribute("aria-expanded", "true");
  search.autocomplete = "off";
  search.spellcheck = false;
  search.maxLength = 40;
  const finder = el("label", "finder", sizedArt(drawSign("search", DULL), "sign"), search, el("kbd", "", texts.desk.keys.search));
  search.addEventListener("focus", release);
  search.addEventListener("input", () => {
    byKeys = search.value.trim() !== "";
    pages[tab].searched();
  });
  search.addEventListener("keydown", (event) => {
    // Was hier getippt wird, ist Text. Nichts davon darf die Figur, die Tasche oder das Vollbild erreichen.
    event.stopPropagation();
    if (event.isComposing) return;
    // Wer R etwas länger hält, will suchen und nicht „rrrr“ schreiben.
    if (isStillR && event.repeat && event.code === "KeyR") return event.preventDefault();
    if (event.key === "Escape") {
      clearSearch();
      leaveSearch();
    } else if (event.key === "Enter" || event.key === "ArrowDown") leaveSearch();
    else if (event.key === "Tab") switchTo(otherTab());
    else return;
    event.preventDefault();
  });
  const releasedR = ({ code }: KeyboardEvent) => {
    if (code === "KeyR") isStillR = false;
  };
  window.addEventListener("keyup", releasedR, { capture: true });
  const leaveSearch = () => {
    if (document.activeElement === search) pages[tab].list.focus({ preventScroll: true });
  };
  const clearSearch = () => {
    if (!search.value) return;
    search.value = "";
    pages[tab].searched();
  };
  // Wer neben das Feld klickt, will nicht mehr tippen. Knöpfe nehmen sich den Fokus nicht selbst.
  const clickedAway = ({ target }: PointerEvent) => {
    if (isOpen && target instanceof Node && !finder.contains(target)) leaveSearch();
  };
  window.addEventListener("pointerdown", clickedAway, { capture: true });
  const movedMouse = ({ movementX, movementY }: PointerEvent) => {
    if (movementX !== 0 || movementY !== 0) byKeys = false;
  };
  window.addEventListener("pointermove", movedMouse, { capture: true, passive: true });

  /* ---- Reiter ---- */

  const toolsFor = (own: Tab): PageTools => ({ tooltip, hands, hotbar, memory, news, search, close, isShown: () => isOpen && tab === own });
  const craftPage = createCraftPage(game, toolsFor("craft"));
  const bagPage = createBagPage(game, toolsFor("carried"), (recipe) => {
    search.value = "";
    switchTo("craft");
    craftPage.reveal(recipe);
  });
  const pages: Readonly<Record<Tab, Page>> = { carried: bagPage, craft: craftPage };
  const otherTab = (): Tab => (tab === "craft" ? "carried" : "craft");

  const names: Readonly<Record<Tab, string>> = { carried: texts.carried.title, craft: texts.bag.tabs.craft };
  const tabs = (["carried", "craft"] as const).map((id) => {
    const dot = createDot();
    const node = button("desk-tab", names[id], el("kbd", "", texts.desk.keys.tab), names[id], dot.node);
    node.setAttribute("role", "tab");
    node.tabIndex = -1;
    onTap(node, () => switchTo(id));
    return { id, node, dot };
  });
  const tabRow = el("div", "desk-tabs", ...tabs.map((entry) => entry.node));
  tabRow.setAttribute("role", "tablist");

  /** Bringt einen Reiter nach vorn. Das Suchwort bleibt stehen. */
  function bringUp(next: Tab): void {
    tab = next;
    tooltip.hide();
    for (const { id, node: head } of tabs) head.setAttribute("aria-selected", String(id === next));
    stage.replaceChildren(pages[next].node);
    const isBag = next === "carried";
    search.placeholder = isBag ? texts.carried.searchFor : texts.desk.searchFor;
    search.setAttribute("aria-label", isBag ? texts.carried.search : texts.desk.search);
    search.setAttribute("aria-controls", pages[next].list.id);
    pages[next].open();
    if (latest) pages[next].update(latest.player, latest.inHarbor);
  }
  function switchTo(next: Tab): void {
    if (next === tab) return;
    hotbar.cancelDrag();
    bringUp(next);
    byKeys = search.value.trim() !== "";
    if (byKeys) pages[next].searched();
    if (document.activeElement !== search) pages[next].list.focus({ preventScroll: true });
  }

  /** Reihum durch die Knöpfe des Reiters, die keine eigene Taste haben. Tab wechselt ja schon den Reiter, und Umschalt weicht aus. */
  function nextButton(): void {
    const buttons = [...stage.querySelectorAll<HTMLButtonElement>("button:not([role=option], .cell, .make, .star, .pin)")].filter((node) => node.checkVisibility());
    const at = buttons.findIndex((node) => node === document.activeElement);
    buttons[(at + 1) % buttons.length]?.focus();
  }

  const stage = el("div", "stage");
  const closeButton = button("square leave", texts.bag.close, el("kbd", "", texts.bag.keys.craft), texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(closeButton, () => close());
  const node = el("section", "side desk framed ruled hidden", el("header", "", tabRow, finder, closeButton), el("div", "scale-line"), stage);
  node.setAttribute("aria-label", texts.hud.bag);
  keepConfirmKeys(node);
  // Auch Material nimmt sich beim Klick keinen Fokus, sonst springt die Leertaste danach nicht mehr.
  node.addEventListener("mousedown", (event) => {
    if (event.target instanceof Node && !finder.contains(event.target)) event.preventDefault();
  });

  /** Am Rand der Karte steht die Figur nicht in der Mitte. Läge das Fenster auf ihr, wechselt es die Seite und bleibt dort. */
  function giveWay(player: PlayerState): void {
    const { x, tile } = figureOnScreen(locate, player, game.content.tuning.player.height);
    const { left, right } = node.getBoundingClientRect();
    if (x + HALF_FIGURE * tile <= left || x - HALF_FIGURE * tile >= right) return;
    const isLeft = x > window.innerWidth / 2;
    node.classList.toggle("on-left", isLeft);
    node.parentElement?.classList.toggle("desk-left", isLeft);
  }

  function open(next: Tab = tab): void {
    if (isOpen) return;
    isOpen = true;
    latest = null;
    search.value = "";
    byKeys = false;
    node.classList.remove("hidden", "on-left");
    node.parentElement?.classList.add("desk-open");
    bringUp(next);
    onToggle(true);
    // Erst jetzt: Ein anderes Fenster, das dabei zugeht, gibt den Fokus ab.
    pages[tab].list.focus({ preventScroll: true });
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    hotbar.cancelDrag();
    node.classList.add("hidden");
    node.parentElement?.classList.remove("desk-left", "desk-open");
    tooltip.hide();
    dropFocus();
    onToggle(false);
  }

  return {
    node,
    open: () => open(),
    close,
    isOpen: () => isOpen,
    /** C schließt immer. I und B meinen die Tasche und wechseln dorthin, wenn gerade das Craften vorn ist. */
    toggle(wanted) {
      if (!isOpen) open(wanted === "craft" ? tab : "carried");
      else if (wanted === "craft" || tab === "carried") close();
      else switchTo("carried");
    },
    refuse: craftPage.refuse,
    focus: () => search.focus(),
    handleKey(event) {
      if (!isOpen) return false;
      const { code, repeat } = event;
      if (code === "Escape" && hotbar.cancelDrag()) return true;
      if (code === "Tab") {
        if (!repeat) switchTo(otherTab());
        return true;
      }
      if (code === "KeyN") {
        nextButton();
        return true;
      }
      if (code === "KeyR") {
        isStillR = true;
        search.focus();
        search.select();
        return true;
      }
      // Steht die Maus auf der Schnellleiste, geht es um den Platz dort.
      const held = byKeys ? null : hotbar.pointed();
      const item = pages[tab].pointed(byKeys);
      const place = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
      // Passt es dort nicht hin oder liegt schon da, nimmt die Zahl den Platz in die Hand, wie sonst auch.
      if (place) {
        if (repeat) return true;
        return held !== null ? hotbar.shift(held, Number(place) - 1) : item !== null && hotbar.put(item, Number(place) - 1);
      }
      if (code === "Delete" || code === "Backspace") {
        if (repeat) return true;
        if (held !== null) hotbar.clearPlace(held);
        else if (item !== null) hotbar.clear(item);
        return true;
      }
      if (pages[tab].handleKey(event)) {
        if (!CHOOSES.test(code)) return true;
        byKeys = true;
        // Danach meint Enter wieder das Gewählte und nicht den Knopf von vorhin.
        if (document.activeElement !== pages[tab].list) pages[tab].list.focus({ preventScroll: true });
        return true;
      }
      if (code === "Escape" && search.value) {
        clearSearch();
        return true;
      }
      return false;
    },
    update(player, inHarbor) {
      if (!isOpen) return;
      latest = { player, inHarbor };
      giveWay(player);
      pages[tab].update(player, inHarbor);
      const { items, recipes } = news();
      for (const { id, dot } of tabs) dot.show((id === "carried" ? items : recipes).size > 0);
    },
    destroy() {
      window.removeEventListener("pointerdown", clickedAway, { capture: true });
      window.removeEventListener("pointermove", movedMouse, { capture: true });
      window.removeEventListener("keyup", releasedR, { capture: true });
      for (const page of Object.values(pages)) page.destroy();
    },
  };
}
