import { WORKBENCH, type CommandFailure, type GameHandle, type ItemId, type PlayerState, type RecipeDef, type RecipeId, type StationId } from "../contracts";
import { craftProblem } from "../core/craftable";
import texts from "../../content/texte/oberflaeche.json";
import { benchDef, benchesNow, benchFor, benchLack, levelIn, type Benches } from "./benches";
import { canGrow, createBenchPane, pips, placeText, wayOf } from "./benchPane";
import { stepped, storedText, type Step } from "./carried";
import { button, el, onRightClick, onTap, replay, setText, sizedArt as art } from "./dom";
import { createDot } from "./dot";
import { factsOf } from "./facts";
import { createFavourites } from "./favourites";
import { bestOf, commandFor, isUnderWay, pieceAfter, pieceWords, waysFor, withImprovements, type Listed, type Step as Improving } from "./improving";
import type { News } from "./news";
import { NOTE_MS } from "./note";
import type { Page, PageTools } from "./page";
import { amountsFor, filtersOf, FIVE, moved, sectionsOf, timesOf, withShades, type Amount, type AtPlace, type Filter, type Move, type PlaceId, type SectionId, type ShadedSection } from "./recipes";
import { layPlate } from "./pouch";
import { createSpots, factNodes, fill, itemArt, markButton, partTitle, piece, trim } from "./sheet";
import { drawItem } from "../art/icons";
import { worthOf } from "../core/inventory";
import { timesFitting } from "./stowing";
import { drawSign, drawWorkplace, shadeOf } from "./signs";
import { countOf, crafterOf, isSingle, itemDef, itemName, ownPlayer, pricedFor, recipeView, timesCraftable, type CostView } from "./views";

/** Der zweite Klick auf dasselbe Rezept craftet, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
/** So viele andere Rezepte für dieselbe Zutat stehen höchstens da. */
const OTHERS = 4;

const IVORY = [243, 234, 212] as const;
/** Auf dem Zettel: dunkel, damit man es sieht. */
const INK = [93, 74, 44] as const;
/** Immer dieselbe leere Liste, sonst sähe es in jedem Bild nach einer Änderung aus. */
const DULL = [203, 178, 135] as const;
const AMBER = [176, 84, 12] as const;

const MOVES: Readonly<Record<string, Move>> = {
  PageDown: "nextSection",
  PageUp: "previousSection",
  Home: "first",
  End: "last",
};

const isUnder = ({ node }: { readonly node: HTMLElement }) => node.matches(":hover");
const isAtPlace = (id: SectionId): id is AtPlace => id.startsWith("at:");
/** Wo man ein Zwischenteil selbst macht. */
const madeText = (recipe: RecipeDef) => {
  const place = benchFor(recipe);
  return place === null ? texts.where.madeByHand : texts.where.made.replace("{place}", placeText(place).name);
};
const sectionName = (id: SectionId) => (isAtPlace(id) ? placeText(id.slice(3)).name : texts.desk.sections[id]);
const sectionSign = (id: SectionId, color: typeof DULL | typeof IVORY, className = "sign") => (isAtPlace(id) ? art(drawWorkplace(id.slice(3)), `${className} place`) : art(drawSign(id, color), className));

/** In der Liste stehen die Rezepte nebeneinander. Die Pfeile gehen dorthin, wohin sie zeigen. */
const STEPS: Readonly<Record<string, Step>> = { ArrowDown: "down", ArrowUp: "up", ArrowRight: "right", ArrowLeft: "left" };

export interface CraftPage extends Page {
  /** Zeigt dieses Rezept, auch wenn es gerade gefiltert oder weggesucht ist. */
  reveal(id: RecipeId): void;
  /** Sagt unter dem Knopf, warum es gerade nicht geht. Wer schon weitergeblättert hat, hört nichts mehr davon. */
  refuse(id: RecipeId, reason: CommandFailure): void;
  /** Dasselbe, wenn es um ein Ding geht, das man schon hat oder mit der Hand machen wollte. */
  refuseWork(item: ItemId, reason: CommandFailure): void;
  /** Nur die Rezepte von diesem Werkplatz, rechts steht sein Ausbau. */
  revealStation(id: StationId): void;
}

