import { MAX_STORAGE_NAME, STORAGE_COLORS, type GameHandle, type ItemId, type PlacedId, type PlayerState, type StorageState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { chestPaint } from "../art/chest";
import { drawGlyph, drawItem } from "../art/icons";
import { isStorable } from "../core/storage";
import texts from "../../content/texte/oberflaeche.json";
import { carriedGroups, stepped, type Step } from "./carried";
import { button, dropFocus, el, keepConfirmKeys, onRightClick, onTap, pixelArt, replay, setText, sizedArt } from "./dom";
import { NOTE_MS } from "./note";
import { giveWay } from "./sidestep";
import type { Tooltip } from "./tooltip";
import { countOf, isBeside, itemDef, itemName, ownPlayer } from "./views";

type Side = "inside" | "carried";
const STEPS: Readonly<Record<string, Step>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };

export interface ChestWindow {
  readonly node: HTMLElement;
  close(): void;
  isOpen(): boolean;
  update(player: PlayerState): void;
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  /** Eine Ablehnung zu einem Befehl von hier. */
  refuse(): void;
  destroy(): void;
}

export interface ChestOptions {
  readonly tooltip: Tooltip;
  onToggle(isOpen: boolean): void;
  /** Lässt alle gehaltenen Tasten los, bevor jemand tippt. */
  release(): void;
  readonly locate?: LocateWorld | undefined;
}

