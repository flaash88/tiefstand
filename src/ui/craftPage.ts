import type { CommandFailure, GameHandle, ItemId, PlayerState, RecipeDef, RecipeId, StationDef, StationId } from "../contracts";
import { craftProblem } from "../core/craftable";
import texts from "../../content/texte/oberflaeche.json";
import { storedText } from "./carried";
import { button, el, onRightClick, onTap, replay, setText, sizedArt as art } from "./dom";
import { createDot } from "./dot";
import { factsOf } from "./facts";
import { createFavourites } from "./favourites";
import type { News } from "./news";
import { NOTE_MS } from "./note";
import type { Page, PageTools } from "./page";
import { amountsFor, filtersOf, FIVE, groupOf, GROUPS, moved, placeOfRecipe, sectionsOf, timesOf, withShades, type Amount, type AtPlace, type Filter, type Move, type PlaceId, type SectionId, type ShadedSection } from "./recipes";
import { createSpots, factNodes, fill, itemArt, lackText, markButton, partTitle, piece, trim } from "./sheet";
import { drawItem } from "../art/icons";
import { timesFitting } from "./stowing";
import { drawSign, drawWorkplace, shadeOf } from "./signs";
import { costView, countOf, crafterOf, isPayable, isSingle, itemDef, itemName, ownPlayer, pricedFor, recipeView, timesCraftable, type CostView } from "./views";

/** Der zweite Klick auf dasselbe Rezept craftet, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
/** So viele andere Rezepte für dieselbe Zutat stehen höchstens da. */
const OTHERS = 4;

const IVORY = [243, 234, 212] as const;
/** Immer dieselbe leere Liste, sonst sähe es in jedem Bild nach einer Änderung aus. */
const NONE: readonly StationId[] = [];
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

interface PlaceTexts {
  readonly name: string;
  readonly stand: string;
  readonly first?: string;
  readonly opens?: string;
  readonly about?: string;
}
const PLACE_TEXTS: Readonly<Record<PlaceId, PlaceTexts>> = texts.desk.places;
const placeText = (id: PlaceId): PlaceTexts => PLACE_TEXTS[id] ?? { name: id, stand: "" };

const isUnder = ({ node }: { readonly node: HTMLElement }) => node.matches(":hover");
const isAtPlace = (id: SectionId): id is AtPlace => id.startsWith("at:");
const sectionName = (id: SectionId) => (isAtPlace(id) ? placeText(id.slice(3)).name : texts.desk.sections[id]);
const sectionSign = (id: SectionId, color: typeof DULL | typeof IVORY, className = "sign") => (isAtPlace(id) ? art(drawWorkplace(id.slice(3)), `${className} place`) : art(drawSign(id, color), className));

export interface CraftPage extends Page {
  /** Zeigt dieses Rezept, auch wenn es gerade gefiltert oder weggesucht ist. */
  reveal(id: RecipeId): void;
  /** Sagt unter dem Knopf, warum es gerade nicht geht. Wer schon weitergeblättert hat, hört nichts mehr davon. */
  refuse(id: RecipeId, reason: CommandFailure): void;
  /** Zeigt diesen Werkplatz: was er kostet und was er öffnet. */
  revealStation(id: StationId): void;
}

