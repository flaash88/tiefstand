import type { GameCommand, GameHandle, ItemId, ItemPlace, PlacedId, StorageState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, replay } from "./dom";
import type { Cargo } from "./drag";
import type { Hotbar } from "./hotbar";
import { slotOf } from "../core/clothes";
import { accepts, halfOf, holdsAll, keyOf, sending, sentTo, stackIn, wornPlace, type Load, type Sent } from "./stowing";
import { itemDef, ownPlayer } from "./views";
import type { WearSlot } from "./wardrobe";

/** Räumt um: mit der Maus gezogen, mit Umschalt-Klick geschickt oder mit den Tasten getragen. Tasche und Truhe teilen sich das. */
export interface Mover {
  /** Von hier lässt sich wegziehen und hierher ablegen. */
  attach(node: HTMLElement, place: () => ItemPlace): void;
  attachWorn(node: HTMLElement, slot: WearSlot): void;
  /** Die Figur selbst: Was man auf sie zieht, zieht sie an oder nimmt sie an sich. */
  attachFigure(node: HTMLElement): void;
  /** Dorthin, wo es hingehört. Liefert, ob es überhaupt weg kann. */
  send(place: ItemPlace, isHalf?: boolean): boolean;
  /** Wohin Umschalt-Klick es schicken würde. */
  way(place: ItemPlace): Sent;
  /** X: aufnehmen und am nächsten Platz ablegen. */
  lift(place: ItemPlace, isHalf: boolean): void;
  /** Liefert, ob man etwas in der Hand hatte. */
  put(place: ItemPlace): boolean;
  /** Was man mit den Tasten gerade trägt, `over` ist das Feld, auf dem man steht. */
  carry(over: HTMLElement | null): void;
  isCarrying(): boolean;
  /** Das Ding, das man mit den Tasten trägt. */
  held(): ItemId | null;
  /** Was man trägt, sonst alles, was an `place` liegt. */
  grasp(place: ItemPlace | null): Load | null;
  /** Gibt dem, was man trägt, sonst dem an `place`, einen Stern oder nimmt ihn weg. */
  star(place: ItemPlace | null): void;
  /** Was man mit Tasten oder Maus trägt, bleibt, wo es war. Liefert, ob man etwas getragen hat. */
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
  /** Die Figur nimmt alles, was man tragen kann, und hat selbst kein Fach. */
  readonly isFigure?: boolean;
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
  const entryAt = (place: ItemPlace, item: ItemId) => entries.find((entry) => !entry.isFigure && entry.isShown() && keyOf(entry.place(item)) === keyOf(place));
  const canPut = (load: Load, to: ItemPlace) => {
    const source = stackAt(load.from);
    return source !== null && accepts(content, load, source.count, to, stackAt(to), source.piece);
  };
  const move = ({ item, count, from }: Load, to: ItemPlace) => order([{ type: "moveItem", from, to, item, count }]);
  const wornOf = (item: ItemId): ItemPlace => ({ at: "worn", slot: (item && slotOf(itemDef(content, item))) || "head" });
  const isArm = (item: ItemId) => ["weapon", "gadget"].includes(itemDef(content, item).kind);
  const arming = (load: Load) => (load.from.at === "bag" && isArm(load.item) ? sending(content, ownPlayer(game), load, null) : []);
  const isTaking = (entry: Entry, load: Load) => canPut(load, entry.place(load.item)) || (entry.isFigure === true && arming(load).length > 0);
  const loadOf = (place: ItemPlace, isHalf: boolean): Load | null => {
    const stack = stackAt(place);
    return stack && { item: stack.item, count: isHalf ? halfOf(stack.count) : stack.count, from: place };
  };
  const glow = (load: Load | null, over: Entry | null, isOnlyForChest = false) => {
    for (const entry of entries) {
      const isFitting = load !== null && entry.isShown() && isTaking(entry, load) && (!isOnlyForChest || entry.place(load.item).at === "storage");
      entry.node.classList.toggle("fits", isFitting && entry.isWorn);
      entry.node.classList.toggle("over", isFitting && entry === over);
      entry.node.classList.toggle("refuses", load !== null && !isFitting && entry === over && (!isOnlyForChest || entry.place(load.item).at === "storage"));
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

  const under = (target: Element | null) => entries.find((entry) => entry.isShown() && entry.node.contains(target)) ?? null;
  /** Von der Schnellleiste geht es nur in die Truhe, und dann das, was davon in der Tasche liegt. */
  const loadFrom = ({ item, count, from, bar }: Cargo): Load | null => {
    if (from) return { item, count, from };
    const slot = bar === null || storageId === null ? -1 : (ownPlayer(game).inventory.slots ?? []).findIndex((stack) => stack?.item === item);
    return slot < 0 ? null : loadOf({ at: "bag", slot }, false);
  };

  /** Von der Leiste gezogen: in die Truhe mit allem, was davon in der Tasche liegt, sonst nur herunter von der Leiste. */
  const unbar = (cargo: Cargo, bar: number, over: Entry | null): void => {
    const load = loadFrom(cargo);
    const to = over?.place(cargo.item);
    const chest = storage();
    if (!load || !chest || to?.at !== "storage") return hotbar.clearPlace(bar);
    // Nimmt das Fach es nicht, springt es zurück auf seinen Platz.
    if (!canPut(load, to)) return;
    const all = (ownPlayer(game).inventory.slots ?? []).flatMap((stack, slot) => (stack?.item === load.item ? [{ stack, slot }] : []));
    if (holdsAll(content, chest, to.slot, all.map(({ stack }) => stack))) hotbar.clearPlace(bar);
    move(load, to);
    order(all.slice(1).map(({ stack, slot }) => ({ type: "sendItem", from: { at: "bag", slot }, to: { at: "storage", storage: chest.id }, item: stack.item, count: stack.count })));
  };

  hotbar.addZone({
    // Ein Klick mit etwas in der Hand legt es ab. Erst wer zieht, lässt es los.
    begin: () => void cancel(),
    over(cargo, target) {
      const load = loadFrom(cargo);
      if (!load) return null;
      const over = under(target);
      glow(load, over, !cargo.from);
      if (over) return over.isWorn && isTaking(over, load) ? (isArm(load.item) ? texts.carried.use.wear : texts.pockets.putsOn) : null;
      return cargo.from && target && isWorld(target) ? texts.pockets.drops : null;
    },
    drop(cargo, target) {
      const over = under(target);
      if (cargo.bar !== null) {
        // Außerhalb des Fensters losgelassen heißt nur verfehlt.
        if (target !== null) unbar(cargo, cargo.bar, over);
        return true;
      }
      const load = loadFrom(cargo);
      if (!load) return false;
      const to = over?.place(load.item);
      // Passt es nicht, springt es zurück. Das sieht man, dazu braucht es keinen Satz.
      if (over && to) return canPut(load, to) ? move(load, to) : over.isFigure === true && order(arming(load));
      return target !== null && isWorld(target) && order([{ type: "dropItem", from: load.from, item: load.item, count: load.count }]);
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
      const item = stackAt(entry.place("")) ? entry.place("") : null;
      const load = item && loadOf(item, isHalf);
      return load && { ...load, bar: null };
    });
  };

  const stop = () => {
    const wasPulled = hotbar.cancelDrag();
    return cancel() || wasPulled;
  };

  return {
    attach: (node, place) => attach({ node, place, isWorn: false }),
    attachWorn(node, slot) {
      // Ohne Ding in der Hand geht es um das, was dort steckt.
      const here = () => ownPlayer(game).worn?.[slot] ?? (slot === "feet" ? ownPlayer(game).worn?.fins : null);
      attach({ node, place: (item) => wornPlace(content, slot, item || (here() ?? "")), isWorn: true });
    },
    attachFigure(node) {
      entries.push({ node, place: wornOf, isWorn: true, isFigure: true, isShown: () => node.checkVisibility() });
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
      const piece = stackAt(place)?.piece;
      const origin = entryAt(place, load.item)?.node ?? null;
      origin?.classList.add(isHalf && load.count > 1 ? "halved" : "away");
      carried = { ...load, origin };
      ghost.replaceChildren(pixelArt(drawItem(itemDef(content, load.item), piece), 3), ...(load.count > 1 ? [el("b", "", String(load.count))] : []));
    },
    put(place) {
      if (!carried) return false;
      const load = carried;
      const to = place.at === "worn" ? wornPlace(content, place.slot === "fins" ? "feet" : place.slot, load.item) : place;
      if (keyOf(load.from) === keyOf(to)) return cancel();
      if (!canPut(load, to)) {
        replay(ghost, "shake");
        return true;
      }
      cancel();
      return move(load, to);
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
    grasp: (place) => carried ?? (place && loadOf(place, false)),
    star(place) {
      const at = carried?.from ?? place;
      const stack = at?.at === "bag" ? stackAt(at) : null;
      if (at?.at === "bag" && stack) order([{ type: "starItem", slot: at.slot, item: stack.item, isStarred: stack.isStarred !== true }]);
    },
    cancel: stop,
    toss(place) {
      const load = carried ?? (place && loadOf(place, false));
      cancel();
      return load !== null && order([{ type: "dropItem", from: load.from, item: load.item, count: load.count }]);
    },
    setStorage(id) {
      stop();
      storageId = id;
    },
    destroy: stopListening,
  };
}
