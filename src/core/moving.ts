/** Umräumen zwischen Tasche, Figur und Truhe. Jeder Befehl sagt, was er an seinem Platz gesehen hat. Ist es nicht mehr da, geschieht nichts. */
import { WORN_SLOTS, type CommandFailure, type GameCommand, type InventoryState, type ItemId, type ItemPlace, type ItemTarget, type PlacedId, type PlayerState, type SlotStack, type WornSlot } from "../contracts";
import { bagSize, isImportant, putIn, sorted, stackLimit, storageSize } from "./bag";
import { lay, lessFresh, withBag } from "./carrying";
import { slotOf } from "./clothes";
import { equip } from "./fighting";
import { bestPiece, composed, isSameKind, isSamePiece, resized, unstarred } from "./inventory";
import { emit, updatePlayer, type Step } from "./step";
import { reachable, setStorage } from "./storage";

type Command<T extends GameCommand["type"]> = Extract<GameCommand, { type: T }>;

/** Alles, was ein Befehl anfasst, als Arbeitskopie. Erst `commit` schreibt es zurück, vorher ist noch nichts geschehen. */
interface Desk {
  /** `undefined`: Diesen Platz gibt es nicht. */
  read(place: ItemPlace): SlotStack | null | undefined;
  write(place: ItemPlace, stack: SlotStack | null): void;
  /** Sucht selbst den Platz. Liefert, wie viel nicht hineinpasste und wo das erste davon liegt. */
  pour(target: Exclude<ItemTarget, { readonly at: "worn" }>, stack: SlotStack): { readonly left: number; readonly at: ItemPlace | null };
  commit(): void;
}

const isSamePlace = (a: ItemPlace, b: ItemPlace) => a.at === b.at && a.slot === b.slot && (a.at !== "storage" || b.at !== "storage" || a.storage === b.storage);

export const withSlot = (inventory: InventoryState, slot: number, stack: SlotStack | null) => composed(inventory, (inventory.slots ?? []).with(slot, stack), inventory.aside);
export const slotAt = ({ slots = [] }: InventoryState, slot: number) => (Number.isInteger(slot) ? slots[slot] : undefined);

function openDesk(step: Step, player: PlayerState, storages: readonly PlacedId[]): Desk | CommandFailure {
  const { content } = step;
  const shelves = new Map<PlacedId, InventoryState>();
  for (const id of storages) {
    const storage = reachable(step, player, id);
    if (typeof storage === "string") return storage;
    shelves.set(id, storage.inventory);
  }
  const before = player.inventory;
  let bag = before;
  let worn: Partial<Record<WornSlot, ItemId | null>> = { ...player.worn };

  return {
    read(place) {
      if (place.at === "bag") return slotAt(bag, place.slot);
      if (place.at === "storage") return slotAt(shelves.get(place.storage) ?? { counts: {} }, place.slot);
      if (place.at !== "worn" || !WORN_SLOTS.includes(place.slot)) return undefined;
      const item = worn[place.slot];
      return (item && bag.aside?.find((stack) => stack.item === item)) || null;
    },
    write(place, stack) {
      if (place.at === "bag") bag = withSlot(bag, place.slot, stack);
      else if (place.at === "storage") {
        const inventory = shelves.get(place.storage);
        // Der Stern schützt nur in der Tasche.
        if (inventory) shelves.set(place.storage, withSlot(inventory, place.slot, stack && unstarred(stack)));
      } else {
        const old = worn[place.slot];
        const aside = (bag.aside ?? []).filter(({ item }) => item !== old);
        bag = composed(bag, bag.slots ?? [], stack ? [...aside, unstarred(stack)] : aside);
        worn = { ...worn, [place.slot]: stack?.item ?? null };
      }
    },
    pour(target, stack) {
      const inventory = target.at === "bag" ? bag : shelves.get(target.storage);
      if (!inventory) return { left: stack.count, at: null };
      const size = target.at === "bag" ? bagSize(content, player) : storageSize(content, inventory);
      const { inventory: filled, left } = putIn(content, inventory, target.at === "bag" ? stack : unstarred(stack), size);
      const slot = (filled.slots ?? []).findIndex((there, index) => there !== (inventory.slots?.[index] ?? null));
      if (target.at === "bag") bag = filled;
      else shelves.set(target.storage, filled);
      if (slot < 0) return { left, at: null };
      return { left, at: target.at === "bag" ? { at: "bag", slot } : { at: "storage", storage: target.storage, slot } };
    },
    commit() {
      for (const [id, inventory] of shelves) setStorage(step, id, inventory);
      const gone = Object.entries(before.counts).flatMap(([item, count]) => (count > (bag.counts[item] ?? 0) ? [{ item, count: count - (bag.counts[item] ?? 0) }] : []));
      updatePlayer(step, player.id, { ...withBag({ ...player, worn }, bag), ...lessFresh(player.gathered, gone) });
    },
  };
}

const storagesIn = (...places: readonly (ItemPlace | ItemTarget)[]) => [...new Set(places.flatMap((place) => (place.at === "storage" ? [place.storage] : [])))];
const isAmount = (count: number) => Number.isInteger(count) && count > 0;
const isSlot = (stack: SlotStack | null | undefined): stack is SlotStack | null => stack !== undefined;

/** Was dort liegt, wenn es noch das ist, was die Oberfläche gesehen hat. */
function seenAt(desk: Desk, { from, item, count }: Command<"moveItem" | "sendItem" | "dropItem">): SlotStack | CommandFailure {
  if (!isAmount(count)) return "unknownId";
  const there = desk.read(from);
  if (!isSlot(there)) return "unknownId";
  return there && there.item === item && there.count >= count ? there : "missingItems";
}

