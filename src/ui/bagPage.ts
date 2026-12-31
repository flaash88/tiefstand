import type { GameHandle, ItemDef, ItemId, PlayerState, RecipeId, StationId } from "../contracts";
import { art } from "../art";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { isPresent } from "../core/objects";
import { almostReady, carriedGroups, isAtHand, lootToShow, sorted, SORTS, stepped, usesOf, type Almost, type Sort, type Step, type Use } from "./carried";
import { button, el, onRightClick, onTap, replay, setText, sizedArt } from "./dom";
import { createDot } from "./dot";
import { factsOf, hardnessOf } from "./facts";
import { gadgetView } from "./fight";
import type { News } from "./news";
import { NOTE_MS } from "./note";
import type { Page, PageTools } from "./page";
import { fits, placeOf, PLACES } from "./places";
import type { Group } from "./recipes";
import { createSpots, factNodes, fill, itemArt, lackText, markButton, partTitle, piece, trim } from "./sheet";
import { drawPlace, drawSign, drawWorkplace, shadeOf, type WearSlot } from "./signs";
import { costView, countOf, crafterOf, isSingle, itemDef, itemName, ownPlayer, recipeView } from "./views";

/** Immer dieselbe leere Liste, sonst sähe es in jedem Bild nach einer Änderung aus. */
const NONE: readonly StationId[] = [];
const DULL = [203, 178, 135] as const;
/** Der zweite Klick auf dasselbe Ding nimmt es in die Hand, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
const STEPS: Readonly<Record<string, Step>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };
const LEFT: readonly WearSlot[] = ["helmet", "jacket"];
const RIGHT: readonly WearSlot[] = ["air", "light"];
/** So viele Felder stehen in einer Reihe. */
const COLUMNS = 5;
/** Höchstens so viel ist „fast beisammen“, wenn unten Platz dafür ist. */
const ALMOST = 2;
/** Ab so vielen Stück zeigen Kästchen nichts mehr, was die Zahl nicht besser sagt. */
const MOST_PEGS = 10;
const SORT_KEY = "tiefstand.tasche.ordnung";

type Verb = keyof typeof texts.carried.use;
/** Was E mit einem Ding macht. `null`: Es liegt nur in der Tasche. */
const verbOf = (def: ItemDef): Verb | null => {
  if (def.kind === "food") return "eat";
  if (def.kind === "gadget") return "wear";
  if (def.kind === "tool") return def.miningPower === undefined ? null : "hold";
  return def.kind === "placeable" || def.kind === "fixture" || def.kind === "weapon" ? "hold" : null;
};

const placeName = (id: StationId) => (texts.desk.places as Readonly<Record<StationId, { readonly name: string }>>)[id]?.name ?? id;

/** Gehört zum Gerät, nicht zum Spielstand. */
function savedSort(): Sort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return SORTS.find((sort) => sort === saved) ?? "group";
  } catch {
    return "group";
  }
}

/** Führt zum Craften: zu einem Rezept oder zu einem Werkplatz. */
export interface ShowCraft {
  recipe(id: RecipeId): void;
  station(id: StationId): void;
}

const airBonusOf = (item: ItemDef) => (item.kind === "tool" ? (item.airBonusSeconds ?? 0) : 0);
const isCrowded = (list: HTMLElement) => list.scrollHeight > list.clientHeight + 1;

const useRow = (picture: HTMLElement, name: string, need: number | null, open?: () => void, stand = "") => {
  const parts = [picture, el("span", "", el("strong", "", name), ...(stand ? [el("small", "", stand)] : [])), el("b", "", need === null ? "" : `×${need}`)];
  if (!open) return el("div", "use", ...parts);
  const node = button("use", name, ...parts);
  node.tabIndex = -1;
  onTap(node, open);
  return node;
};

