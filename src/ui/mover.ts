import type { GameCommand, GameHandle, ItemId, ItemPlace, PlacedId, StorageState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, replay } from "./dom";
import type { Hotbar } from "./hotbar";
import { accepts, halfOf, keyOf, sending, sentTo, stackIn, wornPlace, type Load, type Sent } from "./stowing";
import { itemDef, ownPlayer } from "./views";
import type { WearSlot } from "./wardrobe";

/** Räumt um: mit der Maus gezogen, mit Umschalt-Klick geschickt oder mit den Tasten getragen. Tasche und Truhe teilen sich das. */
export interface Mover {
  /** Von hier lässt sich wegziehen und hierher ablegen. */
  attach(node: HTMLElement, place: () => ItemPlace): void;
  attachWorn(node: HTMLElement, slot: WearSlot): void;
  /** Dorthin, wo es hingehört. Liefert, ob es überhaupt weg kann. */
  send(place: ItemPlace, isHalf?: boolean): boolean;
  /** Wohin Umschalt-Klick es schicken würde. */
  way(place: ItemPlace): Sent;
  /** X: aufnehmen und am nächsten Platz ablegen. */
  lift(place: ItemPlace, isHalf: boolean): void;
  put(place: ItemPlace): void;
  /** Was man mit den Tasten gerade trägt, `over` ist das Feld, auf dem man steht. */
  carry(over: HTMLElement | null): void;
  isCarrying(): boolean;
  /** Das Ding, das man mit den Tasten trägt. */
  held(): ItemId | null;
  /** Was man trägt, bleibt, wo es war. Liefert, ob man etwas getragen hat. */
  cancel(): boolean;
  /** Vor die Füße. Trägt man nichts, geht es um `place`. */
  toss(place: ItemPlace | null): boolean;
  /** Diese Truhe ist offen. */
  setStorage(id: PlacedId | null): void;
  destroy(): void;
}

interface Entry {
  readonly node: HTMLElement;
  place(item: ItemId): ItemPlace;
  /** Steht es gerade in einem offenen Fenster? */
  isShown(): boolean;
  readonly isWorn: boolean;
}

