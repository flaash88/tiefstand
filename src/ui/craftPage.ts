import type { CommandFailure, GameHandle, ItemId, PlayerState, RecipeDef, RecipeId, StationId } from "../contracts";
import { drawItem } from "../art/icons";
import { costParts } from "../core/storage";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onRightClick, onTap, replay, setText, sizedArt as art } from "./dom";
import { createDot } from "./dot";
import { createFavourites } from "./favourites";
import type { News } from "./news";
import { NOTE_MS } from "./note";
import type { Page, PageTools } from "./page";
import { filtersOf, moved, sectionsOf, type Filter, type Move, type Section, type SectionId } from "./recipes";
import { drawSign } from "./signs";
import { isHolding } from "./fight";
import { costView, countOf, crafterOf, isPayable, isSingle, itemDef, itemName, ownPlayer, pricedFor, recipeView, timesCraftable } from "./views";

/** So viele macht ein Rechtsklick höchstens. */
const MANY = 5;
/** Der zweite Klick auf dasselbe Rezept craftet, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
/** Ab so vielen Stück zeigen Kästchen nichts mehr, was die Zahl nicht besser sagt. */
const MOST_PIPS = 10;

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

const STATIONS: Readonly<Record<StationId, string>> = texts.desk.stations;
const stationName = (id: StationId) => STATIONS[id] ?? id;

const isUnder = ({ node }: { readonly node: HTMLElement }) => node.matches(":hover");

export interface CraftPage extends Page {
  /** Zeigt dieses Rezept, auch wenn es gerade gefiltert oder weggesucht ist. */
  reveal(id: RecipeId): void;
  /** Sagt unter dem Knopf, warum es gerade nicht geht. Wer schon weitergeblättert hat, hört nichts mehr davon. */
  refuse(id: RecipeId, reason: CommandFailure): void;
}