/** So merkt sich der Zettel am Rand, worum es geht. */
const pinOf = (recipe: Listed | null) => recipe?.improves?.upgrade?.id ?? recipe?.id ?? null;

/** Craften auf der Holzplatte: oben die Werkplätze, links die Rezepte, in der Mitte das gewählte auf einem Zettel, rechts sein Werkplatz. */
export function createCraftPage(game: GameHandle, { tooltip, search, hotbar, memory, guide, news, locate, close, isShown }: PageTools): CraftPage {
  const { content } = game;
  const favourites = createFavourites();
  let sections: readonly ShadedSection[] = [];
  let selected: RecipeId | null = null;
  let before: RecipeId | null = null;
  let only: Filter | null = null;
  let amount: Amount = "one";
  let seen: readonly unknown[] = [];
  let arranged = "";
  let benches: Benches = benchesNow(game);
  let lastTap: { readonly recipe: RecipeId; readonly at: number } | null = null;

  const icon = (id: ItemId) => itemArt(content, id);

  /* ---- Was man schon hat, lässt sich vielleicht verbessern ---- */

  /** Nur gemerkt, wo jemand umgeschaltet hat. */
  const steps = new Map<RecipeId, Improving>();
  let offered = guide.unveiled().content as ReturnType<typeof withImprovements>;
  const learnWhatIsKnown = () => (offered = withImprovements(guide.unveiled().content, game.state, ownPlayer(game), steps));
  const asListed = (recipe: RecipeDef): Listed => offered.recipes.find(({ id }) => id === recipe.id) ?? recipe;
  const isForged = () => !(ownPlayer(game).skill?.byButton ?? false);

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
        if (isSecond) craft(asListed(recipe));
      });
      onRightClick(node, () => {
        select(recipe.id, false);
        craftMany(asListed(recipe));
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
      unknown.map((recipe) => {
        const shape = el("div", "shape", art(shadeOf(drawItem(itemDef(content, recipe.result.item))), "picture"), el("span", "", wayOf(recipe, content.stations)));
        shape.setAttribute("aria-label", `${texts.desk.shade}, ${wayOf(recipe, content.stations)}`);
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
    search.value = "";
    if (selected !== null) before = selected;
    arrange();
    list.scrollTop = 0;
    settle();
    // Bleibt dasselbe gewählt, zeichnet sonst niemand die Werkplätze neu.
    markPlaces();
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
  /** Womit der große Knopf es macht: mit der Hand, solange es einen Handgriff dafür gibt und der Schalter dafür an ist. */
  const isByHand = (recipe: Listed) => {
    const { byHand, byButton } = waysFor(content, ownPlayer(game), recipe);
    return byHand && (isForged() || !byButton);
  };
  const craft = (recipe: Listed, times = 1, isWorked = isByHand(recipe)) => {
    if (isWorked && isUnderWay(recipe, ownPlayer(game))) return close();
    // Auch wenn etwas fehlt: Die Spiellogik lehnt ab, und der Hinweis sagt, warum.
    for (let left = isWorked ? 1 : Math.max(1, times); left > 0; left--) game.dispatch(commandFor(recipe, isWorked));
  };
  /** Q: der andere Weg, wenn es zwei gibt. */
  const actOtherwise = () => {
    const recipe = chosen();
    if (recipe && !other.classList.contains("hidden")) craft(recipe, times(recipe, !isByHand(recipe)), !isByHand(recipe));
  };
  const craftMany = (recipe: Listed) => craft(recipe, Math.min(FIVE, timesFor(recipe, crafterOf(game))));
  /** Was Knopf und Taste tun. */
  function act(): void {
    const recipe = chosen();
    if (recipe) craft(recipe, times(recipe));
  }
  const chosen = (): Listed | null => {
    const recipe = selected === null ? undefined : rows.get(selected)?.recipe;
    return recipe ? asListed(recipe) : null;
  };

  /* ---- Die Werkplätze ---- */

  const fixed = (content.stations ?? []).map(({ id }) => id);
  const movable = [...new Set([WORKBENCH, ...content.items.flatMap((item) => (item.kind === "fixture" && item.bench ? [item.bench.station] : [])), ...fixed])];
  const places = (["hand", ...movable] as readonly PlaceId[]).map((id) => {
    const { name } = placeText(id);
    const level = el("span", "levels");
    const dot = createDot();
    const node = button("station", name, art(drawWorkplace(id), "picture"), el("strong", "", name), level, dot.node);
    onTap(node, () => show(only === `at:${id}` ? null : `at:${id}`));
    tooltip.attach(node, () => [el("strong", "", name), ...(standOfPlace(id) ? [el("p", "", standOfPlace(id))] : []), el("small", "", texts.desk.onlyPlace)], true);
    return { id, node, level, dot };
  });
  const placeRow = el("div", "stations", ...places.map(({ node }) => node));
  placeRow.setAttribute("role", "group");
  placeRow.setAttribute("aria-label", texts.desk.onlyPlace);
  /** Warum er gerade nicht gilt. */
  const standOfPlace = (id: PlaceId) => (id === "hand" || levelIn(benches, id) > 0 ? "" : benches.standing.has(id) ? texts.desk.bench.away : texts.desk.bench.missing);
  function markPlaces(): void {
    const recipe = chosen();
    const wanted = recipe ? (benchFor(recipe) ?? "hand") : null;
    for (const { id, node, level, dot } of places) {
      const near = id === "hand" ? 1 : levelIn(benches, id);
      const now = near || (benches.standing.get(id) ?? 0);
      const most = 1 + (benchDef(content, id)?.bench.upgrades.length ?? 0);
      // Was es noch nicht gibt, steht erst da, wenn man es hier aufbauen kann.
      node.classList.toggle("hidden", now === 0 && !fixed.includes(id));
      node.classList.toggle("far", near === 0);
      node.classList.toggle("wanted", id === wanted);
      node.setAttribute("aria-pressed", String(only === `at:${id}`));
      fill(level, [now, most], () => (most > 1 ? [pips(now, most)] : []));
      dot.show(id !== "hand" && canGrow(game, id, benches));
    }
    const at = only !== null && isAtPlace(only) ? only.slice(3) : recipe ? benchFor(recipe) : null;
    bench.show(at === "hand" ? null : at, benches);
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
  const pin = button("pin keyed", texts.desk.pin, art(drawSign("pin", INK), "sign off"), art(drawSign("pin", AMBER), "sign on"), pinLabel, el("kbd", "", texts.desk.keys.pin));
  onTap(pin, togglePin);
  const marks = el("div", "marks", star, pin);
  const facts = el("div", "values");
  const costs = el("ul", "costs");
  const makeLabel = el("span", "", texts.bag.make);
  const make = button("make", texts.bag.make, el("kbd", "", texts.desk.keys.craft), makeLabel);
  onTap(make, act);
  onRightClick(make, () => {
    const recipe = chosen();
    if (recipe) craftMany(recipe);
  });
  const otherLabel = el("span", "", texts.desk.smith.button);
  const other = button("make other keyed hidden", texts.desk.smith.button, el("kbd", "", texts.desk.keys.button), otherLabel);
  onTap(other, actOtherwise);
  const stepNodes = (["upgrade", "refine"] as const).map((id) => {
    const node = button("amount-of keyed", texts.desk.smith[id], texts.desk.smith[id]);
    onTap(node, () => takeStep(id));
    return { id, node };
  });
  const stepRow = el("div", "amounts-of hidden", el("kbd", "", texts.desk.keys.amount), ...stepNodes.map(({ node }) => node));
  stepRow.setAttribute("role", "group");
  stepRow.setAttribute("aria-label", texts.desk.smith.steps);
  function takeStep(step: Improving): void {
    if (selected === null) return;
    steps.set(selected, step);
    arrange();
    markPlaces();
    describe();
  }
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
  const told = el("div", "told", el("div", "about", portrait, el("div", "", title, words, amountLine)), facts, marks);
  const detail = el("div", "detail", told, el("div", "made-of", costs, el("div", "act", amountRow, stepRow, make, other, hint)));
  const bench = createBenchPane(game, guide, tooltip, isShown, (id) => page.reveal(id));
  const aside = el("div", "aside", bench.node, leftOver, others);
  const spots = createSpots(guide);

  /** Was sich für dieses Rezept gerade wählen lässt, und wie oft der Knopf craftet. */
  const possibleOf = (recipe: RecipeDef) => (viewOf(recipe, crafterOf(game)).status === "ready" ? timesFor(recipe, crafterOf(game)) : 1);
  /** Mit der Hand wird es immer nur eines. */
  const times = (recipe: Listed, isWorked = isByHand(recipe)) => (isWorked ? 1 : timesOf(amount, possibleOf(recipe)));
  function choose(next: Amount): void {
    amount = next;
    describe();
  }
  function nextAmount(): void {
    const recipe = chosen();
    if (!recipe) return;
    if (recipe.improves?.hasOther) return takeStep(recipe.improves.step === "upgrade" ? "refine" : "upgrade");
    if (!waysFor(content, ownPlayer(game), recipe).byButton) return;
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
    return recipe ? viewOf(recipe, crafterOf(game)).cost : [];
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
    const key = pinOf(chosen());
    memory.change({ pinned: memory.now().pinned === key ? null : key });
    describe();
  }

  /** Was man schon hat und nur einmal braucht: nur noch, woraus es ist. */
  const madeOf = (item: ItemId, need: number) => el("li", "", icon(item), el("div", "", el("strong", "", itemName(content, item))), el("b", "", String(need)));
  /** Fehlt etwas, steht darunter, wo es zuletzt lag, oder ein Klick führt zu seinem Rezept. Liegt genug da, woher es kommt. */
  const costOf = ({ item, need, have }: CostView, way: ItemId | null) => {
    const own = ownPlayer(game);
    const isShort = have < need;
    const line = el("small");
    const toSpot = isShort && way === item ? markButton(content, guide, item) : null;
    const made = isShort ? guide.recipeOf(item) : null;
    if (made) setText(line, madeText(made));
    else if (isShort) spots.add(item, line, toSpot);
    else setText(line, have > countOf(own.inventory, item) ? storedText(game, own, item) : "");
    const name = el("strong", "", itemName(content, item));
    const about = made ? button("leads", itemName(content, item), name, line) : el("div", "", name, line);
    if (made) onTap(about, () => page.reveal(made.id));
    return el("li", isShort ? "short" : "", icon(item), about, ...(toSpot ? [toSpot] : []), el("b", "", `${have}/${need}`));
  };

  /** Was dieses Rezept einen selbst kostet, siehe `pricedFor`. */
  const pricedOf = (recipe: Listed): Listed => (recipe.improves ? recipe : priced(recipe));
  const priced = (recipe: RecipeDef) => pricedFor(game).recipes.find(({ id }) => id === recipe.id) ?? recipe;
  const viewOf = (recipe: RecipeDef, player: PlayerState) => recipeView(content, pricedOf(recipe), player, benches);
  /** So oft geht es auf einmal. Ein geschenkter Preis gilt nur für das erste. */
  const timesFor = (recipe: RecipeDef, player: PlayerState) => (isSingle(content, recipe.result.item) || pricedOf(recipe) !== recipe ? 1 : timesFitting(content, ownPlayer(game), recipe, timesCraftable(recipe, player)));
  /** Woran es liegt, wenn man am falschen Ort steht oder dort noch etwas fehlt. Leer: Daran liegt es nicht. */
  const lackOf = (recipe: Pick<RecipeDef, "station" | "needs" | "level">) => {
    const lack = benchLack(content, recipe, benches);
    return lack === null ? "" : texts.desk[lack].replace("{bench}", placeText(benchFor(recipe) ?? "").name);
  };

  /** Was unter dem Knopf steht, weil jemand etwas craften wollte, das nicht geht. */
  let said: { readonly text: string; readonly stand: string } | null = null;
  let saidTimer = 0;
  /** Ändert sich daran etwas, stimmt die Antwort nicht mehr. */
  const standNow = () => JSON.stringify([selected, lackOf(chosen() ?? { station: "anywhere" }), chosenCost()]);
  function refuse(id: RecipeId, reason: CommandFailure): void {
    const recipe = chosen();
    if (recipe?.id !== id) return;
    const isOwned = viewOf(recipe, crafterOf(game)).status === "owned";
    const { busy, noWay } = texts.desk.smith;
    const why = !isByHand(recipe) ? null : reason === "wrongPlace" ? noWay : reason === "notReady" && game.state.players.some((player) => player.id !== game.localPlayer && player.handiwork) ? busy : null;
    say(isOwned ? texts.desk.oneIsEnough : lackOf(recipe) || (why ?? (reason === "noSpace" ? texts.pockets.noRoom : texts.notes[reason])));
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
  /** Wofür die knappste Zutat sonst noch gut wäre. Wer daran denkt, craftet vielleicht zuerst das andere. */
  function showOthers(recipe: RecipeDef, cost: readonly CostView[]): void {
    const player = crafterOf(game);
    const usable = cost
      .toSorted((a, b) => a.have / a.need - b.have / b.need)
      .map(({ item }) => ({ item, uses: offered.recipes.filter((another) => another.id !== recipe.id && another.cost.some((part) => part.item === item) && viewOf(another, player).status !== "owned").slice(0, OTHERS) }))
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

  function describe(): void {
    const recipe = chosen();
    detail.classList.toggle("hidden", !recipe);
    for (const node of [leftOver, others]) node.classList.toggle("hidden", !recipe);
    if (recipe) describeRecipe(recipe);
    trim(aside, [others, leftOver]);
    // Wird es eng, zählen die Werte. Was es ist, zeigt das Bild, und alles steht auch am Anhänger in der Tasche.
    trim(told, [words, ...facts.querySelectorAll<HTMLElement>(".special")]);
  }
  function describeRecipe(recipe: Listed): void {
    const { item } = recipe.result;
    const { improves } = recipe;
    const isSure = ownPlayer(game).skill?.fine.includes(item) ?? false;
    const held = improves?.piece ?? bestOf(content, game.state, ownPlayer(game), item)?.piece;
    const name = itemName(content, item);
    // Beim Verbessern steht da, wie es danach aussieht.
    const look = improves ? pieceAfter(improves, isSure) : undefined;
    introduce(`${recipe.id} ${worthOf(look)}`, () => itemArt(content, item, "picture", look), name, content.texts.items[item]?.description ?? "");
    const player = crafterOf(game);
    const own = ownPlayer(game);
    const view = viewOf(recipe, player);
    const { status } = view;
    const isOwned = status === "owned";
    const count = countOf(own.inventory, item);
    const { none, some, single } = texts.desk.have;
    setText(amountLine, held && pieceWords(held) ? pieceWords(held) : count === 0 ? (held ? texts.pockets.inChest : none) : isSingle(content, item) ? single : some.replace("{count}", String(count)));
    const values = improves ? factsOf(content, own, item, pieceAfter(improves, isSure), improves.piece) : factsOf(content, own, item, held);
    fill(facts, values, () => factNodes(values));

    const many = times(recipe);
    const cost = view.cost.map((part) => ({ ...part, need: part.need * many }));
    showCosts(cost, isOwned);

    const possible = possibleOf(recipe);
    const ways = waysFor(content, own, recipe);
    const choices = amountsFor(possible);
    amountRow.classList.toggle("hidden", choices.length === 1 || !ways.byButton);
    for (const { id, node } of amounts) {
      node.classList.toggle("hidden", !choices.includes(id));
      node.setAttribute("aria-pressed", String(choices.includes(amount) ? id === amount : id === "one"));
      setText(node, texts.desk.amounts[id].replace("{count}", String(timesOf("most", possible))));
    }
    detail.classList.toggle("improving", improves !== undefined);
    stepRow.classList.toggle("hidden", !improves?.hasOther);
    for (const { id, node } of stepNodes) node.setAttribute("aria-pressed", String(id === improves?.step));
    const isWorked = isByHand(recipe);
    const { smith } = texts.desk;
    const handLabel = improves ? smith[improves.step] : smith.forge;
    other.classList.toggle("hidden", isOwned || !ways.byHand || !ways.byButton);
    const byButton = times(recipe, false);
    setText(otherLabel, !isWorked ? smith.byHand : byButton > 1 ? smith.buttonMany.replace("{count}", String(byButton)) : smith.button);
    const label = !isOwned && (isWorked || improves) ? handLabel : isOwned ? (countOf(own.inventory, item) > 0 || Object.values(own.worn ?? {}).includes(item) ? texts.bag.owned : texts.bag.ownedInChest) : many > 1 ? texts.desk.makeMany.replace("{count}", String(many)) : texts.bag.make;
    // Sonst merkt man erst nach dem Drücken, dass es nicht in die Tasche passt.
    const isCramped = status === "ready" && !improves && hasNoRoom(recipe);
    offer(label, name, status === "ready" && !isCramped, isOwned ? "" : isCramped ? texts.pockets.noRoom : lackOf(recipe) || aboutWork(recipe, isWorked && !ways.byButton));
    other.classList.toggle("ready", make.classList.contains("ready"));
    other.setAttribute("aria-disabled", make.getAttribute("aria-disabled") ?? "false");
    other.setAttribute("aria-label", `${name}: ${otherLabel.textContent}`);

    const rest = status === "ready" && !isCramped ? cost.map(({ item: part, need, have }) => ({ part, left: have - need })) : [];
    fill(leftOver, rest, () => (rest.length === 0 ? [] : [partTitle(texts.desk.leftOver), el("div", "line", ...rest.map(({ part, left }) => piece(drawItem(itemDef(content, part)), `${left} ${itemName(content, part)}`)))]));
    showOthers(recipe, view.cost);

    const isFavourite = favourites.all().has(recipe.id);
    star.setAttribute("aria-pressed", String(isFavourite));
    const isPinned = memory.now().pinned === pinOf(recipe);
    pin.classList.toggle("hidden", isOwned || improves?.step === "refine");
    pin.setAttribute("aria-pressed", String(isPinned));
    pin.setAttribute("aria-label", isPinned ? texts.desk.unpin : texts.desk.pin);
    setText(pinLabel, isPinned ? texts.desk.unpin : texts.desk.pin);
    setText(starLabel, texts.desk.favourite);
    star.firstElementChild?.replaceChildren(art(isFavourite ? drawSign("favourites", AMBER) : drawSign("star", INK), "sign"));
  }

  /** Was man vor dem ersten Schlag wissen will. */
  const aboutWork = ({ improves, result }: Listed, isFirst: boolean) => {
    const { smith } = texts.desk;
    if (improves?.step === "refine") return smith.refineFree;
    return isFirst ? smith.first : ownPlayer(game).skill?.fine.includes(result.item) ? smith.fineKnown : "";
  };

  function select(id: RecipeId | null, isRevealed = true): void {
    if (id !== selected) amount = "one";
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
    markPlaces();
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

  /** Wohin ein Pfeil führt. Ist noch nichts gewählt, auf das Erste. */
  function beside(step: Step): RecipeId | null {
    const listed = sections.flatMap(({ recipes }) => recipes.flatMap(({ id }) => rows.get(id) ?? []));
    const at = listed.findIndex(({ recipe }) => recipe.id === selected);
    if (at < 0) return listed[0]?.recipe.id ?? null;
    const middles = listed.map(({ node }) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    });
    return listed[stepped(middles, at, step)]?.recipe.id ?? null;
  }

  /** Alles beisammen, nur passt es nicht in die Tasche. */
  const hasNoRoom = (recipe: Listed) => !recipe.improves && craftProblem(content, game.state, ownPlayer(game), recipe) === "noSpace";
  function mark(): void {
    const player = crafterOf(game);
    const liked = favourites.all();
    for (const [id, { recipe, node, star: sign }] of rows) {
      node.classList.toggle("ready", viewOf(asListed(recipe), player).status === "ready" && !hasNoRoom(asListed(recipe)));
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
    learnWhatIsKnown();
    mark();
    const player = crafterOf(game);
    const liked = favourites.all();
    const { veiled } = guide.unveiled();
    const shown = filtersOf(offered, player, benches, liked);
    // Ist die gezeigte Gruppe leer geworden, steht wieder alles da. Ein Werkplatz bleibt, auch wenn man dort noch nichts kennt.
    if (only && !isAtPlace(only) && !shown.includes(only)) only = null;
    strip.classList.toggle("hidden", shown.length === 0);
    const nodes: readonly Element[] = [...shown.map(filterOf), nextKey];
    if (nodes.length !== strip.childElementCount || nodes.some((node, index) => strip.children[index] !== node)) strip.replaceChildren(...nodes);
    for (const [id, node] of filters) node.setAttribute("aria-pressed", String(only === id));
    sections = withShades(content, sectionsOf(offered, player, benches, liked, search.value, only), veiled, search.value, only);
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

  const plate = el("div", "plate-of");
  const node = el("div", "page crafting", plate, el("div", "workspace", shelf, detail, aside));
  /** Mit den Tasten gewählt, sonst unter der Maus. */
  const pointed = (byKeys: boolean): ItemId | null => (byKeys ? chosen() : [...rows.values()].find(isUnder)?.recipe)?.result.item ?? null;

  const stops = [
    game.events.on("itemCrafted", ({ player, recipe }) => {
      if (isShown() && player === game.localPlayer && recipe === selected) replay(portrait, "made");
    }),
    game.events.on("itemUpgraded", ({ player, item }) => {
      if (isShown() && player === game.localPlayer && item === chosen()?.result.item) replay(portrait, "made");
    }),
  ];

  const page: CraftPage = {
    node,
    list,
    head: [placeRow],
    refuse,
    refuseWork(item, reason) {
      const recipe = chosen();
      if (recipe?.result.item === item) refuse(recipe.id, reason);
    },
    revealStation: (id) => show(`at:${id}`),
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
      steps.clear();
      amount = "one";
      portrait.classList.remove("made");
    },
    handleKey({ code, repeat }) {
      const move = MOVES[code];
      const step = STEPS[code];
      if (move || step) {
        arrange();
        select(move ? moved(sections, selected, move) : beside(step ?? "down"));
        return true;
      }
      if (code === "KeyU") {
        if (!repeat) bench.act();
        return true;
      }
      if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") {
        // Steht der Fokus auf einem Knopf außerhalb, drückt Enter diesen Knopf.
        if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
        if (!repeat) act();
        return true;
      }
      if (code === "KeyQ") {
        if (!repeat) actOtherwise();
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
    update(player: PlayerState, around: Benches) {
      const box = node.closest<HTMLElement>(".desk");
      if (box) layPlate(box, plate, game, player, locate);
      noteSeen();
      markNew();
      spots.refresh();
      // Solange man geht, ändert sich nur, wie weit es ist. Alles andere hängt an diesen Dingen.
      const now = [player.inventory, crafterOf(game).inventory, around, player.fighter?.equipment, player.fighter?.hand, memory.now().pinned, memory.now().found, guide.unveiled().content, game.state.progress.openedSluices, player.skill];
      if (now.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = now;
      benches = around;
      if (isFirst || !isHeld()) arrange();
      else {
        learnWhatIsKnown();
        mark();
      }
      markPlaces();
      describe();
      if (isFirst || !isHeld() || selected === null) settle();
      tooltip.refresh();
    },
    destroy() {
      for (const stop of stops) stop();
      bench.destroy();
      window.clearTimeout(saidTimer);
    },
  };
  return page;
}
