import { MAX_STORAGE_NAME, STORAGE_COLORS, type CommandFailure, type GameHandle, type ItemId, type PlacedId, type PlayerState, type StorageState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { chestPaint } from "../art/chest";
import { isStorable } from "../core/storage";
import texts from "../../content/texte/oberflaeche.json";
import { drawCloth, drawWood, GAP, heightOf, rowsFor, widthOf } from "./cloth";
import { createCloseButton } from "./closing";
import { button, dropFocus, el, keepConfirmKeys, onTap, replay } from "./dom";
import { createFinder } from "./finder";
import type { Guide } from "./guide";
import type { Hands } from "./hands";
import type { Mover } from "./mover";
import { createCursor, createPockets, showFilled, unroll } from "./pouch";
import { finds, groupOfItem } from "./recipes";
import { countIn, nearStorages } from "./stowing";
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
  update(player: PlayerState, inHarbor: boolean): void;
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  /** Eine Ablehnung zu „Gleiches einräumen“. */
  refuse(reason: CommandFailure): void;
  destroy(): void;
}

export interface ChestOptions {
  readonly tooltip: Tooltip;
  readonly hands: Hands;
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
export function createChest(game: GameHandle, { tooltip, hands, mover, guide, showCraft, onToggle, release, say, locate }: ChestOptions): ChestWindow {
  const { content, localPlayer } = game;
  const words = texts.chest;
  let open: PlacedId | null = null;
  let seen: readonly unknown[] = [];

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
  name.addEventListener("blur", () => label());
  name.addEventListener("keydown", (event) => {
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
    picked: ({ place }) => place && mover.put(place),
    twice: ({ place }) => place && mover.send(place),
    shifted: ({ place }) => place && mover.send(place),
    right: ({ place }) => place && mover.send(place, true),
  });
  const wood = createPockets(content, mover, "truhe", 0, drawWood, (slot) => ({ at: "storage", storage: open ?? "", slot }));
  const bag = createPockets(content, mover, "dabei", 0, (slots) => drawCloth(slots, false), (slot) => ({ at: "bag", slot }));
  const isInside = () => cursor.at()?.place?.at === "storage";

  /* ---- Knöpfe ---- */

  const storeSame = () => void (open !== null && game.dispatch({ type: "storeMatching", storage: open }));
  /** Jede Truhe in Reichweite nimmt, was sie schon kennt. */
  const near = () => nearStorages(game.state, ownPlayer(game), content.tuning.player);
  function storeNear(): void {
    const { slots = [] } = ownPlayer(game).inventory;
    const wanted = near().filter(({ inventory }) => slots.some((stack) => stack && !stack.isStarred && countOf(inventory, stack.item) > 0));
    if (wanted.length === 0) return say(words.nothingSame);
    allSince = game.state.tick;
    for (const { id } of wanted) game.dispatch({ type: "storeMatching", storage: id });
  }
  /** Hat die erste Truhe schon alles genommen, sagt die nächste ab. Das ist keine Nachricht. */
  let allSince = -Infinity;
  function takeAll(): void {
    const id = open;
    const now = storage();
    if (id === null || !now) return;
    (now.inventory.slots ?? []).forEach((stack, slot) => stack && game.dispatch({ type: "sendItem", from: { at: "storage", storage: id, slot }, to: { at: "bag" }, item: stack.item, count: stack.count }));
  }
  function sort(): void {
    mover.cancel();
    if (open !== null) game.dispatch({ type: "sortItems", in: isInside() ? { at: "storage", storage: open } : { at: "bag" } });
  }
  const { keys } = words;
  const sameButton = keyed("on-wood", words.same, keys.same, storeSame);
  const takeButton = keyed("on-wood", words.takeAll, keys.takeAll, takeAll);
  const nearButton = keyed("on-cloth near hidden", words.near, keys.near, storeNear);
  const sortButton = keyed("on-cloth", texts.pockets.sort, texts.pockets.keys.sort, sort);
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
        return meant.place.at === "storage" ? words.take : isStorable(content, item) ? words.put : null;
      },
      send() {
        const place = cursor.meant()?.place;
        if (place) mover.send(place);
      },
      reveal: (item) => cursor.select(bag.spots.find((spot) => spot.item() === item)?.key ?? null),
    },
    showCraft,
  );
  function describe(): void {
    if (open === null) return;
    const at = cursor.at();
    const held = mover.held();
    const meant = held === null ? cursor.meant() : at;
    const item = held ?? meant?.item() ?? null;
    tag.show({ item, slot: null });
    const own = texts.pockets;
    const count = item === null ? 0 : countIn(meant?.place?.at === "storage" ? storage()?.inventory : ownPlayer(game).inventory, meant?.place ?? null);
    tag.tell(
      held !== null
        ? [[own.keys.lift, own.put], [texts.carried.takeOffKey, own.toss], [texts.bag.closeKey, own.back]]
        : item === null
          ? []
          : [[own.keys.lift, own.lift], ...(count > 1 ? [[own.keys.half, own.half] as const] : [])],
      held !== null,
    );
    mover.carry(at?.node ?? null);
    if (at) list.setAttribute("aria-activedescendant", at.node.id);
  }

  const list = el(
    "div",
    "pair",
    el("div", "sheet wooden", wood.node, el("div", "plate-name", name, paints), el("div", "sheet-head", inside, takeButton, sameButton)),
    el("div", "sheet", bag.node, el("strong", "on-roll", texts.carried.title), el("div", "sheet-head", filled, sortButton, finder.node, createCloseButton(close)), nearButton),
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

  const stopListening = game.events.on("storageOpened", ({ player, storage: id }) => {
      if (player !== localPlayer || open === id) return;
      open = id;
      seen = [];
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
  /** N: reihum durch Name, Farben und was am Anhänger zu drücken ist. */
  function nextPart(): void {
    const parts = [name, ...swatches.map((swatch) => swatch.node), ...tag.node.querySelectorAll<HTMLButtonElement>("button:not(.make, .keyed)")].filter((part) => part.checkVisibility());
    const at = parts.findIndex((part) => part === document.activeElement);
    parts[(at + 1) % parts.length]?.focus();
  }
  const carryKey = (isHalf: boolean) => {
    const place = cursor.at()?.place;
    if (!place) return;
    if (mover.isCarrying()) mover.put(place);
    else mover.lift(place, isHalf);
    describe();
  };

  return {
    node,
    close,
    isOpen: () => open !== null,
    refuse(reason) {
      if (reason === "missingItems" && game.state.tick - allSince < ANSWERED) return;
      replay(sameButton, "nod");
      say(reason === "missingItems" ? words.nothingSame : texts.notes[reason]);
    },
    update(player, inHarbor) {
      if (open === null) return;
      const now = storage();
      if (!now || !isBeside(player, now, content.tuning.player)) return close();
      const rows = Math.max(rowsFor(now.inventory.slots?.length ?? 0), rowsFor(player.inventory.slots?.length ?? 0));
      unroll(node, 2 * widthOf() + GAP, heightOf(rows), game, player, locate);
      nearButton.classList.toggle("hidden", near().length < MANY);
      tag.walk();
      const next = [now, player.inventory, player.worn, player.fighter?.equipment, inHarbor];
      if (next.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0 && finder.input.value === "";
      seen = next;
      draw(player);
      if (isFirst) cursor.select(([...bag.spots, ...wood.spots].find(({ item }) => item() !== null) ?? bag.spots[0])?.key ?? null);
      for (const { color, node: swatch } of swatches) swatch.setAttribute("aria-pressed", String((now.color ?? STORAGE_COLORS[0]) === color));
      tag.refresh(inHarbor);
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
      switch (code) {
        case "Tab":
          return once(cross);
        case "Enter":
        case "NumpadEnter":
        case "KeyE":
          if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
          return once(() => {
            const place = cursor.at()?.place;
            if (mover.isCarrying()) carryKey(false);
            else if (place) mover.send(place);
          });
        case "KeyX":
        case "KeyH":
          return once(() => carryKey(code === "KeyH"));
        case "KeyO":
          return once(sort);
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
          nextPart();
          return true;
        case "KeyR":
          finder.enter();
          return true;
        case "Delete":
        case "Backspace":
          return mover.isCarrying() && once(() => void mover.toss(null));
        default:
          return false;
      }
    },
    destroy() {
      stopListening();
      tag.destroy();
      finder.destroy();
      window.removeEventListener("pointerdown", clickedAway, { capture: true });
    },
  };
}
