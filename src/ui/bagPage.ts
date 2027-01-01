import type { GameHandle, ItemId, PlayerState, StationId } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { benchesNow, type Benches } from "./benches";
import { effectsOf, slotOf, wornAt } from "../core/clothes";
import { almostReady, lootToShow, type Almost } from "./carried";
import { BESIDE, drawCloth, FIGURE, heightOf, NICHE, PITCH, rowsFor, TOP, widthOf } from "./cloth";
import { button, el, onTap, setText, sizedArt } from "./dom";
import type { Page, PageTools } from "./page";
import { placeOf } from "./places";
import { createCursor, createPockets, pin, showFilled, unroll, type Spot } from "./pouch";
import { finds, groupOfItem } from "./recipes";
import { createSelfie } from "./selfie";
import { fill, itemArt, lackText, partTitle } from "./sheet";
import { drawPlace, drawWorkplace } from "./signs";
import { isSpare, wornPlace } from "./stowing";
import { createTag, placeName, type ShowCraft } from "./tag";
import { countOf, crafterOf, itemDef, itemName, ownPlayer } from "./views";
import { LEFT, RIGHT, WEAR_SLOTS } from "./wardrobe";

/** Immer dieselbe leere Liste, sonst sähe es in jedem Bild nach einer Änderung aus. */
const NONE: readonly StationId[] = [];
/** Höchstens so viel ist „fast beisammen“. */
const ALMOST = 2;
/** Ab so vielen Stück zeigen Kästchen nichts mehr, was die Zahl nicht besser sagt. */
const MOST_PEGS = 10;

/** Eine Zahl neben der Figur. */
const number = (name: string) => {
  const value = el("b");
  return { value, node: el("span", "", value, name) };
};

