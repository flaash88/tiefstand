import type { GameHandle, ItemDef, ItemId, PlayerState, RecipeId } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { isPresent } from "../core/objects";
import { carriedGroups, isAtHand, lootToShow, stepped, usesOf, type Step, type Use } from "./carried";
import { button, el, onRightClick, onTap, replay, setText, sizedArt } from "./dom";
import { createDot } from "./dot";
import { gadgetView } from "./fight";
import type { News } from "./news";
import { NOTE_MS } from "./note";
import type { Page, PageTools } from "./page";
import { fits, placeOf, PLACES } from "./places";
import type { Group } from "./recipes";
import { drawPlace, drawSign } from "./signs";
import { countOf, crafterOf, isSingle, itemDef, itemName, ownPlayer, pricedFor } from "./views";

const DULL = [203, 178, 135] as const;
/** Der zweite Klick auf dasselbe Ding nimmt es in die Hand, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
const STEPS: Readonly<Record<string, Step>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };
const WEAR = ["helmet", "jacket"] as const;
/** Diese beiden Gruppen sind klein und teilen sich die erste Reihe. */
const HALVES: readonly Group[] = ["tool", "clothing"];

type Verb = keyof typeof texts.carried.use;
/** Was E mit einem Ding macht. `null`: Es liegt nur in der Tasche. */
const verbOf = (def: ItemDef): Verb | null => {
  if (def.kind === "food") return "eat";
  if (def.kind === "gadget") return "wear";
  if (def.kind === "tool") return def.miningPower === undefined ? null : "hold";
  return def.kind === "placeable" || def.kind === "fixture" || def.kind === "weapon" ? "hold" : null;
};

