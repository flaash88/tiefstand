/** Fächer von Tasche und Truhe, siehe SPIELBUCH.md, Abschnitt 8. Hier wird nur gerechnet, den Zustand ändern `carrying` und `moving`. */
import type { GameContent, InventoryState, ItemId, PlayerState, SlotStack } from "../contracts";
import { composed, isSameKind, resized, unstarred, worthOf } from "./inventory";

const defOf = ({ items }: Pick<GameContent, "items">, id: ItemId) => items.find((item) => item.id === id);

/** So viele davon gehen in ein Fach. */
export function stackLimit(content: GameContent, id: ItemId): number {
  const { bag } = content.tuning;
  const def = defOf(content, id);
  if (!bag || !def) return Infinity;
  return def.stack ?? bag.stacks[def.kind] ?? 1;
}

/** Gehört zu einer Aufgabe, einer Schleuse oder einem Boss. */
export const isImportant = (content: GameContent, id: ItemId): boolean => defOf(content, id)?.isImportant ?? false;

/** Fächer der Tasche. Ohne `BagTuning` sind es beliebig viele. */
export function bagSize(content: Pick<GameContent, "items" | "tuning">, { bag }: Pick<PlayerState, "bag">): number {
  const own = bag === undefined ? undefined : defOf(content, bag);
  const first = content.tuning.bag?.slots ?? Infinity;
  return own?.kind === "bag" ? Math.max(first, own.slots) : first;
}

/** Leere Fächer. Sind es beliebig viele, entstehen sie erst beim Hineinlegen. */
const emptySlots = (size: number): null[] => (Number.isFinite(size) ? Array.from({ length: size }, () => null) : []);

export const emptyBag = (content: Pick<GameContent, "items" | "tuning">, player: Pick<PlayerState, "bag">): InventoryState => composed({ counts: {} }, emptySlots(bagSize(content, player)));
export const emptyStorage = (content: GameContent): InventoryState => composed({ counts: {} }, emptySlots(content.tuning.bag?.storageSlots ?? Infinity));

interface Placed {
  readonly inventory: InventoryState;
  /** So viele hatten keinen Platz mehr. */
  readonly left: number;
}

/** Legt so viel hinein, wie passt: zuerst auf angefangene Stapel, dann in das erste freie Fach. `size`: so viele Fächer darf es geben. */
export function putIn(content: GameContent, inventory: InventoryState, stack: SlotStack, size: number): Placed {
  const limit = stackLimit(content, stack.item);
  const before = inventory.slots ?? [];
  // Mehr Fächer entstehen nur, wo es beliebig viele gibt oder die Tasche größer geworden ist.
  const more = Math.max(0, Math.min(size - before.length, Math.max(1, Math.ceil(stack.count / limit))));
  const slots: (SlotStack | null)[] = [...before, ...Array.from({ length: more }, () => null)];
  let left = stack.count;
  const fill = (index: number, room: number, there: SlotStack | null) => {
    const part = Math.min(left, room);
    if (part <= 0) return;
    left -= part;
    slots[index] = there ? { ...there, count: there.count + part } : { ...stack, count: part };
  };
  for (const [index, there] of slots.entries()) if (there && isSameKind(there, stack)) fill(index, limit - there.count, there);
  for (const [index, there] of slots.entries()) if (!there) fill(index, limit, null);
  // Was davon leer blieb, war nicht nötig.
  while (slots.length > before.length && slots.at(-1) === null) slots.pop();
  return { inventory: left === stack.count ? inventory : composed(inventory, slots, inventory.aside), left };
}

/** Wie `putIn`, für die Tasche einer Figur: Wichtiges braucht dort keinen Platz. */
export function putInBag(content: GameContent, player: Pick<PlayerState, "bag" | "inventory">, stack: SlotStack): Placed {
  const { inventory } = player;
  if (!isImportant(content, stack.item)) return putIn(content, inventory, stack, bagSize(content, player));
  return { inventory: composed(inventory, inventory.slots ?? [], onto(inventory.aside ?? [], stack)), left: 0 };
}

/** Legt es zu dem, was keinen Platz braucht. */
export function onto(aside: readonly SlotStack[], stack: SlotStack): SlotStack[] {
  const same = aside.findIndex((other) => isSameKind(other, stack));
  return same < 0 ? [...aside, unstarred(stack)] : aside.map((other, index) => (index === same ? { ...other, count: other.count + stack.count } : other));
}

/** In dieser Folge räumt das Spiel ein. */
const KINDS = ["tool", "weapon", "gadget", "clothing", "food", "placeable", "fixture", "material", "bag"];
const orderOf = ({ items }: GameContent) => new Map(items.map(({ id, kind }, index) => [id, KINDS.indexOf(kind) * items.length + index]));

/** Bloße Mengen, von jedem Ding ein einziger Haufen, in der Folge des Spiels. */
export function heaps(content: GameContent, { counts }: InventoryState): readonly SlotStack[] {
  const order = orderOf(content);
  return Object.entries(counts)
    .map(([item, count]) => ({ item, count }))
    .toSorted((a, b) => (order.get(a.item) ?? 0) - (order.get(b.item) ?? 0));
}

/** Verteilt bloße Mengen auf `size` Fächer. Reichen sie nicht, werden es mehr, damit nichts herausfällt. */
export function shelved(content: GameContent, inventory: InventoryState, size = content.tuning.bag?.storageSlots ?? Infinity): InventoryState {
  if (inventory.slots) return inventory;
  return heaps(content, inventory).reduce((chest, stack) => putIn(content, chest, stack, Infinity).inventory, composed({ counts: inventory.counts }, emptySlots(size)));
}
export const storageSize = (content: GameContent, { slots = [] }: InventoryState): number => Math.max(slots.length, content.tuning.bag?.storageSlots ?? Infinity);

/** Räumt einmal auf: gleiches zusammen, in Gruppen, Lücken ans Ende. Was einen Stern hat, bleibt genau dort, wo es ist. */
export function sorted(content: GameContent, inventory: InventoryState): InventoryState {
  const { slots = [], aside } = inventory;
  const order = orderOf(content);
  const merged: SlotStack[] = [];
  for (const stack of slots) {
    if (!stack || stack.isStarred) continue;
    const limit = stackLimit(content, stack.item);
    let { count } = stack;
    for (const [index, other] of merged.entries()) {
      if (!isSameKind(other, stack)) continue;
      const part = Math.min(count, limit - other.count);
      merged[index] = { ...other, count: other.count + part };
      count -= part;
    }
    const rest = resized(stack, count);
    if (rest) merged.push(rest);
  }
  const queue = merged.toSorted((a, b) => (order.get(a.item) ?? 0) - (order.get(b.item) ?? 0) || worthOf(b.piece) - worthOf(a.piece) || b.count - a.count);
  return composed(inventory, slots.map((stack) => (stack?.isStarred ? stack : (queue.shift() ?? null))), aside);
}
