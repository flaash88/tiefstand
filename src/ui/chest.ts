import { MAX_STORAGE_NAME, STORAGE_COLORS, type CommandFailure, type GameHandle, type ItemId, type PlacedId, type PlayerState, type StorageState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { chestPaint } from "../art/chest";
import { isStorable } from "../core/storage";
import texts from "../../content/texte/oberflaeche.json";
import type { Benches } from "./benches";
import { drawCloth, drawWood, GAP, heightOf, rowsFor, widthOf } from "./cloth";
import { createCloseButton } from "./closing";
import { button, dropFocus, el, keepConfirmKeys, onTap, replay } from "./dom";
import { createFinder } from "./finder";
import type { Guide } from "./guide";
import type { Hands } from "./hands";
import type { Hotbar } from "./hotbar";
import type { Mover } from "./mover";
import { createCursor, createPockets, showFilled, unroll, type Spot } from "./pouch";
import { finds, groupOfItem } from "./recipes";
import { countIn, nearStorages, wouldStore } from "./stowing";
import { createTag, type ShowCraft } from "./tag";
import type { Tooltip } from "./tooltip";
import { countOf, isBeside, itemName, ownPlayer } from "./views";

/** Ab so vielen Truhen in Reichweite lohnt sich ein Knopf für alle. */
const MANY = 3;
/** So viele Schritte später ist jeder Befehl beantwortet. */
const ANSWERED = 30;

export interface ChestWindow {
  readonly node: HTMLElement;
  close(): void;
  isOpen(): boolean;
  update(player: PlayerState, benches: Benches): void;
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  /** Eine Ablehnung zu „Gleiches einräumen“. */
  refuse(reason: CommandFailure): void;
  destroy(): void;
}

export interface ChestOptions {
  readonly tooltip: Tooltip;
  readonly hands: Hands;
  readonly hotbar: Hotbar;
  readonly mover: Mover;
  readonly guide: Guide;
  /** Führt vom Anhänger zum Rezept. */
  readonly showCraft: ShowCraft;
  onToggle(isOpen: boolean): void;
  /** Lässt alle gehaltenen Tasten los, bevor jemand tippt. */
  release(): void;
  /** Ein Satz über der Figur. */
  say(text: string): void;
  readonly locate?: LocateWorld | undefined;
}

const keyed = (className: string, text: string, key: string, run: () => void) => {
  const node = button(`${className} keyed`, text, el("kbd", "", key), el("span", "", text));
  onTap(node, run);
  return node;
};

/** Eine Truhe: links ihr Holz mit allem darin, rechts das Tuch mit dem, was man dabeihat. Das Spiel läuft weiter. */
export function createChest(game: GameHandle, { tooltip, hands, hotbar, mover, guide, showCraft, onToggle, release, say, locate }: ChestOptions): ChestWindow {
  const { content, localPlayer } = game;
  const words = texts.chest;
  let open: PlacedId | null = null;
  let seen: readonly unknown[] = [];
  /** Eben aufgegangen, gewählt ist noch nichts. */
  let isFresh = false;

  const storage = () => game.state.placed?.find((thing): thing is StorageState => thing.id === open && thing.kind === "storage");

  /* ---- Name und Farbe ---- */

  const name = el("input", "chest-name");
  name.type = "text";
  name.maxLength = MAX_STORAGE_NAME;
  name.autocomplete = "off";
  name.spellcheck = false;
  name.placeholder = words.title;
  name.setAttribute("aria-label", words.name);
  name.addEventListener("focus", release);
  const label = (color = storage()?.color ?? STORAGE_COLORS[0]) => {
    const now = storage();
    const text = name.value.trim();
    if (now && ((now.name ?? "") !== text || (now.color ?? STORAGE_COLORS[0]) !== color)) game.dispatch({ type: "labelStorage", storage: now.id, name: text, color });
  };
  name.addEventListener("blur", () => {
    name.readOnly = false;
    label();
  });
  name.addEventListener("pointerdown", () => void (name.readOnly = false));
  name.addEventListener("keydown", (event) => {
    // Mit N ist man erst nur darauf. Geschrieben wird nach Enter, bis dahin geht N weiter zu den Farben.
    if (name.readOnly) {
      if (event.key !== "Enter") return;
      event.preventDefault();
      event.stopPropagation();
      name.readOnly = false;
      return name.select();
    }
    // Was hier getippt wird, ist Text und bewegt niemanden.
    event.stopPropagation();
    if (event.isComposing) return;
    if (event.key === "Escape") name.value = storage()?.name ?? "";
    if (event.key === "Escape" || event.key === "Enter") {
      event.preventDefault();
      name.blur();
    }
  });
  const swatches = STORAGE_COLORS.map((color) => {
    const node = button("swatch", words.colors[color]);
    node.style.setProperty("--paint", chestPaint(color));
    onTap(node, () => label(color));
    tooltip.attach(node, () => [el("strong", "", words.colors[color])]);
    return { color, node };
  });
  const paints = el("div", "swatches", ...swatches.map(({ node }) => node));
  paints.setAttribute("role", "group");
  paints.setAttribute("aria-label", words.color);

  /* ---- Fächer ---- */

  const cursor = createCursor({
    changed: () => describe(),
    picked: ({ place }) => place !== null && mover.put(place),
    twice: (spot) => act(spot),
    shifted: ({ place }) => place && mover.send(place),
    right: ({ place }) => place && mover.send(place, true),
  });
  const wood = createPockets(content, mover, "truhe", 0, drawWood, (slot) => ({ at: "storage", storage: open ?? "", slot }));
  const bag = createPockets(content, mover, "dabei", 0, (slots) => drawCloth(slots, false), (slot) => ({ at: "bag", slot }));
  /** Auf die andere Seite. Was nicht in die Truhe darf, nimmt man in die Hand. */
  function act({ place, item }: Spot): void {
    const thing = item();
    if (place && thing !== null && !mover.send(place)) tag.use(thing);
  }
  const isInside = () => cursor.at()?.place?.at === "storage";

  /* ---- Knöpfe ---- */

  function storeSame(): void {
    asked = 0;
    if (open !== null) game.dispatch({ type: "storeMatching", storage: open });
  }
  /** Jede Truhe in Reichweite nimmt, was sie schon kennt. */
  const near = () => nearStorages(content, game.state, game.world, ownPlayer(game));
  function storeNear(): void {
    const wanted = near().filter((each) => wouldStore(content, ownPlayer(game), each));
    if (wanted.length === 0) return say(words.nothingSame);
    allSince = game.state.tick;
    asked = wanted.length;
    answered = 0;
    refused = [];
    for (const { id } of wanted) game.dispatch({ type: "storeMatching", storage: id });
  }
  let allSince = -Infinity;
  let asked = 0;
  let answered = 0;
  let refused: CommandFailure[] = [];
  const isForAll = () => asked > 0 && game.state.tick - allSince < ANSWERED;
  /** Haben alle Truhen geantwortet, steht fest, ob etwas liegen geblieben ist. Die Absage einer einzelnen ist keine Nachricht. */
  function tally(reason: CommandFailure | null): void {
    answered++;
    if (reason !== null) refused.push(reason);
    if (answered < asked) return;
    asked = 0;
    const isLeft = near().some((each) => wouldStore(content, ownPlayer(game), each));
    if (!isLeft && refused.length < answered) return;
    const other = refused.find((each) => each !== "missingItems") ?? (isLeft ? "noSpace" : "missingItems");
    complain(nearButton, other);
  }
  function complain(asker: HTMLElement, reason: CommandFailure): void {
    replay(asker, "nod");
    say(reason === "missingItems" ? words.nothingSame : texts.notes[reason]);
  }
  function takeAll(): void {
    const id = open;
    const now = storage();
    if (id === null || !now) return;
    (now.inventory.slots ?? []).forEach((stack, slot) => stack && game.dispatch({ type: "sendItem", from: { at: "storage", storage: id, slot }, to: { at: "bag" }, item: stack.item, count: stack.count }));
  }
  function sort(isChest: boolean): void {
    mover.cancel();
    if (open !== null) game.dispatch({ type: "sortItems", in: isChest ? { at: "storage", storage: open } : { at: "bag" } });
  }
  const { keys } = words;
  const sameButton = keyed("on-wood", words.same, keys.same, storeSame);
  const takeButton = keyed("on-wood", words.takeAll, keys.takeAll, takeAll);
  const nearButton = keyed("on-cloth near hidden", words.near, keys.near, storeNear);
  const sortBag = keyed("on-cloth sorts", texts.pockets.sort, texts.pockets.keys.sort, () => sort(false));
  const sortChest = keyed("on-wood sorts", texts.pockets.sort, texts.pockets.keys.sort, () => sort(true));
  // Auf schmalem Holz steht dort nur die Taste.
  tooltip.attach(sortChest, () => [el("strong", "", texts.pockets.sort)]);
  const inside = el("span", "filled");
  const filled = el("span", "filled");

  /* ---- Suchen ---- */

  const finder = createFinder({
    release,
    changed() {
      seen = [];
      const query = finder.input.value.trim();
      draw(ownPlayer(game));
      const hit = query === "" ? undefined : [...wood.spots, ...bag.spots].find(({ item }) => isHit(item(), query));
      if (hit) cursor.select(hit.key);
      list.classList.toggle("unfound", query !== "" && !hit);
    },
    rest: () => list.focus({ preventScroll: true }),
    tab: () => cross(),
  });
  finder.input.placeholder = texts.carried.searchFor;
  finder.input.setAttribute("aria-label", words.search);
  const isHit = (item: ItemId | null, query: string) => item !== null && finds(query, `${itemName(content, item)} ${texts.desk.sections[groupOfItem(content, item)]}`);

  /* ---- Anhänger ---- */

  const tag = createTag(
    game,
    {
      hands,
      guide,
      sending() {
        const meant = cursor.meant();
        const item = meant?.item() ?? null;
        if (!meant?.place || item === null) return null;
        return meant.place.at === "storage" ? { does: words.take } : isStorable(content, item) ? { does: words.put } : null;
      },
      send() {
        const place = cursor.meant()?.place;
        if (place) mover.send(place);
      },
      isAtChest: true,
      reveal: (item) => cursor.select(bag.spots.find((spot) => spot.item() === item)?.key ?? null),
    },
    showCraft,
  );
  function describe(): void {
    if (open === null) return;
    const at = cursor.at();
    const held = mover.held();
    const meant = held === null ? cursor.meant() : cursor.under();
    const item = held ?? meant?.item() ?? null;
    // Hier liegen vielleicht zwei davon. Es zählt das Stück, auf das man zeigt.
    const pointed = held === null ? meant?.place : null;
    const inside = pointed?.at === "storage" ? storage()?.inventory : ownPlayer(game).inventory;
    tag.show({ item, slot: null, ...(pointed && pointed.at !== "worn" && { piece: inside?.slots?.[pointed.slot]?.piece ?? {} }) });
    const own = texts.pockets;
    const count = item === null ? 0 : countIn(meant?.place?.at === "storage" ? storage()?.inventory : ownPlayer(game).inventory, meant?.place ?? null);
    const stack = meant?.place?.at === "bag" ? (ownPlayer(game).inventory.slots?.[meant.place.slot] ?? null) : null;
    list.classList.toggle("inside", isInside());
    tag.tell(
      held !== null
        ? [[own.keys.lift, own.put], [texts.carried.takeOffKey, own.toss], [texts.bag.closeKey, own.back]]
        : item === null
          ? []
          : [[own.keys.lift, own.lift], ...(count > 1 ? [[own.keys.half, own.half] as const] : []), ...(stack ? [[own.keys.star, stack.isStarred ? own.unstar : own.star] as const] : [])],
      held !== null,
    );
    mover.carry((held === null ? at : meant)?.node ?? null);
    if (at) list.setAttribute("aria-activedescendant", at.node.id);
  }

  const list = el(
    "div",
    "pair",
    el("div", "sheet wooden", wood.node, el("div", "plate-name", name, el("kbd", "rename", words.keys.rename), paints), el("div", "sheet-head", inside, takeButton, sameButton, sortChest)),
    el("div", "sheet", bag.node, el("p", "nothing", texts.carried.nothing), el("strong", "on-roll", texts.carried.title), el("div", "sheet-head", filled, sortBag, finder.node, createCloseButton(close)), nearButton),
  );
  list.tabIndex = -1;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", words.title);
  const node = el("section", "side desk cloth chest hidden", list, tag.node);
  node.setAttribute("aria-label", words.title);
  keepConfirmKeys(node);
  node.addEventListener("mousedown", (event) => {
    if (event.target !== name && !(event.target instanceof Node && finder.node.contains(event.target))) event.preventDefault();
  });
  // Wer neben den Namen klickt, will nicht mehr tippen.
  const clickedAway = ({ target }: PointerEvent) => {
    if (open !== null && target !== name) name.blur();
  };
  window.addEventListener("pointerdown", clickedAway, { capture: true });

  function close(): void {
    if (open === null) return;
    label();
    open = null;
    mover.setStorage(null);
    finder.input.value = "";
    node.classList.add("hidden");
    node.parentElement?.classList.remove("desk-open", "cloth-open");
    tooltip.hide();
    dropFocus();
    onToggle(false);
  }

  const stopCounting = game.events.on("itemsStored", ({ player }) => {
    if (player === localPlayer && isForAll()) tally(null);
  });
  const stopListening = game.events.on("storageOpened", ({ player, storage: id }) => {
      if (player !== localPlayer || open === id) return;
      open = id;
      seen = [];
      isFresh = true;
      cursor.rest();
      finder.input.value = "";
      list.classList.remove("unfound");
      tag.forget();
      mover.setStorage(id);
      name.value = storage()?.name ?? "";
      node.classList.remove("hidden", "raised");
      onToggle(true);
      node.parentElement?.classList.add("desk-open", "cloth-open");
      list.focus({ preventScroll: true });
    });

  function draw(player: PlayerState): void {
    const now = storage();
    if (!now) return;
    const query = finder.input.value.trim();
    const isFound = (item: ItemId) => (query === "" ? null : isHit(item, query));
    wood.show(now.inventory, ({ item }) => ({ isFound: isFound(item) }));
    bag.show(player.inventory, ({ item, isStarred }) => ({ isFound: isFound(item), isSame: isStarred !== true && countOf(now.inventory, item) > 0 }));
    showFilled(inside, now.inventory);
    showFilled(filled, player.inventory);
    cursor.offer([...wood.spots, ...bag.spots]);
  }
  /** Tab: auf die andere Seite, in dasselbe Fach. */
  function cross(): void {
    const at = cursor.at();
    const [from, to] = isInside() ? [wood.spots, bag.spots] : [bag.spots, wood.spots];
    const index = at === null ? 0 : from.indexOf(at);
    cursor.rest();
    cursor.select(to[Math.min(Math.max(0, index), to.length - 1)]?.key ?? null);
  }
  /** Eine Zahl legt auf die Schnellleiste, wie in der Tasche. Passt es dort nicht hin, nimmt sie den Platz in die Hand. */
  function lay(place: number): boolean {
    const pointed = mover.isCarrying() ? null : hotbar.pointed();
    if (pointed !== null) return hotbar.shift(pointed, place);
    const load = mover.grasp(cursor.meant()?.place ?? null);
    mover.cancel();
    return load !== null && hotbar.put(load.item, place, load);
  }
  /** N: reihum durch Name, Farben und was am Anhänger zu drücken ist. */
  function nextPart(): void {
    const parts = [name, ...swatches.map((swatch) => swatch.node), ...tag.node.querySelectorAll<HTMLButtonElement>("button:not(.make, .keyed)")].filter((part) => part.checkVisibility());
    const at = parts.findIndex((part) => part === document.activeElement);
    const next = parts[(at + 1) % parts.length];
    name.readOnly = next === name;
    next?.focus();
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
    close,
    isOpen: () => open !== null,
    refuse(reason) {
      if (isForAll()) tally(reason);
      else complain(sameButton, reason);
    },
    update(player, benches) {
      if (open === null) return;
      const now = storage();
      if (!now || !isBeside(player, now, content.tuning.player)) return close();
      const sizes = [now, player].map(({ inventory }) => inventory.slots?.length ?? 0);
      const width = sizes.reduce((sum, slots) => sum + widthOf(slots), GAP);
      unroll(node, width, heightOf(Math.max(...sizes.map(rowsFor))), game, player, locate);
      nearButton.classList.toggle("hidden", near().length < MANY);
      tag.walk();
      const next = [now, player.inventory, player.worn, player.fighter?.equipment, benches];
      if (next.every((value, index) => value === seen[index])) return;
      seen = next;
      draw(player);
      if (isFresh) cursor.select(([...bag.spots, ...wood.spots].find(({ item }) => item() !== null) ?? bag.spots[0])?.key ?? null);
      isFresh = false;
      for (const { color, node: swatch } of swatches) swatch.setAttribute("aria-pressed", String((now.color ?? STORAGE_COLORS[0]) === color));
      tag.refresh(benches);
      describe();
    },
    handleKey({ code, repeat }) {
      if (open === null) return false;
      // Mit Umschalt verschickt man hier. Ausweichen soll dabei niemand.
      if ((code === "ShiftLeft" || code === "ShiftRight") && node.matches(":hover")) return true;
      if (code === "Escape" && (mover.cancel() || finder.clear())) {
        describe();
        return true;
      }
      if (cursor.step(code)) {
        if (document.activeElement !== list) list.focus({ preventScroll: true });
        return true;
      }
      const once = (run: () => void) => {
        if (!repeat) run();
        return true;
      };
      const number = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
      if (number) return repeat || lay(Number(number) - 1);
      switch (code) {
        case "Tab":
          return once(cross);
        case "Enter":
        case "NumpadEnter":
        case "KeyE":
          if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
          return once(() => {
            if (mover.isCarrying()) return carryKey(false);
            const spot = cursor.take();
            if (spot) act(spot);
          });
        case "KeyX":
        case "KeyH":
          return once(() => carryKey(code === "KeyH"));
        case "KeyO":
          return once(() => sort(isInside()));
        case "KeyT":
          return once(takeAll);
        case "KeyV":
          return once(storeSame);
        case "KeyU":
          return near().length >= MANY && once(storeNear);
        case "KeyK":
          return once(() => {
            const item = cursor.meant()?.item() ?? null;
            if (item !== null && guide.hasSpot(item)) guide.toggle(item);
          });
        case "KeyN":
          return once(nextPart);
        case "KeyG":
          return once(() => mover.star(cursor.meant()?.place ?? null));
        case "KeyR":
          finder.enter();
          return true;
        case "Delete":
        case "Backspace":
          return once(() => {
            if (mover.isCarrying()) return void mover.toss(null);
            const pointed = hotbar.pointed();
            const item = cursor.meant()?.item() ?? null;
            if (pointed !== null) hotbar.clearPlace(pointed);
            else if (item !== null) hotbar.clear(item);
          });
        default:
          return false;
      }
    },
    destroy() {
      stopListening();
      stopCounting();
      tag.destroy();
      finder.destroy();
      window.removeEventListener("pointerdown", clickedAway, { capture: true });
    },
  };
}
