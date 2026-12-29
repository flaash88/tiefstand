import type { CommandFailure, GameHandle, ItemId, PixelImage, PlayerState, RecipeDef, RecipeId } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import type { Bag } from "./bag";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, replay, setText } from "./dom";
import { createFavourites } from "./favourites";
import { NOTE_MS } from "./note";
import { figureOnScreen } from "./place";
import { filtersOf, moved, sectionsOf, type Filter, type Move, type Section, type SectionId } from "./recipes";
import { drawSign } from "./signs";
import { isHolding, toHold } from "./fight";
import type { Tooltip } from "./tooltip";
import { countOf, isSingle, itemDef, itemName, ownPlayer, recipeView, timesCraftable } from "./views";

/** So viele macht ein Rechtsklick höchstens. */
const MANY = 5;
/** Der zweite Klick auf dasselbe Rezept craftet, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
/** Ab so vielen Stück zeigen Kästchen nichts mehr, was die Zahl nicht besser sagt. */
const MOST_PIPS = 10;
/** Halbe Breite der Figur mit etwas Luft, in Feldern. */
const HALF_FIGURE = 0.45;

const IVORY = [243, 234, 212] as const;
const DULL = [203, 178, 135] as const;
const AMBER = [255, 179, 71] as const;

const MOVES: Readonly<Record<string, Move>> = {
  ArrowDown: "next",
  ArrowUp: "previous",
  ArrowRight: "nextSection",
  ArrowLeft: "previousSection",
  Home: "first",
  End: "last",
};

export interface Desk extends Bag {
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  /** Sagt unter dem Knopf, warum es gerade nicht geht. Wer schon weitergeblättert hat, hört nichts mehr davon. */
  refuse(id: RecipeId, reason: CommandFailure): void;
}

const onRightClick = (node: HTMLElement, act: () => void) =>
  node.addEventListener("pointerdown", (event) => {
    if (event.button === 2) act();
  });

/** Wie `pixelArt`, aber wie groß ein Punkt ist, entscheidet das Stylesheet mit `--dot`. */
const art = (image: PixelImage, className: string) => {
  const canvas = pixelArt(image, 1, className);
  canvas.style.width = `calc(${image.width} * var(--dot))`;
  canvas.style.height = `calc(${image.height} * var(--dot))`;
  return canvas;
};

/**
 * Tasche und Craften am PC: links die Rezepte, rechts das gewählte groß, unten, was man dabeihat. Das Fenster liegt neben
 * der Figur und hält das Spiel nicht an. `release`: Lässt alle gehaltenen Tasten los, bevor jemand tippt.
 */