/** Die Tasche: links die Figur und alles, was man dabeihat, rechts das gewählte Ding und wofür man es braucht. */
export function createBagPage(game: GameHandle, { tooltip, hands, hotbar, memory, guide, news, search, close, isShown }: PageTools, showCraft: ShowCraft): Page {
  const { content } = game;
  let selected: ItemId | null = null;
  let shown: readonly ItemId[] = [];
  let seen: readonly unknown[] = [];
  let arranged = "";
  let inHarbor = false;
  let sort = savedSort();
  let lastTap: { readonly item: ItemId; readonly at: number } | null = null;

  const icon = (id: ItemId) => itemArt(content, id);
  const known = () => guide.unveiled().content;
  const stations = () => game.state.progress.stations ?? NONE;

  /* ---- Felder ---- */

  const cells = new Map(
    content.items.map(({ id, kind }) => {
      const count = el("span", "count");
      const number = el("kbd", "hidden");
      const dot = createDot();
      const node = button("cell", itemName(content, id), icon(id), count, number, dot.node);
      node.id = `ding-${id}`;
      node.tabIndex = -1;
      node.setAttribute("role", "option");
      onTap(node, () => {
        const now = performance.now();
        const isSecond = lastTap?.item === id && now - lastTap.at < DOUBLE_MS;
        lastTap = isSecond ? null : { item: id, at: now };
        select(id, false);
        if (isSecond) use();
      });
      onRightClick(node, () => {
        select(id, false);
        // Mit einem Bauteil in der Hand will man hinaus. Alles andere geht auch mit offener Tasche.
        if (kind !== "placeable" && kind !== "fixture") return use();
        if (!hands.isUsed(id)) hands.use(id);
        close();
      });
      hotbar.attachDrag(node, () => id);
      return [id, { node, count, number, dot }] as const;
    }),
  );

  /* ---- Die eigene Figur ---- */

  /** Was an diesem Platz steckt. Für Kopf, Schultern und Licht gibt es noch nichts. */
  const wornAt = (slot: WearSlot, { inventory }: PlayerState): ItemId | null => {
    if (slot !== "air") return null;
    return content.items.filter((item) => airBonusOf(item) > 0 && countOf(inventory, item.id) > 0).toSorted((a, b) => airBonusOf(b) - airBonusOf(a))[0]?.id ?? null;
  };
  const slots = [...LEFT, ...RIGHT].map((slot) => {
    const { name, empty } = texts.carried.wear[slot];
    const node = button("cell wear keyed", name);
    let item: ItemId | null = null;
    onTap(node, () => item !== null && select(item));
    tooltip.attach(node, () => [el("strong", "", name), el("p", "", item === null ? empty : itemName(content, item))]);
    const show = (next: ItemId | null) => {
      if (next === item && node.childElementCount > 0) return;
      item = next;
      node.replaceChildren(next === null ? sizedArt(drawPlace(slot), "picture") : icon(next));
      node.classList.toggle("free", next === null);
    };
    return { slot, show, node: el("div", "slot-of", node, el("small", "", name)) };
  });
  const flank = (side: readonly WearSlot[]) => el("div", "flank", ...slots.filter(({ slot }) => side.includes(slot)).map(({ node }) => node));
  const life = el("b");
  const air = el("b");
  const [figure] = art.drawPlayer("idle", { slot: Math.max(0, game.state.players.findIndex(({ id }) => id === game.localPlayer)), local: true });
  const who = el(
    "div",
    "who",
    flank(LEFT),
    el("div", "stand", ...(figure ? [sizedArt(figure, "me")] : []), el("div", "ground")),
    flank(RIGHT),
    el("div", "numbers-of", el("span", "", life, ` ${texts.carried.life}`), el("span", "", air, ` ${texts.carried.air}`)),
  );

  /* ---- Ordnen ---- */

  const sorts = SORTS.map((id) => {
    const node = button("sort keyed", texts.carried.sorts[id], texts.carried.sorts[id]);
    onTap(node, () => sortBy(id));
    return { id, node };
  });
  const sortRow = el("div", "sorting", el("kbd", "", texts.carried.sortKey), ...sorts.map(({ node }) => node));
  sortRow.setAttribute("role", "group");
  sortRow.setAttribute("aria-label", texts.carried.sort);
  const markSort = () => {
    for (const { id, node } of sorts) node.setAttribute("aria-pressed", String(id === sort));
  };
  markSort();
  function sortBy(next: Sort): void {
    sort = next;
    try {
      localStorage.setItem(SORT_KEY, next);
    } catch {}
    markSort();
    rearrange(true);
  }

  /** `all`: alles in einer Reihe, wenn nicht nach Gruppen geordnet ist. */
  type Pack = Group | "all";
  const packs = new Map<Pack, { readonly node: HTMLElement; readonly grid: HTMLElement }>();
  const packOf = (id: Pack) => {
    const made = packs.get(id);
    if (made) return made;
    const grid = el("div", "cells");
    const name = id === "all" ? texts.carried.title : texts.desk.sections[id];
    const node = el("div", "pack", ...(id === "all" ? [] : [el("h2", "", sizedArt(drawSign(id, DULL), "sign"), name)]), grid);
    node.setAttribute("role", "group");
    node.setAttribute("aria-label", name);
    const pack = { node, grid };
    packs.set(id, pack);
    return pack;
  };
  const list = el("div", "list things");
  list.id = "dinge";
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", texts.carried.title);
  const nothing = el("p", "nothing");

  /** Stellt die Felder zusammen. Gesucht wird immer nach Gruppen. */
  function arrange(): void {
    const player = ownPlayer(game);
    const query = search.value;
    const isSearching = query.trim() !== "";
    const wanted: readonly { readonly id: Pack; readonly items: readonly ItemId[] }[] =
      sort === "group" || isSearching ? carriedGroups(content, player, query) : [{ id: "all" as const, items: sorted(content, player, sort, memory.now().owned) }].filter(({ items }) => items.length > 0);
    shown = wanted.flatMap(({ items }) => items);
    const next = JSON.stringify([wanted, isSearching]);
    if (next === arranged) return;
    arranged = next;
    const { scrollTop } = list;
    for (const { id, items } of wanted) {
      const { grid } = packOf(id);
      grid.style.setProperty("--columns", String(id === "all" ? COLUMNS : Math.min(COLUMNS, items.length)));
      grid.replaceChildren(...items.flatMap((item) => cells.get(item)?.node ?? []));
    }
    setText(nothing, isSearching ? texts.carried.nothing : texts.bag.nothingCarried);
    list.replaceChildren(...wanted.map(({ id }) => packOf(id).node), ...(shown.length === 0 ? [nothing] : []));
    list.scrollTop = scrollTop;
  }

  /* ---- Fast beisammen ---- */

  const soon = el("div", "soon hidden");
  const almostRow = ({ kind, id, missing, need, have }: Almost) => {
    const item = kind === "recipe" ? content.recipes.find((recipe) => recipe.id === id)?.result.item : undefined;
    const name = item ? itemName(content, item) : placeName(id);
    const pegs = need > MOST_PEGS ? el("b", "", `${have}/${need}`) : el("div", "pegs", ...Array.from({ length: need }, (_, index) => el("i", index < have ? "on" : "")));
    const node = button("use", name, item ? icon(item) : sizedArt(drawWorkplace(id), "picture"), el("span", "", el("strong", "", name), el("small", "", lackText(content, missing))), pegs);
    onTap(node, () => (kind === "recipe" ? showCraft.recipe(id) : showCraft.station(id)));
    return node;
  };
  /** Steht nur da, solange unten Platz bleibt. Was man dabeihat, geht vor. */
  function showAlmost(): void {
    const near = search.value.trim() ? [] : almostReady(known(), crafterOf(game), stations()).slice(0, ALMOST);
    fill(soon, near, () => (near.length === 0 ? [] : [partTitle(texts.carried.almost), ...near.map(almostRow)]));
    if (!isShown()) return;
    const rows = [...soon.querySelectorAll(".use")];
    for (const row of rows) row.classList.remove("hidden");
    for (const row of rows.toReversed()) if (isCrowded(list)) row.classList.add("hidden");
    soon.classList.toggle("hidden", rows.every((row) => row.classList.contains("hidden")));
  }

  /** Gewählt ist immer etwas, das zu sehen ist. Ist das Letzte davon weg, rückt das Nächste nach. */
  function settle(before: readonly ItemId[], isRevealed: boolean): void {
    // Wer nur zusieht oder weiterblättert, dem rutscht die Liste nicht weg.
    if (selected !== null && shown.includes(selected)) {
      const wasGuess = isGuess;
      select(selected, isRevealed);
      isGuess = wasGuess;
      return;
    }
    const at = selected === null ? 0 : Math.max(0, before.indexOf(selected));
    select(shown[Math.min(at, shown.length - 1)] ?? null, isRevealed || !list.matches(":hover"));
  }
  const rearrange = (isRevealed: boolean) => {
    const before = shown;
    arrange();
    settle(before, isRevealed);
    showAlmost();
  };

  /* ---- Das gewählte Ding ---- */

  const portrait = el("div", "portrait");
  const title = el("strong", "name");
  const words = el("p");
  const amount = el("p", "amount");
  const useLabel = el("span");
  const useButton = button("make", "", el("kbd", "", texts.desk.keys.use), useLabel);
  onTap(useButton, use);
  const hint = el("p", "hint");
  const keys = el("span", "numbers");
  const act = el("div", "act", useButton, hint);
  const facts = el("div", "values");
  const place = el("small");
  const found = el("div", "found");
  const spots = createSpots(guide, guide.way);
  const hardness = el("div", "hardness");
  const others = el("div", "used-for");
  const way = el("div", "way", keys, el("span", "", texts.carried.places));
  const off = el("div", "way", el("kbd", "", texts.carried.takeOffKey), el("span", "", texts.carried.takeOff));
  const uses = el("div", "uses");
  const nextKey = el("kbd", "", texts.desk.keys.next);
  const usedFor = el("div", "used-for", partTitle(texts.carried.usedFor, nextKey), uses);
  const detail = el("div", "detail", el("div", "about", portrait, el("div", "", title, words, amount)), facts, found, hardness, usedFor, others, act, way, off);

  let said: { readonly item: ItemId; readonly text: string } | null = null;
  let saidTimer = 0;
  function use(): void {
    if (selected === null) return;
    const answer = hands.use(selected);
    window.clearTimeout(saidTimer);
    said = answer === null ? null : { item: selected, text: answer };
    describe();
    if (!said) return;
    replay(hint, "nod");
    saidTimer = window.setTimeout(() => {
      said = null;
      hint.classList.remove("nod");
      describe();
    }, NOTE_MS);
  }

  /** Was unter dem Namen steht: ob es gleich geht oder was noch fehlt. */
  const standOf = ({ status, missing }: Use) =>
    status !== "missingItems" ? texts.carried.uses[status] : lackText(content, missing);
  /** Schleusen, die noch auf ihre Teile warten. Was man noch nicht sehen kann, steht auch hier nicht. */
  const sluicesFor = (id: ItemId) =>
    content.map.objects.flatMap((object) => {
      if (object.kind !== "sluice" || !isPresent(game.state, object) || game.state.progress.repairedSluices.includes(object.id)) return [];
      const need = object.repairCost.find(({ item }) => item === id)?.count;
      return need === undefined ? [] : [need];
    });

  /** Wo es herkommt. Nur bei Stoffen, alles andere macht man selbst. */
  function showOrigin(id: ItemId, isMaterial: boolean): void {
    const hasSpot = guide.hasSpot(id);
    const isShownHere = isMaterial && guide.way(id) !== "";
    fill(found, isShownHere ? [id, hasSpot] : null, () => {
      spots.clear();
      if (!isShownHere) return [];
      const mark = hasSpot ? markButton(content, guide, id) : null;
      spots.add(id, place, mark);
      return [sizedArt(drawSign("search", DULL), "sign"), el("span", "", el("strong", "", texts.carried[hasSpot ? "found" : "comesFrom"]), place), ...(mark ? [mark] : [])];
    });
    spots.refresh();
  }
  /** Was die Hacke aus dem Fels holt, und dass es noch eine bessere gibt. */
  function showHardness(def: ItemDef): void {
    const power = def.kind === "tool" ? def.miningPower : undefined;
    fill(hardness, power ?? null, () => {
      if (power === undefined) return [];
      const { manages, tooHard } = hardnessOf(content, power);
      const { isKnown } = guide.unveiled();
      const line = (label: string, items: readonly ItemId[]) => (items.length === 0 ? [] : [partTitle(label), el("div", "line", ...items.map((item) => piece(drawItem(itemDef(content, item)), itemName(content, item))))]);
      const { name, about } = texts.carried.nextPick;
      return [
        ...line(texts.carried.manages, manages.filter(isKnown)),
        ...line(texts.carried.tooHard, tooHard.filter(isKnown)),
        partTitle(texts.carried.improve),
        el("div", "grade", el("span", "", el("strong", "", name), el("small", "", about)), el("div", "shape", sizedArt(shadeOf(drawItem(def)), "picture"))),
      ];
    });
  }
  /** Bei Waffen stehen die anderen da, sonst das Rezept für mehr davon. */
  function showOthers(id: ItemId, def: ItemDef): void {
    const { recipes } = known();
    const player = crafterOf(game);
    const rowOf = (item: ItemId) => {
      const recipe = recipes.find(({ result }) => result.item === item);
      const isCarried = countOf(player.inventory, item) > 0;
      if (!recipe) return [];
      const view = recipeView(content, recipe, player, inHarbor, stations());
      const missing = view.cost.filter(({ need, have }) => have < need);
      const stand = def.kind === "weapon" && isCarried ? texts.carried.owned : view.status === "missingItems" ? lackText(content, missing) : view.status === "owned" ? texts.carried.uses.owned : texts.carried.uses[view.status];
      return [{ item, recipe: recipe.id, cost: recipe.cost, isCarried, stand, isReady: view.status === "ready" }];
    };
    const isWeapon = def.kind === "weapon";
    const wanted = isWeapon ? content.items.filter((item) => item.kind === "weapon" && item.id !== id).flatMap((item) => rowOf(item.id)) : isSingle(content, id) || def.kind === "material" ? [] : rowOf(id);
    fill(others, [id, wanted], () =>
      wanted.length === 0
        ? []
        : [
            partTitle(texts.carried[isWeapon ? "others" : "more"]),
            ...wanted.map(({ item, recipe, cost, isCarried, stand, isReady }) => {
              const name = isWeapon ? itemName(content, item) : texts.carried.moreFrom.replace("{list}", cost.map((part) => `${part.count} ${itemName(content, part.item)}`).join(", "));
              const row = useRow(icon(item), name, null, () => (isWeapon && isCarried ? select(item) : showCraft.recipe(recipe)), stand);
              row.classList.toggle("at-hand", isReady);
              return row;
            }),
          ],
    );
  }

  function describe(): void {
    detail.classList.toggle("hidden", selected === null);
    if (selected === null) return;
    describeThing(selected);
    trim(detail, [others]);
  }
  function describeThing(id: ItemId): void {
    const player = ownPlayer(game);
    const def = itemDef(content, id);
    if (detail.dataset.shown !== id) {
      detail.dataset.shown = id;
      portrait.replaceChildren(icon(id));
      setText(title, itemName(content, id));
      setText(words, content.texts.items[id]?.description ?? "");
      detail.scrollTop = 0;
    }
    const isUsed = hands.isUsed(id);
    const isWorn = def.kind === "gadget" && isUsed;
    const isAlone = isSingle(content, id);
    // Das Werkzeug lässt sich nicht weglegen. Ist es schon in der Hand, gibt es nichts zu drücken.
    const isHeldTool = def.kind === "tool" && isUsed;
    const level = gadgetView(content, player, id);
    const inside = level ? (level.full > 0 ? texts.carried.level.replace("{full}", String(level.full)).replace("{total}", String(level.total)) : texts.carried.levelEmpty) : "";
    setText(amount, isAlone ? [isWorn ? texts.carried.worn : isHeldTool ? texts.carried.held : "", inside].filter(Boolean).join(" ") : texts.carried.count.replace("{count}", String(countOf(player.inventory, id))));

    const verb = verbOf(def);
    act.classList.toggle("hidden", verb === null && def.kind !== "tool");
    useButton.classList.toggle("hidden", verb === null || isWorn);
    if (verb) {
      const label = isHeldTool ? texts.carried.alreadyHeld : texts.carried.use[verb === "hold" && isUsed ? "putAway" : verb];
      setText(useLabel, label);
      useButton.setAttribute("aria-label", `${itemName(content, id)}: ${label}`);
      useButton.classList.toggle("ready", !isHeldTool);
      useButton.setAttribute("aria-disabled", String(isHeldTool));
    }
    const values = factsOf(content, player, id);
    fill(facts, values, () => factNodes(values));
    showOrigin(id, def.kind === "material");
    showHardness(def);
    showOthers(id, def);
    const isAnswer = said?.item === id;
    setText(hint, isAnswer ? (said?.text ?? "") : def.kind === "placeable" || def.kind === "fixture" ? texts.carried.build : def.kind === "tool" && verb === null ? texts.desk.tool : "");
    hint.classList.toggle("answer", isAnswer);
    hint.classList.toggle("hidden", !hint.textContent);

    const places = Array.from({ length: PLACES }, (_, index) => index).filter((index) => index > 0 && fits(content, id, index));
    const at = placeOf(content, player, id);
    way.classList.toggle("hidden", places.length === 0);
    const numbers = places.map((index) => `${index + 1}${index === at ? "*" : ""}`).join();
    if (keys.dataset.shown !== numbers) {
      keys.dataset.shown = numbers;
      keys.replaceChildren(...places.map((index) => el("kbd", index === at ? "here" : "", String(index + 1))));
    }
    off.classList.toggle("hidden", !(player.hotbar?.places.includes(id) ?? false));

    const asked = usesOf(known(), id, crafterOf(game), inHarbor, stations());
    const sluices = sluicesFor(id);
    const missingPlaces = (content.stations ?? []).flatMap(({ id: station, cost }) => {
      const need = cost.find(({ item }) => item === id)?.count;
      if (need === undefined || stations().includes(station)) return [];
      const missing = costView(cost, crafterOf(game)).filter((part) => part.have < part.need);
      return [{ station, need, missing }];
    });
    usedFor.classList.toggle("hidden", asked.length + sluices.length + missingPlaces.length === 0);
    const wanted = JSON.stringify([id, sluices, missingPlaces, asked, inHarbor]);
    if (uses.dataset.shown === wanted) return;
    uses.dataset.shown = wanted;
    // Zur Schleuse führt kein Rezept, dort gibt es nichts zu drücken.
    nextKey.classList.toggle("hidden", asked.length + missingPlaces.length === 0);
    uses.replaceChildren(
      ...sluices.map((need) => useRow(icon(id), texts.carried.sluice, need)),
      ...asked.map((entry) => {
        const { recipe, need } = entry;
        const row = useRow(icon(recipe.result.item), itemName(content, recipe.result.item), need, () => showCraft.recipe(recipe.id), standOf(entry));
        row.classList.toggle("at-hand", isAtHand(entry));
        return row;
      }),
      ...missingPlaces.map(({ station, need, missing }) => {
        const stand = missing.length > 0 ? lackText(content, missing) : texts.desk[inHarbor ? "payable" : "payableAtHome"];
        const row = useRow(sizedArt(drawWorkplace(station), "picture"), placeName(station), need, () => showCraft.station(station), stand);
        row.classList.toggle("at-hand", missing.length === 0);
        return row;
      }),
    );
  }

  function select(id: ItemId | null, isRevealed = true): void {
    if (said && said.item !== id) said = null;
    selected = id;
    isGuess = false;
    for (const [item, { node }] of cells) {
      node.classList.toggle("selected", item === id);
      node.setAttribute("aria-selected", String(item === id));
    }
    for (const reader of [list, search]) {
      if (id === null) reader.removeAttribute("aria-activedescendant");
      else reader.setAttribute("aria-activedescendant", `ding-${id}`);
    }
    describe();
    if (!isRevealed || id === null) return;
    const cell = cells.get(id)?.node;
    // Erst die Überschrift, dann das Feld: Passt beides nicht zugleich ins Bild, zählt das Feld.
    cell?.parentElement?.previousElementSibling?.scrollIntoView({ block: "nearest" });
    cell?.scrollIntoView({ block: "nearest" });
  }

  const node = el("div", "page carrying", el("div", "workspace", el("div", "shelf", who, sortRow, list, soon), detail));

  /** Beim Tippen huscht mancher Treffer nur durch. Angesehen ist er erst, wenn man das Suchfeld verlässt oder selbst wählt.
   * Ein Druck in die Liste ist noch keins von beiden: Was er wählt, steht erst beim Loslassen fest. */
  let isGuess = false;
  const noteSeen = () => {
    if (selected === null || !news().items.has(selected) || !isShown() || (isGuess && (document.activeElement === search || list.matches(":active")))) return;
    memory.change({ items: [...memory.now().items, selected] });
  };

  let marked: News["items"] | null = null;
  function markNew(): void {
    const { items } = news();
    if (items === marked) return;
    marked = items;
    for (const [id, { node: cell, dot }] of cells) {
      const isNew = items.has(id);
      dot.show(isNew);
      const name = itemName(content, id);
      cell.setAttribute("aria-label", isNew ? `${name}, ${texts.desk.isNew}` : name);
    }
  }

  return {
    node,
    list,
    open() {
      seen = [];
      said = null;
    },
    searched() {
      if (!search.value.trim()) return rearrange(true);
      arrange();
      // Beim Tippen ist immer der erste Treffer gewählt.
      select(shown[0] ?? null);
      isGuess = true;
      showAlmost();
    },
    pointed: (byKeys) => (byKeys ? undefined : shown.find((id) => cells.get(id)?.node.matches(":hover"))) ?? selected,
    handleKey({ code, repeat }) {
      const step = STEPS[code];
      if (step) {
        const middles = shown.map((id) => {
          const { left, top, width, height } = cells.get(id)?.node.getBoundingClientRect() ?? new DOMRect();
          return { x: left + width / 2, y: top + height / 2 };
        });
        select(shown[stepped(middles, selected === null ? -1 : shown.indexOf(selected), step)] ?? null);
        return true;
      }
      if (code === "KeyO") {
        if (!repeat) sortBy(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length] ?? "group");
        return true;
      }
      if (code === "KeyK") {
        if (!repeat && selected !== null && itemDef(content, selected).kind === "material" && guide.hasSpot(selected)) guide.toggle(selected);
        return true;
      }
      if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") {
        // Steht der Fokus auf einem Knopf außerhalb, drückt Enter diesen Knopf.
        if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
        if (!repeat) use();
        return true;
      }
      return false;
    },
    update(player: PlayerState, isInHarbor: boolean) {
      inHarbor = isInHarbor;
      // Frische Beute liegt beim Öffnen schon vorn, samt dem, was man daraus gleich bauen kann.
      if (seen.length === 0) {
        const fresh = new Set([...news().items].filter((id) => countOf(player.inventory, id) > 0));
        selected = lootToShow(known(), fresh, crafterOf(game), inHarbor, stations()) ?? selected;
      }
      noteSeen();
      markNew();
      spots.refresh();
      const { progress } = game.state;
      life.parentElement?.classList.toggle("hidden", !player.fighter);
      setText(life, String(Math.ceil(player.fighter?.health ?? 0)));
      setText(air, texts.facts.units.seconds.replace("{count}", String(Math.round(player.maxAirSeconds))));
      const now = [player.inventory, crafterOf(game).inventory, known(), memory.now().found, inHarbor, progress.stations, progress.crafted, player.selectedPlaceable, player.hotbar, player.fighter?.equipment, player.fighter?.hand, player.fighter?.charges, progress.repairedSluices, progress.openedSluices];
      if (now.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = now;
      for (const [id, { node: cell, count, number }] of cells) {
        const index = placeOf(content, player, id);
        setText(count, isSingle(content, id) ? "" : String(countOf(player.inventory, id)));
        setText(number, index === null ? "" : String(index + 1));
        number.classList.toggle("hidden", index === null);
        cell.classList.toggle("in-hand", itemDef(content, id).kind !== "gadget" && hands.isUsed(id));
      }
      for (const { slot, show } of slots) show(wornAt(slot, player));
      rearrange(isFirst);
      if (isShown()) tooltip.refresh();
    },
    destroy: () => window.clearTimeout(saidTimer),
  };
}