/** Eine Truhe: links, was darin liegt, rechts, was man dabeihat. Ein Klick wechselt die Seite. Das Spiel läuft weiter. */
export function createChest(game: GameHandle, { tooltip, onToggle, release, locate }: ChestOptions): ChestWindow {
  const { content, localPlayer } = game;
  const words = texts.chest;
  let open: PlacedId | null = null;
  let seen: readonly unknown[] = [];
  let side: Side = "carried";
  const chosen: Record<Side, ItemId | null> = { inside: null, carried: null };
  let shown: Readonly<Record<Side, readonly ItemId[]>> = { inside: [], carried: [] };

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

  /* ---- Felder ---- */

  const move = (from: Side, item: ItemId, isHalf = false) => {
    const now = storage();
    if (!now) return;
    const there = countOf(from === "inside" ? now.inventory : ownPlayer(game).inventory, item);
    const count = isHalf ? Math.ceil(there / 2) : there;
    if (count > 0) game.dispatch({ type: from === "inside" ? "takeItem" : "storeItem", storage: now.id, item, count });
  };
  const columns = (["inside", "carried"] as const).map((id) => {
    const cells = new Map(
      content.items
        .filter((item) => isStorable(content, item.id))
        .map((item) => {
          const count = el("span", "count");
          const node = button("cell", itemName(content, item.id), sizedArt(drawItem(itemDef(content, item.id)), "picture"), count);
          node.tabIndex = -1;
          onTap(node, () => {
            choose(id, item.id);
            move(id, item.id);
          });
          onRightClick(node, () => {
            choose(id, item.id);
            move(id, item.id, true);
          });
          tooltip.attach(node, () => [el("strong", "", itemName(content, item.id)), el("p", "", content.texts.items[item.id]?.description ?? "")]);
          return [item.id, { node, count }] as const;
        }),
    );
    const grid = el("div", "cells");
    const empty = el("p", "nothing", id === "inside" ? words.nothingInside : words.nothingCarried);
    const list = el("div", "list", grid, empty);
    const key = el("kbd", "", words.keys.side);
    return { id, cells, grid, empty, list, key, node: el("div", "chest-side", el("h2", "", words[id], key), list) };
  });

  function choose(next: Side, item: ItemId | null): void {
    side = next;
    chosen[next] = item;
    mark(true);
  }
  function mark(isRevealed = false): void {
    for (const { id, cells, key } of columns) {
      key.classList.toggle("hidden", id === side);
      for (const [item, { node }] of cells) node.classList.toggle("selected", id === side && item === chosen[id]);
      if (isRevealed && id === side) cells.get(chosen[id] ?? "")?.node.scrollIntoView({ block: "nearest" });
    }
    const item = chosen[side];
    if (said === null) setText(hint, item === null ? "" : `${itemName(content, item)}. ${words.how}`);
  }

  const sameButton = button("make ready", words.same, el("kbd", "", words.keys.same), words.same);
  onTap(sameButton, storeSame);
  const hint = el("p", "hint");
  let said: string | null = null;
  let saidTimer = 0;
  const say = (text: string) => {
    said = text;
    setText(hint, text);
    replay(hint, "nod");
    window.clearTimeout(saidTimer);
    saidTimer = window.setTimeout(() => {
      said = null;
      hint.classList.remove("nod");
      mark();
    }, NOTE_MS);
  };
  function storeSame(): void {
    if (open !== null) game.dispatch({ type: "storeMatching", storage: open });
  }

  const closeButton = button("square leave", texts.bag.close, el("kbd", "", "Esc"), texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(closeButton, close);
  const node = el(
    "section",
    "side desk chest framed ruled hidden",
    el("header", "", name, paints, closeButton),
    el("div", "scale-line"),
    el("div", "page", el("div", "workspace", ...columns.map((column) => column.node)), el("div", "act", sameButton, hint)),
  );
  node.setAttribute("aria-label", words.title);
  keepConfirmKeys(node);
  node.addEventListener("mousedown", (event) => {
    if (event.target !== name) event.preventDefault();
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
    node.classList.add("hidden");
    node.parentElement?.classList.remove("desk-left", "desk-open");
    tooltip.hide();
    dropFocus();
    onToggle(false);
  }

  /** Gewählt ist immer etwas, das zu sehen ist. Ist es weg, rückt das Nächste nach. */
  const settle = (id: Side, before: readonly ItemId[]) => {
    const now = shown[id];
    const held = chosen[id];
    if (held !== null && now.includes(held)) return;
    const at = held === null ? 0 : Math.max(0, before.indexOf(held));
    chosen[id] = now[Math.min(at, now.length - 1)] ?? null;
  };

  const stopListening = game.events.on("storageOpened", ({ player, storage: id }) => {
    if (player !== localPlayer || open === id) return;
    open = id;
    seen = [];
    said = null;
    chosen.inside = null;
    chosen.carried = null;
    side = "carried";
    name.value = storage()?.name ?? "";
    node.classList.remove("hidden", "on-left");
    node.parentElement?.classList.add("desk-open");
    onToggle(true);
  });

  return {
    node,
    close,
    isOpen: () => open !== null,
    refuse: () => say(words.nothingSame),
    update(player) {
      if (open === null) return;
      const now = storage();
      if (!now || !isBeside(player, now, content.tuning.player)) return close();
      giveWay(node, game, player, locate);
      const next = [now, player.inventory];
      if (next.every((value, index) => value === seen[index])) return;
      const isFirst = seen.length === 0;
      seen = next;
      const held: Readonly<Record<Side, PlayerState["inventory"]>> = { inside: now.inventory, carried: player.inventory };
      const itemsOf = (id: Side) => carriedGroups(content, { ...player, inventory: held[id] }).flatMap(({ items }) => items.filter((item) => isStorable(content, item)));
      const before = shown;
      shown = { inside: itemsOf("inside"), carried: itemsOf("carried") };
      for (const { id, cells, grid, empty } of columns) {
        settle(id, before[id]);
        for (const item of shown[id]) setText(cells.get(item)?.count ?? empty, String(countOf(held[id], item)));
        if (isFirst || shown[id].join() !== before[id].join()) grid.replaceChildren(...shown[id].flatMap((item) => cells.get(item)?.node ?? []));
        empty.classList.toggle("hidden", shown[id].length > 0);
      }
      if (isFirst && shown.carried.length === 0) side = "inside";
      for (const { color, node: swatch } of swatches) swatch.setAttribute("aria-pressed", String((now.color ?? STORAGE_COLORS[0]) === color));
      mark();
      tooltip.refresh();
    },
    handleKey({ code, repeat }) {
      if (open === null) return false;
      const step = STEPS[code];
      if (step) {
        const items = shown[side];
        const cells = columns.find(({ id }) => id === side)?.cells;
        const spots = items.map((item) => {
          const { left, top } = cells?.get(item)?.node.getBoundingClientRect() ?? new DOMRect();
          return { x: left, y: top };
        });
        choose(side, items[stepped(spots, items.indexOf(chosen[side] ?? ""), step)] ?? null);
        return true;
      }
      if (code === "Tab") {
        if (!repeat) {
          const other = side === "inside" ? "carried" : "inside";
          choose(other, chosen[other]);
        }
        return true;
      }
      if (code === "KeyE" || code === "Enter" || code === "NumpadEnter") {
        if (code !== "KeyE" && document.activeElement instanceof HTMLButtonElement) return false;
        const item = chosen[side];
        if (!repeat && item !== null) move(side, item);
        return true;
      }
      if (code !== "KeyR") return false;
      if (!repeat) storeSame();
      return true;
    },
    destroy() {
      stopListening();
      window.clearTimeout(saidTimer);
      window.removeEventListener("pointerdown", clickedAway, { capture: true });
    },
  };
}