/** Die Tasche: links alles, was man dabeihat, rechts das gewählte Ding und wofür man es braucht. */
export function createBagPage(game: GameHandle, { tooltip, hands, hotbar, memory, news, search, close, isShown }: PageTools, showRecipe: (id: RecipeId) => void): Page {
  const { content } = game;
  let selected: ItemId | null = null;
  let shown: readonly ItemId[] = [];
  let seen: readonly unknown[] = [];
  let arranged = "";
  let inHarbor = false;
  let lastTap: { readonly item: ItemId; readonly at: number } | null = null;

  const icon = (id: ItemId) => sizedArt(drawItem(itemDef(content, id)), "picture");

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
  const wear = WEAR.map((place) => {
    const { name, empty } = texts.carried.wear[place];
    const node = el("div", "cell wear", sizedArt(drawPlace(place), "picture"));
    node.setAttribute("aria-label", name);
    tooltip.attach(node, () => [el("strong", "", name), el("p", "", empty)]);
    return node;
  });

  const grids = new Map<Group, HTMLElement>();
  const gridOf = (group: Group) => {
    const known = grids.get(group);
    if (known) return known;
    const grid = el("div", "cells");
    grids.set(group, grid);
    return grid;
  };
  const headed = new Map<Group, HTMLElement>();
  const sectionOf = (group: Group) => {
    const known = headed.get(group);
    if (known) return known;
    const name = texts.desk.sections[group];
    const node = el("div", HALVES.includes(group) ? "kind half" : "kind", el("h2", "", sizedArt(drawSign(group, DULL), "sign"), name), gridOf(group));
    node.setAttribute("role", "group");
    node.setAttribute("aria-label", name);
    headed.set(group, node);
    return node;
  };
  const list = el("div", "list things");
  list.id = "dinge";
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", texts.carried.title);
  const nothing = el("p", "nothing");

  /** Stellt die Felder zusammen. Wer nichts sucht, sieht auch die Plätze für das, was man anzieht. */
  function arrange(): void {
    const player = ownPlayer(game);
    const isSearching = search.value.trim() !== "";
    const groups = carriedGroups(content, player, search.value);
    const itemsOf = (group: Group) => groups.find(({ id }) => id === group)?.items ?? [];
    const order: readonly Group[] = [...HALVES, ...groups.map(({ id }) => id).filter((id) => !HALVES.includes(id))].filter((id) => (id === "clothing" && !isSearching) || itemsOf(id).length > 0);
    shown = order.flatMap(itemsOf);
    const next = JSON.stringify([order.map((id) => [id, itemsOf(id)]), isSearching]);
    if (next === arranged) return;
    arranged = next;
    const { scrollTop } = list;
    for (const id of order) gridOf(id).replaceChildren(...(id === "clothing" && !isSearching ? wear : []), ...itemsOf(id).flatMap((item) => cells.get(item)?.node ?? []));
    setText(nothing, isSearching ? texts.carried.nothing : texts.bag.nothingCarried);
    list.replaceChildren(...order.map(sectionOf), ...(shown.length === 0 ? [nothing] : []));
    list.scrollTop = scrollTop;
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
  const way = el("div", "way", keys, el("span", "", texts.carried.places));
  const off = el("div", "way", el("kbd", "", texts.carried.takeOffKey), el("span", "", texts.carried.takeOff));
  const uses = el("div", "uses");
  const nextKey = el("kbd", "", texts.desk.keys.next);
  const usedForTitle = el("h2", "", texts.carried.usedFor, nextKey);
  const usedFor = el("div", "used-for", usedForTitle, uses);
  const detail = el("div", "detail", el("div", "about", portrait, el("div", "", title, words, amount)), act, way, off, usedFor);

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
    status !== "missingItems" ? texts.carried.uses[status] : texts.carried.uses.missing.replace("{list}", missing.map(({ item, need, have }) => `${need - have} ${itemName(content, item)}`).join(", "));
  const useRow = (picture: ItemId, name: string, need: number, open?: () => void, stand = "") => {
    const parts = [icon(picture), el("span", "", el("strong", "", name), ...(stand ? [el("small", "", stand)] : [])), el("b", "", `×${need}`)];
    if (!open) return el("div", "use", ...parts);
    const node = button("use", name, ...parts);
    node.tabIndex = -1;
    onTap(node, open);
    return node;
  };
  /** Schleusen, die noch auf ihre Teile warten. Was man noch nicht sehen kann, steht auch hier nicht. */
  const sluicesFor = (id: ItemId) =>
    content.map.objects.flatMap((object) => {
      if (object.kind !== "sluice" || !isPresent(game.state, object) || game.state.progress.repairedSluices.includes(object.id)) return [];
      const need = object.repairCost.find(({ item }) => item === id)?.count;
      return need === undefined ? [] : [need];
    });

  function describe(): void {
    detail.classList.toggle("hidden", selected === null);
    if (selected === null) return;
    const id = selected;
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
    useButton.classList.toggle("hidden", verb === null || isWorn || isHeldTool);
    if (verb) {
      const label = texts.carried.use[verb === "hold" && isUsed ? "putAway" : verb];
      setText(useLabel, label);
      useButton.setAttribute("aria-label", `${itemName(content, id)}: ${label}`);
      useButton.classList.toggle("ready", true);
    }
    const isAnswer = said?.item === id;
    setText(hint, isAnswer ? (said?.text ?? "") : def.kind === "placeable" || def.kind === "fixture" ? texts.carried.build : def.kind === "tool" && verb === null ? texts.desk.tool : "");
    hint.classList.toggle("answer", isAnswer);
    hint.classList.toggle("hidden", !hint.textContent && def.kind === "tool");

    const places = Array.from({ length: PLACES }, (_, place) => place).filter((place) => place > 0 && fits(content, id, place));
    const at = placeOf(content, player, id);
    way.classList.toggle("hidden", places.length === 0);
    const numbers = places.map((place) => `${place + 1}${place === at ? "*" : ""}`).join();
    if (keys.dataset.shown !== numbers) {
      keys.dataset.shown = numbers;
      keys.replaceChildren(...places.map((place) => el("kbd", place === at ? "here" : "", String(place + 1))));
    }
    off.classList.toggle("hidden", !(player.hotbar?.places.includes(id) ?? false));

    const found = usesOf(pricedFor(game), id, crafterOf(game), inHarbor, game.state.progress.stations);
    const sluices = sluicesFor(id);
    usedFor.classList.toggle("hidden", found.length + sluices.length === 0);
    const wanted = JSON.stringify([id, sluices, found]);
    if (uses.dataset.shown === wanted) return;
    uses.dataset.shown = wanted;
    // Zur Schleuse führt kein Rezept, dort gibt es nichts zu drücken.
    nextKey.classList.toggle("hidden", found.length === 0);
    uses.replaceChildren(
      ...sluices.map((need) => useRow(id, texts.carried.sluice, need)),
      ...found.map((entry) => {
        const { recipe, need } = entry;
        const row = useRow(recipe.result.item, itemName(content, recipe.result.item), need, () => showRecipe(recipe.id), standOf(entry));
        row.classList.toggle("at-hand", isAtHand(entry));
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

  const node = el("div", "page", el("div", "workspace", el("div", "shelf", list), detail));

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
    },
    pointed: (byKeys) => (byKeys ? undefined : shown.find((id) => cells.get(id)?.node.matches(":hover"))) ?? selected,
    handleKey({ code, repeat }) {
      const step = STEPS[code];
      if (step) {
        const spots = shown.map((id) => {
          const { left, top, width, height } = cells.get(id)?.node.getBoundingClientRect() ?? new DOMRect();
          return { x: left + width / 2, y: top + height / 2 };
        });
        select(shown[stepped(spots, selected === null ? -1 : shown.indexOf(selected), step)] ?? null);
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
        selected = lootToShow(pricedFor(game), fresh, crafterOf(game), inHarbor, game.state.progress.stations) ?? selected;
      }
      noteSeen();
      markNew();
      const { progress } = game.state;
      const now = [player.inventory, crafterOf(game).inventory, inHarbor, progress.stations, progress.crafted, player.selectedPlaceable, player.hotbar, player.fighter?.equipment, player.fighter?.hand, player.fighter?.charges, progress.repairedSluices, progress.openedSluices];
      if (now.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = now;
      for (const [id, { node: cell, count, number }] of cells) {
        const place = placeOf(content, player, id);
        setText(count, isSingle(content, id) ? "" : String(countOf(player.inventory, id)));
        setText(number, place === null ? "" : String(place + 1));
        number.classList.toggle("hidden", place === null);
        cell.classList.toggle("in-hand", itemDef(content, id).kind !== "gadget" && hands.isUsed(id));
      }
      rearrange(isFirst);
      if (isShown()) tooltip.refresh();
    },
    destroy: () => window.clearTimeout(saidTimer),
  };
}