export function createDesk(game: GameHandle, tooltip: Tooltip, onToggle: (isOpen: boolean) => void, release: () => void, locate?: LocateWorld): Desk {
  const { content } = game;
  const favourites = createFavourites();
  let isOpen = false;
  let sections: readonly Section[] = [];
  let selected: RecipeId | null = null;
  let before: RecipeId | null = null;
  let only: Filter | null = null;
  let seen: readonly unknown[] = [];
  let arranged = "";
  let inHarbor = false;
  let lastTap: { readonly recipe: RecipeId; readonly at: number } | null = null;

  const icon = (id: ItemId, className: string) => art(drawItem(itemDef(content, id)), className);

  /* ---- Rezepte ---- */

  const rows = new Map(
    content.recipes.map((recipe) => {
      const { item, count } = recipe.result;
      const name = itemName(content, item);
      const star = art(drawSign("favourites", DULL), "sign favourite");
      const node = button("recipe", count > 1 ? `${name} ×${count}` : name, icon(item, "picture"), el("strong", "", name), star, count > 1 ? el("span", "times", `×${count}`) : "");
      node.dataset.recipe = recipe.id;
      node.id = `rezept-${recipe.id}`;
      // Durch die Liste geht es mit den Pfeiltasten. Tab springt an ihr vorbei.
      node.tabIndex = -1;
      node.setAttribute("role", "option");
      onTap(node, () => {
        const now = performance.now();
        const isSecond = lastTap?.recipe === recipe.id && now - lastTap.at < DOUBLE_MS;
        lastTap = isSecond ? null : { recipe: recipe.id, at: now };
        select(recipe.id, false);
        if (isSecond) craft(recipe);
      });
      onRightClick(node, () => {
        select(recipe.id, false);
        craftMany(recipe);
      });
      return [recipe.id, { recipe, node, star }] as const;
    }),
  );
  const heads = new Map<SectionId, HTMLElement>();
  const headOf = (id: SectionId) => {
    const known = heads.get(id);
    if (known) return known;
    const head = el("h2", "", art(drawSign(id, DULL), "sign"), texts.desk.sections[id]);
    heads.set(id, head);
    return head;
  };
  const list = el("div", "list");
  list.id = "rezepte";
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  const strip = el("div", "filters hidden");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", texts.desk.groups);
  const shelf = el("div", "shelf", strip, list);
  /** Zeigt die Maus auf Zeichen oder Liste, bleiben sie, wie sie sind. Sonst träfe der nächste Klick etwas anderes. */
  const isHeld = () => shelf.matches(":hover");
  shelf.addEventListener("pointerleave", () => {
    if (isOpen && arrange()) settle();
  });
  list.setAttribute("aria-label", texts.bag.tabs.craft);
  const nothing = el("p", "nothing", texts.desk.nothing);

  const filters = new Map<Filter, HTMLButtonElement>();
  const filterOf = (id: Filter) => {
    const known = filters.get(id);
    if (known) return known;
    const node = button("filter", texts.desk.sections[id], art(drawSign(id, DULL), "sign off"), art(drawSign(id, IVORY), "sign on"));
    onTap(node, () => show(only === id ? null : id));
    tooltip.attach(node, () => [el("strong", "", texts.desk.sections[id])]);
    filters.set(id, node);
    return node;
  };
  /** Zeigt nur eine Gruppe oder mit `null` wieder alles. Gesucht wird immer überall, darum gibt es nie beides zugleich. */
  function show(filter: Filter | null): void {
    only = filter;
    search.value = "";
    if (selected !== null) before = selected;
    arrange();
    list.scrollTop = 0;
    settle();
  }

  const search = el("input", "search");
  search.type = "text";
  // Vorlesehilfen erfahren so beim Tippen, welcher Treffer gewählt ist.
  search.setAttribute("role", "combobox");
  search.setAttribute("aria-controls", list.id);
  search.setAttribute("aria-expanded", "true");
  search.placeholder = texts.desk.searchFor;
  search.setAttribute("aria-label", texts.desk.search);
  search.autocomplete = "off";
  search.spellcheck = false;
  search.maxLength = 40;
  const finder = el("label", "finder", art(drawSign("search", DULL), "sign"), search, el("kbd", "", texts.desk.keys.search));
  search.addEventListener("focus", release);
  search.addEventListener("input", () => {
    if (selected !== null) before = selected;
    only = null;
    arrange();
    // Beim Tippen ist immer der erste Treffer gewählt.
    if (search.value.trim()) select(moved(sections, selected, "first"));
    else settle();
  });
  search.addEventListener("keydown", (event) => {
    // Was hier getippt wird, ist Text. Nichts davon darf die Figur, die Tasche oder das Vollbild erreichen.
    event.stopPropagation();
    if (event.isComposing) return;
    if (event.key === "Escape") {
      clearSearch();
      leaveSearch();
    } else if (event.key === "Enter" || event.key === "ArrowDown") {
      leaveSearch();
    } else return;
    event.preventDefault();
  });
  const leaveSearch = () => {
    if (document.activeElement === search) list.focus({ preventScroll: true });
  };
  /** Gewählt ist immer etwas, das in der Liste steht: möglichst das von vorhin, sonst das Erste. */
  const settle = () => {
    const isListed = (id: RecipeId | null) => sections.some(({ recipes }) => recipes.some((recipe) => recipe.id === id));
    if (isListed(selected)) reveal();
    else select(isListed(before) ? before : moved(sections, null, "first"));
  };
  // Wer neben das Feld klickt, will nicht mehr tippen. Knöpfe nehmen sich den Fokus nicht selbst.
  const clickedAway = ({ target }: PointerEvent) => {
    if (isOpen && target instanceof Node && !finder.contains(target)) leaveSearch();
  };
  window.addEventListener("pointerdown", clickedAway, { capture: true });
  const clearSearch = () => {
    if (!search.value) return;
    search.value = "";
    arrange();
    settle();
  };

  const craft = (recipe: RecipeDef) => game.dispatch({ type: "craft", recipe: recipe.id });
  const craftMany = (recipe: RecipeDef) => {
    // Auch wenn etwas fehlt: Die Spiellogik lehnt ab, und der Hinweis sagt, warum.
    for (let times = isSingle(content, recipe.result.item) ? 1 : Math.max(1, Math.min(MANY, timesCraftable(recipe, ownPlayer(game)))); times > 0; times--) craft(recipe);
  };
  const chosen = () => (selected === null ? null : (rows.get(selected)?.recipe ?? null));

  /* ---- Das gewählte Rezept ---- */

  const portrait = el("div", "portrait");
  const title = el("strong", "name");
  const words = el("p");
  const starLabel = el("span");
  const star = button("star", texts.desk.favourite, el("span", "stars"), starLabel, el("kbd", "", texts.desk.keys.favourite));
  onTap(star, toggleFavourite);
  const costs = el("ul", "costs");
  const makeLabel = el("span", "", texts.bag.make);
  const make = button("make", texts.bag.make, el("kbd", "", texts.desk.keys.craft), makeLabel);
  onTap(make, () => {
    const recipe = chosen();
    if (recipe) craft(recipe);
  });
  onRightClick(make, () => {
    const recipe = chosen();
    if (recipe) craftMany(recipe);
  });
  const hint = el("p", "hint");
  const detail = el("div", "detail", el("div", "about", portrait, el("div", "", title, words, star)), costs, el("div", "act", make, hint));

  function toggleFavourite(): void {
    if (selected === null) return;
    favourites.toggle(selected);
    arrange();
    describe();
    settle();
  }

  /** Was man schon hat und nur einmal braucht: nur noch, woraus es ist. */
  const madeOf = (item: ItemId, need: number) => el("li", "", icon(item, "picture"), el("div", "", el("strong", "", itemName(content, item))), el("div", "amounts", el("b", "", String(need))));
  const costOf = (item: ItemId, need: number, have: number) => {
    const missing = Math.max(0, need - have);
    const pips = need > MOST_PIPS ? "" : el("div", "pips", ...Array.from({ length: need }, (_, index) => el("i", index < have ? "on" : "")));
    return el(
      "li",
      missing > 0 ? "short" : "",
      icon(item, "picture"),
      el("div", "", el("strong", "", itemName(content, item)), pips),
      el("div", "amounts", el("b", "", `${have}/${need}`), missing > 0 ? el("em", "", texts.desk[missing === 1 ? "missing" : "missingMany"].replace("{count}", String(missing))) : ""),
    );
  };

  const stations = () => game.state.progress.stations ?? [];
  const viewOf = (recipe: RecipeDef, player: PlayerState) => recipeView(content, recipe, player, inHarbor, stations());
  /** Woran es liegt, wenn man am falschen Ort steht oder dort noch etwas fehlt. */
  const wrongPlaceOf = ({ station, needs }: RecipeDef) => {
    if (station === "harbor" && !inHarbor) return texts.desk.harborOnly;
    return needs !== undefined && !stations().includes(needs) ? texts.desk.stationMissing : null;
  };

  /** Was unter dem Knopf steht, weil jemand etwas craften wollte, das nicht geht. */
  let said: { readonly text: string; readonly stand: string } | null = null;
  let saidTimer = 0;
  /** Ändert sich daran etwas, stimmt die Antwort nicht mehr. */
  const standOf = (recipe: RecipeDef) => JSON.stringify([recipe.id, viewOf(recipe, ownPlayer(game)), wrongPlaceOf(recipe)]);
  function refuse(id: RecipeId, reason: CommandFailure): void {
    const recipe = chosen();
    if (recipe?.id !== id) return;
    const isOwned = viewOf(recipe, ownPlayer(game)).status === "owned";
    said = { stand: standOf(recipe), text: isOwned ? texts.desk.oneIsEnough : (wrongPlaceOf(recipe) ?? texts.notes[reason]) };
    describe();
    replay(hint, "nod");
    window.clearTimeout(saidTimer);
    saidTimer = window.setTimeout(() => {
      said = null;
      hint.classList.remove("nod");
      describe();
    }, NOTE_MS);
  }

  function describe(): void {
    const recipe = chosen();
    detail.classList.toggle("hidden", !recipe);
    if (!recipe) return;
    const { item } = recipe.result;
    const name = itemName(content, item);
    if (detail.dataset.shown !== recipe.id) {
      detail.dataset.shown = recipe.id;
      portrait.replaceChildren(icon(item, "picture"));
      portrait.classList.remove("made");
      setText(title, name);
      setText(words, content.texts.items[item]?.description ?? "");
    }
    const player = ownPlayer(game);
    const { cost, status } = viewOf(recipe, player);
    const isOwned = status === "owned";
    costs.classList.toggle("spent", isOwned);
    costs.replaceChildren(...cost.map(({ item: part, need, have }) => (isOwned ? madeOf(part, need) : costOf(part, need, have))));
    const label = isOwned ? texts.bag.owned : texts.bag.make;
    setText(makeLabel, label);
    make.setAttribute("aria-label", `${name}: ${label}`);
    make.classList.toggle("ready", status === "ready");
    make.setAttribute("aria-disabled", String(status !== "ready"));
    const place = isOwned ? null : wrongPlaceOf(recipe);
    const canMakeMany = status === "ready" && !isSingle(content, recipe.result.item) && timesCraftable(recipe, player) > 1;
    if (said && said.stand !== standOf(recipe)) said = null;
    setText(hint, said?.text ?? place ?? (canMakeMany ? texts.desk.many : ""));
    hint.classList.toggle("answer", said !== null || place !== null);
    const isFavourite = favourites.all().has(recipe.id);
    star.setAttribute("aria-pressed", String(isFavourite));
    setText(starLabel, texts.desk.favourite);
    star.firstElementChild?.replaceChildren(art(isFavourite ? drawSign("favourites", AMBER) : drawSign("star", IVORY), "sign"));
  }

  function select(id: RecipeId | null, isRevealed = true): void {
    selected = id;
    for (const [recipe, { node }] of rows) {
      node.classList.toggle("selected", recipe === id);
      node.setAttribute("aria-selected", String(recipe === id));
    }
    for (const reader of [list, search]) {
      if (id === null) reader.removeAttribute("aria-activedescendant");
      else reader.setAttribute("aria-activedescendant", `rezept-${id}`);
    }
    describe();
    // Unter der Maus rollt nichts weg, sonst ginge der zweite Klick daneben.
    if (isRevealed) reveal();
  }

  /** Hält die Auswahl im Bild, samt der Überschrift darüber. */
  function reveal(): void {
    const node = selected === null ? undefined : rows.get(selected)?.node;
    if (!node?.isConnected) return;
    const head = node.previousElementSibling;
    if (head?.tagName === "H2") head.scrollIntoView({ block: "nearest" });
    node.scrollIntoView({ block: "nearest" });
  }

  function mark(): void {
    const player = ownPlayer(game);
    const liked = favourites.all();
    for (const [id, { recipe, node, star: sign }] of rows) {
      node.classList.toggle("ready", viewOf(recipe, player).status === "ready");
      sign.classList.toggle("hidden", !liked.has(id));
    }
  }

  /** Stellt Zeichen und Liste neu zusammen. Liefert, ob sich in der Liste etwas verschoben hat. */
  function arrange(): boolean {
    mark();
    const player = ownPlayer(game);
    const liked = favourites.all();
    const shown = filtersOf(content, player, inHarbor, liked, stations());
    // Ist die gezeigte Gruppe leer geworden, steht wieder alles da.
    if (only && !shown.includes(only)) only = null;
    strip.classList.toggle("hidden", shown.length === 0);
    const nodes = shown.map(filterOf);
    if (nodes.length !== strip.childElementCount || nodes.some((node, index) => strip.children[index] !== node)) strip.replaceChildren(...nodes);
    for (const [id, node] of filters) node.setAttribute("aria-pressed", String(only === id));
    sections = sectionsOf(content, player, inHarbor, liked, search.value, only, stations());
    const order = JSON.stringify(sections.map(({ id, recipes }) => [id, recipes.map((recipe) => recipe.id)]));
    if (order === arranged) return false;
    arranged = order;
    const { scrollTop } = list;
    list.replaceChildren(
      ...sections.flatMap(({ id, recipes }) => [headOf(id), ...recipes.flatMap((recipe) => rows.get(recipe.id)?.node ?? [])]),
      ...(sections.length === 0 ? [nothing] : []),
    );
    list.scrollTop = scrollTop;
    return true;
  }

  /* ---- Was man dabeihat ---- */

  const isWorn = (item: ItemId) => Object.values(ownPlayer(game).fighter?.equipment ?? {}).includes(item);
  const owned = content.items.map(({ id, kind }) => {
    const count = el("span", "count");
    const node = button("owned", itemName(content, id), icon(id, "picture"), count);
    if (kind === "placeable") {
      const hold = (placeable: ItemId | null) => {
        for (const command of toHold(ownPlayer(game), { hand: "tool", placeable })) game.dispatch(command);
      };
      onTap(node, () => hold(isHolding(ownPlayer(game), id) ? null : id));
      onRightClick(node, () => {
        hold(id);
        close();
      });
    } else if (kind === "weapon" || kind === "gadget") onTap(node, () => !isWorn(id) && ownPlayer(game).fighter && game.dispatch({ type: "equip", item: id }));
    else if (kind === "food") onTap(node, () => ownPlayer(game).fighter && game.dispatch({ type: "eat", item: id }));
    tooltip.attach(node, () => [
      el("strong", "", itemName(content, id)),
      el("p", "", content.texts.items[id]?.description ?? ""),
      ...(kind === "material" || kind === "fixture" ? [] : [el("small", "", texts.desk[isWorn(id) ? "worn" : kind])]),
    ]);
    return { id, node, count };
  });
  const empty = el("p", "empty", texts.bag.nothingCarried);

  const closeButton = button("square leave", texts.bag.close, el("kbd", "", texts.bag.keys.craft), texts.bag.close);
  onTap(closeButton, () => close());
  const node = el(
    "section",
    "side desk framed ruled hidden",
    el("header", "", el("strong", "title", texts.bag.tabs.craft), finder, closeButton),
    el("div", "scale-line"),
    el("div", "workspace", shelf, detail),
    el("div", "scale-line"),
    el("footer", "", el("h2", "", texts.bag.tabs.carried), empty, ...owned.map((entry) => entry.node)),
  );
  node.setAttribute("aria-label", texts.hud.bag);
  keepConfirmKeys(node);
  // Auch Material nimmt sich beim Klick keinen Fokus, sonst springt die Leertaste danach nicht mehr.
  node.addEventListener("mousedown", (event) => {
    if (event.target instanceof Node && !finder.contains(event.target)) event.preventDefault();
  });

  const stopListening = game.events.on("itemCrafted", ({ player, recipe }) => {
    if (!isOpen || player !== game.localPlayer || recipe !== selected) return;
    replay(portrait, "made");
  });

  /** Am Rand der Karte steht die Figur nicht in der Mitte. Läge das Fenster auf ihr, wechselt es die Seite und bleibt dort. */
  function giveWay(player: PlayerState): void {
    const { x, tile } = figureOnScreen(locate, player, content.tuning.player.height);
    const { left, right } = node.getBoundingClientRect();
    if (x + HALF_FIGURE * tile <= left || x - HALF_FIGURE * tile >= right) return;
    const isLeft = x > window.innerWidth / 2;
    node.classList.toggle("on-left", isLeft);
    node.parentElement?.classList.toggle("desk-left", isLeft);
  }

  function open(): void {
    if (isOpen) return;
    isOpen = true;
    seen = [];
    said = null;
    search.value = "";
    only = null;
    portrait.classList.remove("made");
    node.classList.remove("hidden", "on-left");
    node.parentElement?.classList.add("desk-open");
    onToggle(true);
    // Erst jetzt: Ein anderes Fenster, das dabei zugeht, gibt den Fokus ab.
    list.focus({ preventScroll: true });
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    node.classList.add("hidden");
    node.parentElement?.classList.remove("desk-left", "desk-open");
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
    refuse,
    /** Tab springt von der Figur in das Fenster. */
    focus: () => search.focus(),
    handleKey({ code, repeat }) {
      if (!isOpen) return false;
      if (code === "Tab" && (document.activeElement === document.body || document.activeElement === list)) {
        search.focus();
        return true;
      }
      const move = MOVES[code];
      if (move) {
        arrange();
        select(moved(sections, selected, move));
        return true;
      }
      if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") {
        // Steht der Fokus auf einem Knopf außerhalb, drückt Enter diesen Knopf.
        if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
        const recipe = chosen();
        if (recipe && !repeat) craft(recipe);
        return true;
      }
      if (code === "KeyG") {
        if (!repeat) toggleFavourite();
        return true;
      }
      if (code === "Escape" && search.value) {
        clearSearch();
        return true;
      }
      return false;
    },
    update(player: PlayerState, isInHarbor: boolean) {
      if (!isOpen) return;
      giveWay(player);
      const now = [player.inventory, player.selectedPlaceable, isInHarbor, player.fighter?.equipment, player.fighter?.hand, game.state.progress.stations];
      if (now.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = now;
      inHarbor = isInHarbor;
      for (const { id, node: slot, count } of owned) {
        slot.classList.toggle("hidden", countOf(player.inventory, id) === 0);
        slot.classList.toggle("in-hand", isHolding(player, id));
        slot.classList.toggle("worn", isWorn(id));
        setText(count, String(countOf(player.inventory, id)));
      }
      empty.classList.toggle("hidden", owned.some(({ id }) => countOf(player.inventory, id) > 0));
      if (isFirst || !isHeld()) arrange();
      else mark();
      describe();
      if (isFirst || !isHeld()) settle();
      tooltip.refresh();
    },
    destroy() {
      window.removeEventListener("pointerdown", clickedAway, { capture: true });
      stopListening();
      window.clearTimeout(saidTimer);
    },
  };
}