export function moveItem(step: Step, player: PlayerState, command: Command<"moveItem">): CommandFailure | null {
  const { from, to, item, count } = command;
  const { content } = step;
  const desk = openDesk(step, player, storagesIn(from, to));
  if (typeof desk === "string") return desk;
  const moved = seenAt(desk, command);
  if (typeof moved === "string") return moved;
  const there = desk.read(to);
  if (!isSlot(there)) return "unknownId";
  if (isSamePlace(from, to)) return null;
  const fitsAt = (place: ItemPlace, id: ItemId) => place.at !== "worn" || slotOf(content.items.find((known) => known.id === id)) === place.slot;
  if (!fitsAt(to, item)) return "wrongPlace";
  const limit = to.at === "worn" ? 1 : stackLimit(content, item);

  let part = Math.min(count, limit);
  if (there && isSameKind(there, moved)) {
    part = Math.min(count, limit - there.count);
    if (part <= 0) return "noSpace";
    desk.write(from, resized(moved, moved.count - part));
    desk.write(to, { ...there, count: there.count + part, ...(moved.isStarred && { isStarred: true }) });
  } else if (!there) {
    desk.write(from, resized(moved, moved.count - part));
    desk.write(to, { ...moved, count: part });
  } else {
    // Tauschen geht nur mit dem ganzen Stapel, sonst hätte das andere keinen Platz.
    if (part < moved.count) return "noSpace";
    if (!fitsAt(from, there.item)) return "wrongPlace";
    desk.write(from, null);
    desk.write(to, moved);
    desk.write(from, there);
  }
  desk.commit();
  emit(step, "itemMoved", { player: player.id, item, count: part, from, to });
  return null;
}

export function sendItem(step: Step, player: PlayerState, command: Command<"sendItem">): CommandFailure | null {
  const { from, to, item, count } = command;
  if (to.at === "worn") {
    const def = step.content.items.find((known) => known.id === item);
    // Eine Waffe steckt man an ihren Platz, ihr Fach behält sie.
    if (from.at === "bag" && (def?.kind === "weapon" || def?.kind === "gadget")) {
      const desk = openDesk(step, player, []);
      const armed = typeof desk === "string" ? desk : seenAt(desk, command);
      return typeof armed === "string" ? armed : equip(step, player, item);
    }
    const slot = slotOf(def);
    return slot ? moveItem(step, player, { type: "moveItem", from, to: { at: "worn", slot }, item, count: 1 }) : "wrongPlace";
  }
  const desk = openDesk(step, player, storagesIn(from, to));
  if (typeof desk === "string") return desk;
  const moved = seenAt(desk, command);
  if (typeof moved === "string") return moved;
  if (from.at === to.at && (from.at !== "storage" || to.at !== "storage" || from.storage === to.storage)) return null;
  desk.write(from, resized(moved, moved.count - count));
  const { left, at } = desk.pour(to, { ...moved, count });
  if (!at) return "noSpace";
  // Der Platz ist eben frei geworden oder hat noch den Rest davon, also passt zurück, was übrig ist.
  if (left > 0) desk.write(from, { ...moved, count: moved.count - count + left });
  desk.commit();
  emit(step, "itemMoved", { player: player.id, item, count: count - left, from, to: at });
  return null;
}

export function sortItems(step: Step, player: PlayerState, { in: target }: Command<"sortItems">): CommandFailure | null {
  if (target.at === "bag") updatePlayer(step, player.id, withBag(player, sorted(step.content, player.inventory)));
  else {
    const storage = reachable(step, player, target.storage);
    if (typeof storage === "string") return storage;
    setStorage(step, storage.id, sorted(step.content, storage.inventory));
  }
  emit(step, "itemsSorted", { player: player.id, in: target });
  return null;
}

export function starItem(step: Step, player: PlayerState, { slot, item, isStarred }: Command<"starItem">): CommandFailure | null {
  const { inventory } = player;
  const there = slotAt(inventory, slot);
  if (!there || there.item !== item) return "missingItems";
  updatePlayer(step, player.id, { inventory: withSlot(inventory, slot, { ...unstarred(there), ...(isStarred === true && { isStarred: true }) }) });
  return null;
}

export function dropItem(step: Step, player: PlayerState, command: Command<"dropItem">): CommandFailure | null {
  if (isImportant(step.content, command.item)) return "isImportant";
  const desk = openDesk(step, player, storagesIn(command.from));
  if (typeof desk === "string") return desk;
  const thrown = seenAt(desk, command);
  if (typeof thrown === "string") return thrown;
  desk.write(command.from, resized(thrown, thrown.count - command.count));
  desk.commit();
  lay(step, { ...thrown, count: command.count }, player.position, { by: player.id, noSpace: false });
  return null;
}

/** Zieht das beste Stück davon an. Was dort war, kommt an seinen Platz in der Tasche. */
export function wear(step: Step, player: PlayerState, item: ItemId): CommandFailure | null {
  const slot = slotOf(step.content.items.find((known) => known.id === item));
  if (!slot) return "unknownId";
  if (player.worn?.[slot] === item) return null;
  const { slots = [] } = player.inventory;
  const best = bestPiece(player.inventory, item);
  const index = slots.findIndex((stack) => stack?.item === item && isSamePiece(stack.piece, best));
  return index < 0 ? "missingItems" : moveItem(step, player, { type: "moveItem", from: { at: "bag", slot: index }, to: { at: "worn", slot }, item, count: 1 });
}

export function takeOff(step: Step, player: PlayerState, slot: WornSlot): CommandFailure | null {
  if (!WORN_SLOTS.includes(slot)) return "unknownId";
  const item = player.worn?.[slot];
  return item ? sendItem(step, player, { type: "sendItem", from: { at: "worn", slot }, to: { at: "bag" }, item, count: 1 }) : null;
}