/** Craften: links die Rezepte, rechts das gewählte groß, unten, was man dabeihat. */
export function createCraftPage(game: GameHandle, { tooltip, search, hands, hotbar, memory, news, close, isShown }: PageTools): CraftPage {
  const { content } = game;
  const favourites = createFavourites();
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
      const label = count > 1 ? `${name} ×${count}` : name;
      const dot = createDot();
      const node = button("recipe", label, dot.node, icon(item, "picture"), el("strong", "", name), star, count > 1 ? el("span", "times", `×${count}`) : "");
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
      hotbar.attachDrag(node, () => item);
      return [recipe.id, { recipe, node, star, dot, label }] as const;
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
  const nextKey = el("kbd", "", texts.desk.keys.next);
  const strip = el("div", "filters hidden");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", texts.desk.groups);
  const shelf = el("div", "shelf", strip, list);
  /** Zeigt die Maus auf Zeichen oder Liste, bleiben sie, wie sie sind. Sonst träfe der nächste Klick etwas anderes. */
  const isHeld = () => shelf.matches(":hover");
  shelf.addEventListener("pointerleave", () => {
    if (isShown() && arrange()) settle();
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

  /** Beim Tippen huscht mancher Treffer nur durch. Angesehen ist er erst, wenn man das Suchfeld verlässt oder selbst wählt.
   * Ein Druck in die Liste ist noch keins von beiden: Was er wählt, steht erst beim Loslassen fest. */
  let isGuess = false;
  const noteSeen = () => {
    if (selected === null || !news().recipes.has(selected) || !isShown() || (isGuess && (document.activeElement === search || list.matches(":active")))) return;
    memory.change({ recipes: [...memory.now().recipes, selected] });
  };
  const searched = () => {
    if (selected !== null) before = selected;
    only = null;
    arrange();
    // Beim Tippen ist immer der erste Treffer gewählt.
    if (search.value.trim()) {
      select(moved(sections, selected, "first"));
      isGuess = true;
    } else settle();
  };
  /** Gewählt ist immer etwas, das in der Liste steht: möglichst das von vorhin, sonst das Erste. */
  const settle = () => {
    const isListed = (id: RecipeId | null) => sections.some(({ recipes }) => recipes.some((recipe) => recipe.id === id));
    if (isListed(selected)) reveal();
    else select(isListed(before) ? before : moved(sections, null, "first"));
  };
  const craft = (recipe: RecipeDef) => game.dispatch({ type: "craft", recipe: recipe.id });
  const craftMany = (recipe: RecipeDef) => {
    // Auch wenn etwas fehlt: Die Spiellogik lehnt ab, und der Hinweis sagt, warum.
    for (let times = Math.max(1, Math.min(MANY, timesFor(recipe, crafterOf(game)))); times > 0; times--) craft(recipe);
  };
  /** Der Werkplatz, der hier im Haus für dieses Rezept noch fehlt. */
  const missingStation = ({ needs }: RecipeDef) => (inHarbor && needs !== undefined && !stations().includes(needs) ? content.stations?.find(({ id }) => id === needs) : undefined);
  /** Was Knopf und Taste tun: craften, und wo der Werkplatz fehlt, zuerst ihn aufbauen. */
  function act(recipe: RecipeDef): void {
    const station = viewOf(recipe, crafterOf(game)).status === "owned" ? undefined : missingStation(recipe);
    if (!station) craft(recipe);
    else if (isPayable(station.cost, crafterOf(game))) game.dispatch({ type: "buildStation", station: station.id });
    else say(recipe, texts.notes.missingItems);
  }
  const chosen = () => (selected === null ? null : (rows.get(selected)?.recipe ?? null));

  /* ---- Das gewählte Rezept ---- */

  const portrait = el("div", "portrait");
  const title = el("strong", "name");
  const words = el("p");
  const starLabel = el("span");
  const star = button("star", texts.desk.favourite, el("span", "stars"), starLabel, el("kbd", "", texts.desk.keys.favourite));
  onTap(star, toggleFavourite);
  const pinLabel = el("span");
  const pin = button("pin", texts.desk.pin, art(drawSign("pin", IVORY), "sign off"), art(drawSign("pin", AMBER), "sign on"), pinLabel, el("kbd", "", texts.desk.keys.pin));
  onTap(pin, togglePin);
  const costs = el("ul", "costs");
  const makeLabel = el("span", "", texts.bag.make);
  const make = button("make", texts.bag.make, el("kbd", "", texts.desk.keys.craft), makeLabel);
  onTap(make, () => {
    const recipe = chosen();
    if (recipe) act(recipe);
  });
  onRightClick(make, () => {
    const recipe = chosen();
    if (recipe) craftMany(recipe);
  });
  const hint = el("p", "hint");
  const detail = el("div", "detail", el("div", "about", portrait, el("div", "", title, words)), el("div", "marks", star, pin), costs, el("div", "act", make, hint));

  function toggleFavourite(): void {
    if (selected === null) return;
    favourites.toggle(selected);
    arrange();
    describe();
    settle();
  }

  /** Angeheftet ist höchstens eines. Was man schon hat und nur einmal braucht, lässt sich nicht anheften. */
  function togglePin(): void {
    if (selected === null || pin.classList.contains("hidden")) return;
    memory.change({ pinned: memory.now().pinned === selected ? null : selected });
    describe();
  }

  /** Was man schon hat und nur einmal braucht: nur noch, woraus es ist. */
  const madeOf = (item: ItemId, need: number) => el("li", "", icon(item, "picture"), el("div", "", el("strong", "", itemName(content, item))), el("div", "amounts", el("b", "", String(need))));
  const costOf = (item: ItemId, need: number, have: number) => {
    const [part] = costParts(content, game.state, ownPlayer(game), [{ item, count: need }]);
    const split = part && part.fromStorage > 0 ? el("small", "split", texts.desk[part.fromBag > 0 ? "split" : "splitAll"].replace("{bag}", String(part.fromBag)).replace("{storage}", String(part.fromStorage))) : "";
    const missing = Math.max(0, need - have);
    const pips = need > MOST_PIPS ? "" : el("div", "pips", ...Array.from({ length: need }, (_, index) => el("i", index < have ? "on" : "")));
    return el(
      "li",
      missing > 0 ? "short" : "",
      icon(item, "picture"),
      el("div", "", el("strong", "", itemName(content, item)), pips, split),
      el("div", "amounts", el("b", "", `${have}/${need}`), missing > 0 ? el("em", "", texts.desk[missing === 1 ? "missing" : "missingMany"].replace("{count}", String(missing))) : ""),
    );
  };

  const stations = () => game.state.progress.stations ?? [];
  /** Was dieses Rezept einen selbst kostet, siehe `pricedFor`. */
  const pricedOf = (recipe: RecipeDef) => pricedFor(game).recipes.find(({ id }) => id === recipe.id) ?? recipe;
  const viewOf = (recipe: RecipeDef, player: PlayerState) => recipeView(content, pricedOf(recipe), player, inHarbor, stations());
  /** So oft geht es auf einmal. Ein geschenkter Preis gilt nur für das erste. */
  const timesFor = (recipe: RecipeDef, player: PlayerState) => (isSingle(content, recipe.result.item) || pricedOf(recipe) !== recipe ? 1 : timesCraftable(recipe, player));
  /** Woran es liegt, wenn man am falschen Ort steht oder dort noch etwas fehlt. */
  const wrongPlaceOf = ({ station, needs }: RecipeDef) => {
    if (station === "harbor" && !inHarbor) return texts.desk.harborOnly;
    return needs !== undefined && !stations().includes(needs) ? texts.desk.stationMissing : null;
  };

  /** Was unter dem Knopf steht, weil jemand etwas craften wollte, das nicht geht. */
  let said: { readonly text: string; readonly stand: string } | null = null;
  let saidTimer = 0;
  /** Ändert sich daran etwas, stimmt die Antwort nicht mehr. */
  const standOf = (recipe: RecipeDef) => JSON.stringify([recipe.id, viewOf(recipe, crafterOf(game)), wrongPlaceOf(recipe), costView(missingStation(recipe)?.cost ?? [], crafterOf(game))]);
  function refuse(id: RecipeId, reason: CommandFailure): void {
    const recipe = chosen();
    if (recipe?.id !== id) return;
    const isOwned = viewOf(recipe, crafterOf(game)).status === "owned";
    say(recipe, isOwned ? texts.desk.oneIsEnough : (wrongPlaceOf(recipe) ?? texts.notes[reason]));
  }
  function say(recipe: RecipeDef, text: string): void {
    said = { stand: standOf(recipe), text };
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
    const player = crafterOf(game);
    const view = viewOf(recipe, player);
    const { status } = view;
    const isOwned = status === "owned";
    // Fehlt der Werkplatz, geht es erst um ihn: Der Knopf baut ihn auf, und darüber steht, was er kostet.
    const station = isOwned ? undefined : missingStation(recipe);
    const cost = station ? costView(station.cost, player) : view.cost;
    const isReady = station ? isPayable(station.cost, player) : status === "ready";
    costs.classList.toggle("spent", isOwned);
    costs.replaceChildren(...cost.map(({ item: part, need, have }) => (isOwned ? madeOf(part, need) : costOf(part, need, have))));
    const label = isOwned ? texts.bag.owned : station ? texts.desk.buildStation.replace("{station}", stationName(station.id)) : texts.bag.make;
    setText(makeLabel, label);
    make.setAttribute("aria-label", station ? label : `${name}: ${label}`);
    make.classList.toggle("ready", isReady);
    make.setAttribute("aria-disabled", String(!isReady));
    const place = isOwned ? null : wrongPlaceOf(recipe);
    const canMakeMany = status === "ready" && timesFor(recipe, player) > 1;
    if (said && said.stand !== standOf(recipe)) said = null;
    setText(hint, said?.text ?? place ?? (canMakeMany ? texts.desk.many : ""));
    hint.classList.toggle("answer", said !== null || place !== null);
    const isFavourite = favourites.all().has(recipe.id);
    star.setAttribute("aria-pressed", String(isFavourite));
    const isPinned = memory.now().pinned === recipe.id;
    pin.classList.toggle("hidden", isOwned);
    pin.setAttribute("aria-pressed", String(isPinned));
    pin.setAttribute("aria-label", isPinned ? texts.desk.unpin : texts.desk.pin);
    setText(pinLabel, isPinned ? texts.desk.unpin : texts.desk.pin);
    setText(starLabel, texts.desk.favourite);
    star.firstElementChild?.replaceChildren(art(isFavourite ? drawSign("favourites", AMBER) : drawSign("star", IVORY), "sign"));
  }

  function select(id: RecipeId | null, isRevealed = true): void {
    selected = id;
    isGuess = false;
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
    const player = crafterOf(game);
    const liked = favourites.all();
    for (const [id, { recipe, node, star: sign }] of rows) {
      node.classList.toggle("ready", viewOf(recipe, player).status === "ready");
      sign.classList.toggle("hidden", !liked.has(id));
    }
  }

  let marked: News["recipes"] | null = null;
  function markNew(): void {
    const { recipes } = news();
    if (recipes === marked) return;
    marked = recipes;
    for (const [id, { node, dot, label }] of rows) {
      const isNew = recipes.has(id);
      dot.show(isNew);
      node.setAttribute("aria-label", isNew ? `${label}, ${texts.desk.isNew}` : label);
    }
  }

  /** Stellt Zeichen und Liste neu zusammen. Liefert, ob sich in der Liste etwas verschoben hat. */
  function arrange(): boolean {
    mark();
    const player = crafterOf(game);
    const liked = favourites.all();
    const shown = filtersOf(pricedFor(game), player, inHarbor, liked, stations());
    // Ist die gezeigte Gruppe leer geworden, steht wieder alles da.
    if (only && !shown.includes(only)) only = null;
    strip.classList.toggle("hidden", shown.length === 0);
    const nodes: readonly Element[] = [...shown.map(filterOf), nextKey];
    if (nodes.length !== strip.childElementCount || nodes.some((node, index) => strip.children[index] !== node)) strip.replaceChildren(...nodes);
    for (const [id, node] of filters) node.setAttribute("aria-pressed", String(only === id));
    sections = sectionsOf(pricedFor(game), player, inHarbor, liked, search.value, only, stations());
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
    if (kind === "placeable" || kind === "fixture") {
      onTap(node, () => void hands.use(id));
      onRightClick(node, () => {
        if (!hands.isUsed(id)) hands.use(id);
        close();
      });
    } else if (kind === "weapon" || kind === "gadget") onTap(node, () => !isWorn(id) && ownPlayer(game).fighter && game.dispatch({ type: "equip", item: id }));
    else if (kind === "food") onTap(node, () => ownPlayer(game).fighter && game.dispatch({ type: "eat", item: id }));
    hotbar.attachDrag(node, () => id);
    tooltip.attach(node, () => [
      el("strong", "", itemName(content, id)),
      el("p", "", content.texts.items[id]?.description ?? ""),
      ...(kind === "material" ? [] : [el("small", "", texts.desk[isWorn(id) ? "worn" : kind])]),
    ]);
    return { id, node, count };
  });
  const empty = el("p", "empty", texts.bag.nothingCarried);

  const node = el(
    "div",
    "page",
    el("div", "workspace", shelf, detail),
    el("div", "scale-line"),
    el("footer", "", el("h2", "", texts.bag.tabs.carried), empty, ...owned.map((entry) => entry.node)),
  );
  /** Mit den Tasten gewählt, sonst unter der Maus: ein Rezept oder etwas, das man schon dabeihat. */
  const pointed = (byKeys: boolean): ItemId | null => {
    if (byKeys) return chosen()?.result.item ?? null;
    return [...rows.values()].find(isUnder)?.recipe.result.item ?? owned.find(isUnder)?.id ?? null;
  };

  const stopListening = game.events.on("itemCrafted", ({ player, recipe }) => {
    if (!isShown() || player !== game.localPlayer || recipe !== selected) return;
    replay(portrait, "made");
  });

  return {
    node,
    list,
    refuse,
    pointed,
    searched,
    reveal(id) {
      selected = id;
      only = null;
      arrange();
      select(id);
    },
    open() {
      seen = [];
      said = null;
      only = null;
      portrait.classList.remove("made");
    },
    handleKey({ code, repeat }) {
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
        if (recipe && !repeat) act(recipe);
        return true;
      }
      if (code === "KeyG") {
        if (!repeat) toggleFavourite();
        return true;
      }
      if (code === "KeyH") {
        if (!repeat) togglePin();
        return true;
      }
      return false;
    },
    update(player: PlayerState, isInHarbor: boolean) {
      noteSeen();
      markNew();
      const now = [player.inventory, crafterOf(game).inventory, player.selectedPlaceable, isInHarbor, player.fighter?.equipment, player.fighter?.hand, game.state.progress.stations, memory.now().pinned];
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
      stopListening();
      window.clearTimeout(saidTimer);
    },
  };
}