export function createMover(game: GameHandle, hotbar: Hotbar, isWorld: (target: Element) => boolean): Mover {
  const { content, localPlayer } = game;
  const entries: Entry[] = [];
  let storageId: PlacedId | null = null;
  let carried: (Load & { readonly origin: HTMLElement | null }) | null = null;
  const ghost = el("span", "ghost-of");

  const storage = () => game.state.placed?.find((thing): thing is StorageState => thing.id === storageId && thing.kind === "storage") ?? null;
  const stackAt = (place: ItemPlace) => stackIn(ownPlayer(game), storage(), place);
  const order = (commands: readonly GameCommand[]) => {
    for (const command of commands) game.dispatch(command);
    return commands.length > 0;
  };
  const entryAt = (place: ItemPlace, item: ItemId) => entries.find((entry) => entry.isShown() && keyOf(entry.place(item)) === keyOf(place));
  const canPut = (load: Load, to: ItemPlace) => {
    const source = stackAt(load.from);
    return source !== null && accepts(content, load, source.count, to, stackAt(to), source.piece);
  };
  const move = ({ item, count, from }: Load, to: ItemPlace) => order([{ type: "moveItem", from, to, item, count }]);
  const loadOf = (place: ItemPlace, isHalf: boolean): Load | null => {
    const stack = stackAt(place);
    return stack && { item: stack.item, count: isHalf ? halfOf(stack.count) : stack.count, from: place };
  };
  const glow = (load: Load | null, over: Entry | null) => {
    for (const entry of entries) {
      const isFitting = load !== null && entry.isShown() && canPut(load, entry.place(load.item));
      entry.node.classList.toggle("fits", isFitting && entry.isWorn);
      entry.node.classList.toggle("over", isFitting && entry === over);
      entry.node.classList.toggle("refuses", load !== null && !isFitting && entry === over);
    }
  };
  const cancel = () => {
    if (!carried) return false;
    carried.origin?.classList.remove("away", "halved");
    carried = null;
    ghost.remove();
    glow(null, null);
    return true;
  };

  hotbar.addZone({
    over({ item, count, from }, target) {
      if (!from) return null;
      const load = { item, count, from };
      const over = entries.find((entry) => entry.isShown() && entry.node.contains(target)) ?? null;
      glow(load, over);
      if (over) return over.isWorn && canPut(load, over.place(item)) ? texts.pockets.putsOn : null;
      return target && isWorld(target) ? texts.pockets.drops : null;
    },
    drop({ item, count, from }, target) {
      if (!from) return false;
      const load = { item, count, from };
      const over = entries.find((entry) => entry.isShown() && entry.node.contains(target));
      // Passt es nicht, springt es zurück. Das sieht man, dazu braucht es keinen Satz.
      if (over) return canPut(load, over.place(item)) && move(load, over.place(item));
      return target !== null && isWorld(target) && order([{ type: "dropItem", from, item, count }]);
    },
    end: () => glow(null, null),
  });

  const stopListening = game.events.on("itemMoved", ({ player, item, to }) => {
    const entry = player === localPlayer ? entryAt(to, item) : undefined;
    if (entry) replay(entry.node, "landed");
  });

  const attach = (entry: Omit<Entry, "isShown">) => {
    entries.push({ ...entry, isShown: () => entry.node.checkVisibility() });
    hotbar.attachDrag(entry.node, (isHalf) => {
      cancel();
      const item = stackAt(entry.place("")) ? entry.place("") : null;
      const load = item && loadOf(item, isHalf);
      return load && { ...load, bar: null };
    });
  };

  return {
    attach: (node, place) => attach({ node, place, isWorn: false }),
    attachWorn(node, slot) {
      // Ohne Ding in der Hand geht es um das, was dort steckt.
      const here = () => ownPlayer(game).worn?.[slot] ?? (slot === "feet" ? ownPlayer(game).worn?.fins : null);
      attach({ node, place: (item) => wornPlace(content, slot, item || (here() ?? "")), isWorn: true });
    },
    send(place, isHalf = false) {
      const load = loadOf(place, isHalf);
      return load !== null && order(sending(content, ownPlayer(game), load, storageId));
    },
    way: (place) => {
      const stack = stackAt(place);
      return stack && sentTo(content, ownPlayer(game), place, stack.item, storageId);
    },
    lift(place, isHalf) {
      cancel();
      const load = loadOf(place, isHalf);
      if (!load) return;
      const origin = entryAt(place, load.item)?.node ?? null;
      origin?.classList.add(isHalf && load.count > 1 ? "halved" : "away");
      carried = { ...load, origin };
      ghost.replaceChildren(pixelArt(drawItem(itemDef(content, load.item)), 3), ...(load.count > 1 ? [el("b", "", String(load.count))] : []));
    },
    put(place) {
      if (!carried) return;
      const load = carried;
      const to = place.at === "worn" ? wornPlace(content, place.slot === "fins" ? "feet" : place.slot, load.item) : place;
      if (keyOf(load.from) === keyOf(to)) return void cancel();
      if (!canPut(load, to)) return void replay(ghost, "shake");
      cancel();
      move(load, to);
    },
    carry(over) {
      if (!carried) return;
      const { item, count, from } = carried;
      // Es ist inzwischen weg, etwa verbaut oder vom anderen Spieler geholt.
      if ((stackAt(from)?.item ?? null) !== item || (stackAt(from)?.count ?? 0) < count) return void cancel();
      if (over && ghost.parentElement !== over) over.append(ghost);
      glow(carried, entries.find(({ node }) => node === over) ?? null);
    },
    isCarrying: () => carried !== null,
    held: () => carried?.item ?? null,
    cancel,
    toss(place) {
      const load = carried ?? (place && loadOf(place, false));
      cancel();
      return load !== null && order([{ type: "dropItem", from: load.from, item: load.item, count: load.count }]);
    },
    setStorage(id) {
      cancel();
      storageId = id;
    },
    destroy: stopListening,
  };
}