/** Die Tasche: links die Figur auf dem Tuch, rechts die Fächer, daneben hängt der Anhänger mit dem, worum es gerade geht. */
export function createBagPage(game: GameHandle, { hands, mover, memory, guide, news, locate, search, close, isShown }: PageTools, showCraft: ShowCraft): Page {
  const { content, localPlayer } = game;
  const words = texts.pockets;
  let seen: readonly unknown[] = [];
  /** Eben aufgegangen, gewählt ist noch nichts. */
  let isFresh = false;
  let benches: Benches = benchesNow(game);
  const icon = (id: ItemId) => itemArt(content, id);
  const known = () => guide.unveiled().content;
  const stations = () => game.state.progress.stations ?? NONE;

  /* ---- Auswahl ---- */

  const cursor = createCursor({
    changed: () => describe(),
    picked: ({ place }) => place !== null && mover.put(place),
    twice: (spot) => use(spot),
    shifted: ({ place }) => place && mover.send(place),
    right(spot) {
      const item = spot.item();
      if (spot.slot !== null) return tag.useFitting(spot.slot, false);
      if (item === null) return;
      const { kind } = itemDef(content, item);
      // Mit einem Bauteil in der Hand will man hinaus. Alles andere geht auch mit offener Tasche.
      if (kind !== "placeable" && kind !== "fixture") return use(spot);
      if (!hands.isUsed(item)) hands.use(item);
      close();
    },
  });
  const isClothes = (item: ItemId | null) => item !== null && slotOf(itemDef(content, item)) !== null;
  function use({ slot, place, item }: Spot): void {
    const thing = item();
    if (slot !== null) tag.useFitting(slot);
    // Angezogen wird genau dieses Stück, nicht irgendeines davon.
    else if (place && isClothes(thing)) mover.send(place);
    else if (thing !== null) tag.use(thing);
  }

  /* ---- Das Tuch ---- */

  const pockets = createPockets(content, mover, "fach", FIGURE, (slots) => drawCloth(slots, true), (slot) => ({ at: "bag", slot }));

  const wear = WEAR_SLOTS.map((slot) => {
    const { name, empty } = texts.carried.wear[slot];
    const node = button("cell pocket wear", name);
    node.tabIndex = -1;
    node.id = `platz-${slot}`;
    node.setAttribute("role", "option");
    const isLeft = LEFT.some((own) => own === slot);
    const row = Math.max(LEFT.findIndex((own) => own === slot), RIGHT.findIndex((own) => own === slot));
    pin(node, { x: isLeft ? BESIDE.left : BESIDE.right, y: TOP + row * PITCH });
    mover.attachWorn(node, slot);
    let item: ItemId | null | undefined;
    const show = (next: ItemId | null) => {
      if (next === item) return;
      item = next;
      node.replaceChildren(next === null ? sizedArt(drawPlace(slot), "picture") : icon(next));
      node.classList.toggle("free", next === null);
      node.setAttribute("aria-label", next === null ? `${name}. ${empty}` : `${name}: ${itemName(content, next)}`);
    };
    const spot: Spot = {
      key: `worn:${slot}`,
      node,
      slot,
      get place() {
        return wornPlace(content, slot, item ?? "");
      },
      item: () => item ?? null,
    };
    return { slot, show, spot };
  });

  const life = number(texts.carried.life);
  const air = number(texts.carried.air);
  const shield = number(words.protection);
  const numbers = el("div", "numbers-of", life.node, air.node, shield.node);
  pin(numbers, { x: BESIDE.left, y: 13 });
  const selfie = createSelfie(game);
  const stand = el("div", "stand", selfie.node);
  pin(stand, NICHE);

  /** Was zu einer Aufgabe gehört, braucht kein Fach. Es steckt oben in der Rolle. */
  const tied = el("div", "tied");
  pin(tied, { x: FIGURE + 22, y: 0 });
  const tiedSpots = new Map<ItemId, Spot>();
  const tiedSpot = (item: ItemId): Spot => {
    const made = tiedSpots.get(item);
    if (made) return made;
    const node = button("cell kept", itemName(content, item), icon(item));
    node.tabIndex = -1;
    node.id = `dabei-${item}`;
    node.setAttribute("role", "option");
    const spot: Spot = { key: `aside:${item}`, node, place: null, slot: null, item: () => item };
    tiedSpots.set(item, spot);
    return spot;
  };
  const showTied = ({ inventory: { aside = [] }, worn = {} }: PlayerState) => {
    const items = aside.map(({ item }) => item).filter((item) => !Object.values(worn).includes(item));
    fill(tied, items, () => items.map((item) => tiedSpot(item).node));
    for (const item of items) setText(tiedSpot(item).node.querySelector("b") ?? tiedSpot(item).node.appendChild(el("b")), countOf(ownPlayer(game).inventory, item) > 1 ? String(countOf(ownPlayer(game).inventory, item)) : "");
    return items.map(tiedSpot);
  };

  mover.attachFigure(stand);
  const nothing = el("p", "nothing", texts.carried.nothing);
  const cloth = el("div", "sheet", pockets.node, nothing, stand, numbers, ...wear.map(({ spot }) => spot.node), tied);
  cloth.id = "tuch";
  cloth.tabIndex = -1;
  cloth.setAttribute("role", "listbox");
  cloth.setAttribute("aria-label", texts.carried.title);

  /* ---- Kopfzeile ---- */

  const filled = el("span", "filled");
  const sortButton = button("on-cloth keyed", words.sort, el("kbd", "", words.keys.sort), words.sort);
  onTap(sortButton, sort);
  function sort(): void {
    mover.cancel();
    game.dispatch({ type: "sortItems", in: { at: "bag" } });
  }

  /* ---- Fast beisammen ---- */

  const soon = el("aside", "soon slip hidden");
  const almostRow = ({ kind, id, missing, need, have }: Almost) => {
    const item = kind === "recipe" ? content.recipes.find((recipe) => recipe.id === id)?.result.item : undefined;
    const name = item ? itemName(content, item) : placeName(id);
    const pegs = need > MOST_PEGS ? el("b", "", `${have}/${need}`) : el("div", "pegs", ...Array.from({ length: need }, (_, index) => el("i", index < have ? "on" : "")));
    const node = button("use", name, item ? icon(item) : sizedArt(drawWorkplace(id), "picture"), el("span", "", el("strong", "", name), el("small", "", lackText(content, missing))), pegs);
    onTap(node, () => (kind === "recipe" ? showCraft.recipe(id) : showCraft.station(id)));
    return node;
  };
  function showAlmost(): void {
    const near = almostReady(known(), crafterOf(game), stations()).slice(0, ALMOST);
    fill(soon, near, () => (near.length === 0 ? [] : [partTitle(texts.carried.almost), ...near.map(almostRow)]));
  }

  /* ---- Der Anhänger ---- */

  const tag = createTag(
    game,
    {
      hands,
      guide,
      sending() {
        const meant = cursor.meant();
        if (meant?.place?.at !== "bag" || !isClothes(meant.item())) return null;
        return isSpare(content, ownPlayer(game), meant.place) ? { does: texts.carried.alreadyWorn, isIdle: true } : { does: texts.carried.use.wear };
      },
      send() {
        const place = cursor.meant()?.place;
        if (place) mover.send(place);
      },
      reveal: (item) => cursor.select([...pockets.spots, ...wear.map(({ spot }) => spot)].find((spot) => spot.item() === item)?.key ?? null),
    },
    showCraft,
  );
  const starOf = (spot: Spot | null) => (spot?.place?.at === "bag" ? (ownPlayer(game).inventory.slots?.[spot.place.slot] ?? null) : null);
  function describe(): void {
    if (!isShown()) return;
    const at = cursor.at();
    const held = mover.held();
    const meant = held === null ? cursor.meant() : cursor.under();
    tag.show(held === null ? { item: meant?.item() ?? null, slot: meant?.slot ?? null } : { item: held, slot: null });
    const { keys } = words;
    const stack = starOf(meant);
    tag.tell(
      held !== null
        ? [[keys.lift, words.put], [texts.carried.takeOffKey, words.toss], [texts.bag.closeKey, words.back]]
        : stack
          ? [[keys.lift, words.lift], ...(stack.count > 1 ? [[keys.half, words.half] as const] : []), [keys.star, stack.isStarred ? words.unstar : words.star]]
          : [],
      held !== null,
    );
    mover.carry((held === null ? at : meant)?.node ?? null);
    for (const reader of [cloth, search]) {
      if (at) reader.setAttribute("aria-activedescendant", at.node.id);
      else reader.removeAttribute("aria-activedescendant");
    }
  }

  const node = el("div", "page carrying", cloth, soon, tag.node);

  const isHit = (item: ItemId | null, query: string) => item !== null && finds(query, `${itemName(content, item)} ${texts.desk.sections[groupOfItem(content, item)]}`);
  const noteSeen = () => {
    const looked = [cursor.looked(), document.activeElement === search ? null : (cursor.at()?.item() ?? null)].filter((item) => item !== null);
    const fresh = [...new Set(looked)].filter((item) => news().items.has(item));
    if (fresh.length > 0 && isShown()) memory.change({ items: [...memory.now().items, ...fresh] });
  };

  // Gewählt ist, was man zuletzt verschoben hat.
  const stopListening = game.events.on("itemMoved", ({ player, to }) => {
    if (player !== localPlayer || !isShown()) return;
    const next = to.at === "bag" ? `fach:${to.slot}` : to.at === "worn" ? `worn:${to.slot === "fins" ? "feet" : to.slot}` : null;
    if (next) cursor.select(next);
  });

  function draw(player: PlayerState): void {
    const query = search.value.trim();
    const { items } = news();
    const firsts = new Map<ItemId, number>();
    pockets.show(player.inventory, ({ item }, slot) => {
      if (!firsts.has(item)) firsts.set(item, slot);
      const isFirst = firsts.get(item) === slot;
      const index = isFirst ? placeOf(content, player, item) : null;
      const def = itemDef(content, item);
      return { number: index === null ? null : index + 1, isNew: items.has(item), isHeld: def.kind !== "gadget" && !slotOf(def) && hands.isUsed(item), isFound: query === "" ? null : isHit(item, query) };
    });
    for (const { slot, show } of wear) show(wornAt(content, player, slot)?.id ?? null);
    showFilled(filled, player.inventory);
    cursor.offer([...showTied(player), ...wear.map(({ spot }) => spot), ...pockets.spots]);
  }
  /** Gewählt ist beim Öffnen, woraus man gleich etwas machen kann, sonst das erste Ding. */
  function begin(): void {
    const player = ownPlayer(game);
    const fresh = new Set([...news().items].filter((id) => countOf(player.inventory, id) > 0));
    const loot = lootToShow(known(), fresh, crafterOf(game), benches);
    const first = pockets.spots.find(({ item }) => (loot === null ? item() !== null : item() === loot)) ?? pockets.spots[0];
    cursor.select(first?.key ?? null);
  }
  const carryKey = (isHalf: boolean) => {
    const spot = mover.isCarrying() ? cursor.under() : cursor.take();
    if (!spot?.place) return;
    if (!mover.isCarrying()) mover.lift(spot.place, isHalf);
    else if (mover.put(spot.place)) cursor.select(spot.key);
    describe();
  };

  return {
    node,
    list: cloth,
    head: [filled, sortButton],
    open() {
      seen = [];
      isFresh = true;
      cursor.rest();
      cloth.classList.remove("unfound");
      tag.forget();
      mover.setStorage(null);
    },
    searched() {
      seen = [];
      draw(ownPlayer(game));
      const query = search.value.trim();
      // Beim Tippen ist immer der erste Treffer gewählt. Nichts davon rückt von der Stelle.
      const hit = query === "" ? undefined : pockets.spots.find(({ item }) => isHit(item(), query));
      if (hit) {
        cursor.select(hit.key);
        isFresh = false;
      }
      cloth.classList.toggle("unfound", query !== "" && !hit);
    },
    pointed: (byKeys) => {
      if (byKeys) cursor.rest();
      return mover.held() ?? cursor.meant()?.item() ?? null;
    },
    first({ code, repeat }) {
      if (!mover.isCarrying()) return false;
      if (code === "Escape") mover.cancel();
      else if ((code === "Delete" || code === "Backspace") && !repeat) mover.toss(null);
      else if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") carryKey(false);
      else return false;
      describe();
      return true;
    },
    handleKey({ code, repeat }) {
      if (cursor.step(code)) return true;
      if (code === "KeyO") {
        if (!repeat) sort();
        return true;
      }
      if (code === "KeyX" || code === "KeyH") {
        if (!repeat) carryKey(code === "KeyH");
        return true;
      }
      if (code === "KeyG") {
        if (!repeat) mover.star(cursor.meant()?.place ?? null);
        return true;
      }
      if (code === "KeyK") {
        const item = cursor.meant()?.item() ?? null;
        if (!repeat && item !== null && itemDef(content, item).kind === "material" && guide.hasSpot(item)) guide.toggle(item);
        return true;
      }
      if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") {
        // Steht der Fokus auf einem Knopf außerhalb, drückt Enter diesen Knopf.
        if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
        const spot = repeat ? null : cursor.take();
        if (spot) use(spot);
        return true;
      }
      return false;
    },
    update(player: PlayerState, around: Benches) {
      benches = around;
      const slots = player.inventory.slots?.length ?? 0;
      const box = node.closest<HTMLElement>(".desk");
      if (box) unroll(box, widthOf(slots, FIGURE), heightOf(rowsFor(slots)), game, player, locate);
      selfie.refresh(player);
      tag.walk();
      setText(life.value, String(Math.ceil(player.fighter?.health ?? 0)));
      setText(air.value, texts.facts.units.seconds.replace("{count}", String(Math.round(player.maxAirSeconds))));
      setText(shield.value, texts.facts.units.percent.replace("{count}", String(Math.round(effectsOf(content, player, player.pose === "swim").protectionPercent))));
      numbers.classList.toggle("hidden", !player.fighter);
      noteSeen();
      const { progress } = game.state;
      const now = [player.inventory, crafterOf(game).inventory, known(), news(), memory.now().found, benches, progress.crafted, player.selectedPlaceable, player.hotbar, player.worn, player.fighter?.equipment, player.fighter?.hand, player.fighter?.charges, progress.repairedSluices, progress.openedSluices];
      if (now.every((value, index) => value === seen[index])) return;
      seen = now;
      draw(player);
      if (isFresh && search.value.trim() === "") {
        begin();
        isFresh = false;
      }
      showAlmost();
      tag.refresh(benches);
      describe();
    },
    destroy() {
      stopListening();
      tag.destroy();
    },
  };
}