/** Craften: oben die Werkplätze, links die Rezepte, rechts das gewählte groß. */
export function createCraftPage(game: GameHandle, { tooltip, search, hotbar, memory, guide, news, isShown }: PageTools): CraftPage {
  const { content } = game;
  const favourites = createFavourites();
  let sections: readonly ShadedSection[] = [];
  let selected: RecipeId | null = null;
  let before: RecipeId | null = null;
  let only: Filter | null = null;
  /** Statt eines Rezepts steht rechts dieser Werkplatz. */
  let place: StationId | null = null;
  let amount: Amount = "one";
  let seen: readonly unknown[] = [];
  let arranged = "";
  let inHarbor = false;
  let lastTap: { readonly recipe: RecipeId; readonly at: number } | null = null;

  const icon = (id: ItemId) => itemArt(content, id);

  /* ---- Rezepte ---- */

  const rows = new Map(
    content.recipes.map((recipe) => {
      const { item, count } = recipe.result;
      const name = itemName(content, item);
      const star = art(drawSign("favourites", DULL), "sign favourite");
      const label = count > 1 ? `${name} ×${count}` : name;
      const dot = createDot();
      const node = button("recipe", label, dot.node, icon(item), el("strong", "", name), star, count > 1 ? el("span", "times", `×${count}`) : "");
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
      hotbar.attachDrag(node, (isHalf) => (isHalf ? null : { item, count: 1, from: null, bar: null }));
      return [recipe.id, { recipe, node, star, dot, label }] as const;
    }),
  );
  const heads = new Map<SectionId, HTMLElement>();
  const headOf = (id: SectionId) => {
    const known = heads.get(id);
    if (known) return known;
    const head = el("h2", "", sectionSign(id, DULL), sectionName(id));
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

  /** Umrisse von dem, was noch kommt. Ohne Namen, und anklicken lässt sich nichts. */
  const shades = new Map<SectionId, HTMLElement>();
  const shadesFor = ({ id, shades: unknown }: ShadedSection): readonly HTMLElement[] => {
    if (unknown.length === 0) return [];
    const row = shades.get(id) ?? el("div", "unknown");
    shades.set(id, row);
    fill(row, unknown.map((recipe) => recipe.id), () =>
      unknown.map(({ result }) => {
        const shape = el("div", "shape", art(shadeOf(drawItem(itemDef(content, result.item))), "picture"));
        shape.setAttribute("aria-label", texts.desk.shade);
        tooltip.attach(shape, () => [el("p", "", texts.desk.laterAbout)]);
        return shape;
      }),
    );
    return [row];
  };

  const filters = new Map<Filter, HTMLButtonElement>();
  const filterOf = (id: Filter) => {
    const known = filters.get(id);
    if (known) return known;
    const node = button("filter", sectionName(id), sectionSign(id, DULL, "sign off"), sectionSign(id, IVORY, "sign on"));
    onTap(node, () => show(only === id ? null : id));
    tooltip.attach(node, () => [el("strong", "", sectionName(id))]);
    filters.set(id, node);
    return node;
  };
  /** Zeigt nur eine Gruppe oder mit `null` wieder alles. Gesucht wird immer überall, darum gibt es nie beides zugleich. */
  function show(filter: Filter | null): void {
    only = filter;
    place = null;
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
    if (selected === null || place !== null || !news().recipes.has(selected) || !isShown() || (isGuess && (document.activeElement === search || list.matches(":active")))) return;
    memory.change({ recipes: [...memory.now().recipes, selected] });
  };
  const searched = () => {
    if (selected !== null) before = selected;
    only = null;
    place = null;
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
  const craft = (recipe: RecipeDef, times = 1) => {
    // Auch wenn etwas fehlt: Die Spiellogik lehnt ab, und der Hinweis sagt, warum.
    for (let left = Math.max(1, times); left > 0; left--) game.dispatch({ type: "craft", recipe: recipe.id });
  };
  const craftMany = (recipe: RecipeDef) => craft(recipe, Math.min(FIVE, timesFor(recipe, crafterOf(game))));
  const isStanding = (id: StationId) => stations().includes(id);
  const stationOf = (id: StationId | null | undefined): StationDef | undefined => content.stations?.find((station) => station.id === id);
  /** Der Werkplatz, der für dieses Rezept noch fehlt. */
  const missingStation = ({ needs }: RecipeDef) => (needs !== undefined && !isStanding(needs) ? stationOf(needs) : undefined);
  const canBuild = ({ cost }: StationDef) => inHarbor && isPayable(cost, crafterOf(game));
  /** Was Knopf und Taste tun: craften, und wo der Werkplatz fehlt, zuerst ihn aufbauen. */
  function act(): void {
    const recipe = chosen();
    const isOwned = recipe !== null && viewOf(recipe, crafterOf(game)).status === "owned";
    const station = place === null ? (recipe && !isOwned ? missingStation(recipe) : undefined) : stationOf(place);
    if (station && !isStanding(station.id)) {
      if (canBuild(station)) game.dispatch({ type: "buildStation", station: station.id });
      else say(inHarbor ? texts.notes.missingItems : texts.desk.harborOnly);
    } else if (recipe) craft(recipe, times(recipe));
  }
  const chosen = () => (selected === null || place !== null ? null : (rows.get(selected)?.recipe ?? null));

  /* ---- Die Werkplätze ---- */

  const later = el("div", "station later", art(drawWorkplace("?"), "picture"), el("span", "", el("small", "", texts.desk.later)));
  tooltip.attach(later, () => [el("strong", "", texts.desk.shade), el("p", "", texts.desk.laterAbout)]);
  const places = (["hand", "bench", ...(content.stations ?? []).map(({ id }) => id)] as readonly PlaceId[]).map((id) => {
    const { name } = placeText(id);
    const line = el("span", "line");
    const node = button("station", name, art(drawWorkplace(id), "picture"), el("span", "", el("strong", "", name), line));
    onTap(node, () => revealPlace(id, only === `at:${id}`));
    tooltip.attach(node, () => {
      const station = stationOf(id);
      const { about = "" } = placeText(id);
      return [el("strong", "", name), ...(about ? [el("p", "", about)] : []), ...(station && !isStanding(id) ? [el("p", "", standOfPlace(station))] : []), el("small", "", texts.desk.onlyPlace)];
    });
    return { id, node, line };
  });
  const placeRow = el("div", "stations", ...places.map(({ node }) => node), later);
  placeRow.setAttribute("role", "group");
  placeRow.setAttribute("aria-label", texts.desk.onlyPlace);
  const standOfPlace = ({ cost }: StationDef) => {
    const missing = costView(cost, crafterOf(game)).filter(({ need, have }) => have < need);
    return missing.length > 0 ? lackText(content, missing) : texts.desk[inHarbor ? "payable" : "payableAtHome"];
  };
  /** Nur seine Rezepte. Steht er noch nicht oder kennt man noch keines davon, geht es rechts um ihn selbst. */
  function revealPlace(id: PlaceId, isAgain = false): void {
    show(isAgain ? null : `at:${id}`);
    if (isAgain || !stationOf(id) || (isStanding(id) && sections.some(({ recipes }) => recipes.length > 0))) return;
    select(null);
    place = id;
    describe();
    markPlaces();
  }
  function markPlaces(): void {
    const recipe = chosen();
    const wanted = place ?? (recipe && viewOf(recipe, crafterOf(game)).status !== "owned" ? missingStation(recipe)?.id : undefined);
    for (const { id, node, line } of places) {
      const station = stationOf(id);
      const isOpen = station !== undefined && !isStanding(id);
      node.classList.toggle("open", isOpen);
      node.classList.toggle("wanted", isOpen && id === wanted);
      node.setAttribute("aria-pressed", String(only === `at:${id}`));
      fill(line, isOpen ? "price" : "stands", () => (station && isOpen ? station.cost.flatMap(({ item, count }) => [icon(item), el("b", "", String(count))]) : [el("small", "", placeText(id).stand)]));
    }
  }

  /* ---- Das gewählte Rezept ---- */

  const portrait = el("div", "portrait");
  const title = el("strong", "name");
  const words = el("p");
  const amountLine = el("p", "amount");
  const starLabel = el("span", "word");
  const star = button("star keyed", texts.desk.favourite, el("span", "stars"), starLabel, el("kbd", "", texts.desk.keys.favourite));
  onTap(star, toggleFavourite);
  const pinLabel = el("span", "word");
  const pin = button("pin keyed", texts.desk.pin, art(drawSign("pin", IVORY), "sign off"), art(drawSign("pin", AMBER), "sign on"), pinLabel, el("kbd", "", texts.desk.keys.pin));
  onTap(pin, togglePin);
  const marks = el("div", "marks", star, pin);
  const facts = el("div", "values");
  const costs = el("ul", "costs");
  const first = el("div", "first");
  const makeLabel = el("span", "", texts.bag.make);
  const make = button("make", texts.bag.make, el("kbd", "", texts.desk.keys.craft), makeLabel);
  onTap(make, act);
  onRightClick(make, () => {
    const recipe = chosen();
    if (recipe) craftMany(recipe);
  });
  const amounts = (["one", "five", "most"] as const).map((id) => {
    const node = button("amount-of keyed", texts.desk.amounts[id]);
    onTap(node, () => choose(id));
    return { id, node };
  });
  const amountRow = el("div", "amounts-of", el("kbd", "", texts.desk.keys.amount), ...amounts.map(({ node }) => node));
  amountRow.setAttribute("role", "group");
  amountRow.setAttribute("aria-label", texts.desk.amountsLabel);
  const hint = el("p", "hint");
  const leftOver = el("div", "left-over");
  const others = el("div", "others");
  const detail = el("div", "detail", el("div", "about", portrait, el("div", "", title, words, amountLine)), marks, facts, costs, first, el("div", "act", amountRow, make, hint), leftOver, others);
  const spots = createSpots(guide);

  /** Was sich für dieses Rezept gerade wählen lässt, und wie oft der Knopf craftet. */
  const possibleOf = (recipe: RecipeDef) => (viewOf(recipe, crafterOf(game)).status === "ready" ? timesFor(recipe, crafterOf(game)) : 1);
  const times = (recipe: RecipeDef) => timesOf(amount, possibleOf(recipe));
  function choose(next: Amount): void {
    amount = next;
    describe();
  }
  function nextAmount(): void {
    const recipe = chosen();
    if (!recipe) return;
    const all = amountsFor(possibleOf(recipe));
    choose(all[(all.indexOf(amount) + 1) % all.length] ?? "one");
  }
  /** Die Zutat, zu der K den Weg zeigt: die erste, die fehlt und von der man noch weiß, wo sie lag. */
  const wayward = (cost: readonly CostView[]) => cost.find(({ item, need, have }) => have < need && guide.hasSpot(item))?.item ?? null;
  function toggleMark(): void {
    const item = wayward(chosenCost());
    if (item) guide.toggle(item);
  }
  const chosenCost = (): readonly CostView[] => {
    const recipe = chosen();
    if (recipe) return viewOf(recipe, crafterOf(game)).cost;
    const station = stationOf(place);
    return station && !isStanding(station.id) ? costView(station.cost, crafterOf(game)) : [];
  };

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
  const madeOf = (item: ItemId, need: number) => el("li", "", icon(item), el("div", "", el("strong", "", itemName(content, item))), el("b", "", String(need)));
  /** Fehlt etwas, steht darunter, wo es zuletzt lag. Liegt genug da, woher es kommt. */
  const costOf = ({ item, need, have }: CostView, way: ItemId | null) => {
    const own = ownPlayer(game);
    const isShort = have < need;
    const line = el("small");
    const toSpot = isShort && way === item ? markButton(content, guide, item) : null;
    if (isShort) spots.add(item, line, toSpot);
    else setText(line, have > countOf(own.inventory, item) ? storedText(game, own, item) : "");
    return el("li", isShort ? "short" : "", icon(item), el("div", "", el("strong", "", itemName(content, item)), line), ...(toSpot ? [toSpot] : []), el("b", "", `${have}/${need}`));
  };

  const stations = () => game.state.progress.stations ?? NONE;
  /** Was dieses Rezept einen selbst kostet, siehe `pricedFor`. */
  const pricedOf = (recipe: RecipeDef) => pricedFor(game).recipes.find(({ id }) => id === recipe.id) ?? recipe;
  const viewOf = (recipe: RecipeDef, player: PlayerState) => recipeView(content, pricedOf(recipe), player, inHarbor, stations());
  /** So oft geht es auf einmal. Ein geschenkter Preis gilt nur für das erste. */
  const timesFor = (recipe: RecipeDef, player: PlayerState) => (isSingle(content, recipe.result.item) || pricedOf(recipe) !== recipe ? 1 : timesFitting(content, ownPlayer(game), recipe, timesCraftable(recipe, player)));
  /** Woran es liegt, wenn man am falschen Ort steht oder dort noch etwas fehlt. */
  const wrongPlaceOf = ({ station, needs }: RecipeDef) => {
    if (station === "harbor" && !inHarbor) return texts.desk.harborOnly;
    return needs !== undefined && !isStanding(needs) ? texts.desk.stationMissing : null;
  };

  /** Was unter dem Knopf steht, weil jemand etwas craften wollte, das nicht geht. */
  let said: { readonly text: string; readonly stand: string } | null = null;
  let saidTimer = 0;
  /** Ändert sich daran etwas, stimmt die Antwort nicht mehr. */
  const standNow = () => JSON.stringify([selected, place, inHarbor, stations(), chosenCost()]);
  function refuse(id: RecipeId, reason: CommandFailure): void {
    const recipe = chosen();
    if (recipe?.id !== id) return;
    const isOwned = viewOf(recipe, crafterOf(game)).status === "owned";
    say(isOwned ? texts.desk.oneIsEnough : (wrongPlaceOf(recipe) ?? texts.notes[reason]));
  }
  function say(text: string): void {
    said = { stand: standNow(), text };
    describe();
    replay(hint, "nod");
    window.clearTimeout(saidTimer);
    saidTimer = window.setTimeout(() => {
      said = null;
      hint.classList.remove("nod");
      describe();
    }, NOTE_MS);
  }

  /** Bild, Name und Beschreibung. Baut nur neu, wenn es um etwas anderes geht. */
  function introduce(id: string, picture: () => HTMLElement, name: string, about: string): void {
    if (detail.dataset.shown === id) return;
    detail.dataset.shown = id;
    portrait.replaceChildren(picture());
    portrait.classList.remove("made");
    setText(title, name);
    setText(words, about);
    detail.scrollTop = 0;
  }
  /** Der Knopf und die Zeile darunter. */
  function offer(label: string, name: string, isReady: boolean, note: string): void {
    setText(makeLabel, label);
    make.setAttribute("aria-label", name ? `${name}: ${label}` : label);
    make.classList.toggle("ready", isReady);
    make.setAttribute("aria-disabled", String(!isReady));
    if (said && said.stand !== standNow()) said = null;
    setText(hint, said?.text ?? note);
    hint.classList.toggle("answer", said !== null || note !== "");
  }
  function showCosts(cost: readonly CostView[], isOwned: boolean): void {
    costs.classList.toggle("spent", isOwned);
    spots.clear();
    const way = wayward(cost);
    costs.replaceChildren(...cost.map((part) => (isOwned ? madeOf(part.item, part.need) : costOf(part, way))));
    spots.refresh();
  }
  /** Welche Gruppen ein Werkplatz öffnet. */
  const opened = (id: StationId) => GROUPS.filter((group) => content.recipes.some((recipe) => placeOfRecipe(recipe) === id && groupOf(content, recipe) === group));
  const showOpened = (id: StationId) =>
    fill(others, ["opens", id], () => [partTitle(placeText(id).opens ?? placeText(id).name), el("div", "line", ...opened(id).map((group) => el("div", "piece", sectionSign(group, DULL), el("span", "", texts.desk.sections[group]))))]);
  /** Wofür die knappste Zutat sonst noch gut wäre. Wer daran denkt, craftet vielleicht zuerst das andere. */
  function showOthers(recipe: RecipeDef, cost: readonly CostView[]): void {
    const { content: known } = guide.unveiled();
    const player = crafterOf(game);
    const usable = cost
      .toSorted((a, b) => a.have / a.need - b.have / b.need)
      .map(({ item }) => ({ item, uses: known.recipes.filter((other) => other.id !== recipe.id && other.cost.some((part) => part.item === item) && viewOf(other, player).status !== "owned").slice(0, OTHERS) }))
      .find(({ uses }) => uses.length > 0);
    fill(others, usable ? [usable.item, usable.uses.map(({ id }) => id)] : null, () =>
      usable
        ? [
            partTitle(texts.desk.alsoFor.replace("{item}", itemName(content, usable.item))),
            el("div", "line", ...usable.uses.map(({ id, result }) => piece(drawItem(itemDef(content, result.item)), itemName(content, result.item), () => page.reveal(id)))),
          ]
        : [],
    );
  }

  function describeStation(station: StationDef): void {
    const { name, about = "" } = placeText(station.id);
    const isDone = isStanding(station.id);
    introduce(`at:${station.id}`, () => art(drawWorkplace(station.id), "picture"), name, about);
    setText(amountLine, isDone ? texts.desk.stationDone : "");
    for (const node of [marks, facts, first, amountRow, leftOver]) node.classList.add("hidden");
    make.classList.toggle("hidden", isDone);
    showCosts(isDone ? [] : costView(station.cost, crafterOf(game)), false);
    offer(texts.desk.buildStation.replace("{station}", name), "", !isDone && canBuild(station), isDone || inHarbor ? "" : texts.desk.harborOnly);
    showOpened(station.id);
  }

  function describe(): void {
    const station = stationOf(place);
    const recipe = chosen();
    detail.classList.toggle("hidden", !recipe && !station);
    if (station) describeStation(station);
    else if (recipe) describeRecipe(recipe);
    trim(detail, [others, leftOver]);
  }
  function describeRecipe(recipe: RecipeDef): void {
    const { item } = recipe.result;
    const name = itemName(content, item);
    introduce(recipe.id, () => icon(item), name, content.texts.items[item]?.description ?? "");
    for (const node of [marks, make]) node.classList.remove("hidden");
    const player = crafterOf(game);
    const own = ownPlayer(game);
    const view = viewOf(recipe, player);
    const { status } = view;
    const isOwned = status === "owned";
    const count = countOf(own.inventory, item);
    const { none, some, single } = texts.desk.have;
    setText(amountLine, count === 0 ? none : isSingle(content, item) ? single : some.replace("{count}", String(count)));
    const values = factsOf(content, own, item);
    fill(facts, values, () => factNodes(values));

    const many = times(recipe);
    const cost = view.cost.map((part) => ({ ...part, need: part.need * many }));
    showCosts(cost, isOwned);

    // Fehlt der Werkplatz, steht er unter den Zutaten. Kann man ihn gleich aufbauen, tut das der Knopf.
    const missing = isOwned ? undefined : missingStation(recipe);
    fill(first, missing ? [missing.id, standOfPlace(missing)] : null, () => {
      if (!missing) return [];
      const node = button("first-place", placeText(missing.id).name, art(drawWorkplace(missing.id), "picture"), el("span", "", el("strong", "", placeText(missing.id).first ?? placeText(missing.id).name), el("small", "", standOfPlace(missing))));
      onTap(node, () => revealPlace(missing.id));
      return [node];
    });
    const builds = missing !== undefined && canBuild(missing);
    const possible = possibleOf(recipe);
    const choices = amountsFor(possible);
    amountRow.classList.toggle("hidden", choices.length === 1);
    for (const { id, node } of amounts) {
      node.classList.toggle("hidden", !choices.includes(id));
      node.setAttribute("aria-pressed", String(choices.includes(amount) ? id === amount : id === "one"));
      setText(node, texts.desk.amounts[id].replace("{count}", String(timesOf("most", possible))));
    }
    const label = isOwned ? (countOf(own.inventory, item) > 0 || Object.values(own.worn ?? {}).includes(item) ? texts.bag.owned : texts.pockets.inChest) : builds ? texts.desk.buildStation.replace("{station}", placeText(missing.id).name) : many > 1 ? texts.desk.makeMany.replace("{count}", String(many)) : texts.bag.make;
    // Sonst merkt man erst nach dem Drücken, dass es nicht in die Tasche passt.
    const isCramped = status === "ready" && !missing && craftProblem(content, game.state, own, recipe) === "noSpace";
    // Welcher Werkplatz fehlt, steht schon darüber.
    offer(label, builds ? "" : name, builds || (status === "ready" && !isCramped), isOwned || missing ? "" : isCramped ? texts.pockets.noRoom : (wrongPlaceOf(recipe) ?? ""));

    const rest = status === "ready" ? cost.map(({ item: part, need, have }) => ({ part, left: have - need })) : [];
    fill(leftOver, rest, () => (rest.length === 0 ? [] : [partTitle(texts.desk.leftOver), el("div", "line", ...rest.map(({ part, left }) => piece(drawItem(itemDef(content, part)), `${left} ${itemName(content, part)}`)))]));
    if (missing) showOpened(missing.id);
    else showOthers(recipe, view.cost);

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
    if (id !== selected) amount = "one";
    selected = id;
    if (id !== null) place = null;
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
    markPlaces();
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
    const { content: known, veiled } = guide.unveiled();
    const shown = filtersOf(known, player, inHarbor, liked, stations());
    // Ist die gezeigte Gruppe leer geworden, steht wieder alles da. Ein Werkplatz bleibt, auch wenn man dort noch nichts kennt.
    if (only && !isAtPlace(only) && !shown.includes(only)) only = null;
    strip.classList.toggle("hidden", shown.length === 0);
    const nodes: readonly Element[] = [...shown.map(filterOf), nextKey];
    if (nodes.length !== strip.childElementCount || nodes.some((node, index) => strip.children[index] !== node)) strip.replaceChildren(...nodes);
    for (const [id, node] of filters) node.setAttribute("aria-pressed", String(only === id));
    sections = withShades(content, sectionsOf(known, player, inHarbor, liked, search.value, only, stations()), veiled, search.value, only);
    const order = JSON.stringify(sections.map(({ id, recipes, shades: unknown }) => [id, recipes.map((recipe) => recipe.id), unknown.map((recipe) => recipe.id)]));
    if (order === arranged) return false;
    arranged = order;
    const { scrollTop } = list;
    list.replaceChildren(
      ...sections.flatMap((section) => [headOf(section.id), ...section.recipes.flatMap((recipe) => rows.get(recipe.id)?.node ?? []), ...shadesFor(section)]),
      ...(sections.length === 0 ? [nothing] : []),
    );
    list.scrollTop = scrollTop;
    return true;
  }

  const node = el("div", "page crafting", placeRow, el("div", "workspace", shelf, detail));
  /** Mit den Tasten gewählt, sonst unter der Maus. */
  const pointed = (byKeys: boolean): ItemId | null => (byKeys ? chosen() : [...rows.values()].find(isUnder)?.recipe)?.result.item ?? null;

  const stopListening = game.events.on("itemCrafted", ({ player, recipe }) => {
    if (!isShown() || player !== game.localPlayer || recipe !== selected) return;
    replay(portrait, "made");
  });

  const page: CraftPage = {
    node,
    list,
    refuse,
    revealStation: (id) => revealPlace(id),
    pointed,
    searched,
    reveal(id) {
      before = id;
      only = null;
      search.value = "";
      arrange();
      select(sections.some(({ recipes }) => recipes.some((recipe) => recipe.id === id)) ? id : moved(sections, null, "first"));
    },
    open() {
      seen = [];
      said = null;
      only = null;
      place = null;
      amount = "one";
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
        if (!repeat) act();
        return true;
      }
      if (code === "KeyG") {
        if (!repeat) toggleFavourite();
        return true;
      }
      if (code === "KeyX") {
        if (!repeat) nextAmount();
        return true;
      }
      if (code === "KeyK") {
        if (!repeat) toggleMark();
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
      spots.refresh();
      // Solange man geht, ändert sich nur, wie weit es ist. Alles andere hängt an diesen Dingen.
      const now = [player.inventory, crafterOf(game).inventory, isInHarbor, player.fighter?.equipment, player.fighter?.hand, stations(), memory.now().pinned, memory.now().found, guide.unveiled().content, game.state.progress.openedSluices];
      if (now.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = now;
      inHarbor = isInHarbor;
      if (isFirst || !isHeld()) arrange();
      else mark();
      describe();
      markPlaces();
      // Der Werkplatz steht jetzt. Weiter geht es mit dem, was man dort macht.
      if (place !== null && isStanding(place) && sections.some(({ recipes }) => recipes.length > 0)) place = null;
      if (place === null && (isFirst || !isHeld() || selected === null)) settle();
      tooltip.refresh();
    },
    destroy() {
      stopListening();
      window.clearTimeout(saidTimer);
    },
  };
  return page;
}
