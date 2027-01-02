/** Passt Taschen, Truhen und Getragenes eines geladenen Stands an die heutigen Inhalte an. Was nicht mehr hineinpasst, steht am Hafen. */
import type { FixtureDef, GameContent, GameState, InventoryState, ItemId, ItemStack, KeptItems, PlayerState, SlotStack, StorageState, WornSlot, WornState } from "../contracts";
import { bagSize, emptyStorage, heaps, isImportant, onto, putIn, shelved, stackLimit, storageSize } from "./bag";
import { withBag } from "./carrying";
import { formerlyWorn, slotOf } from "./clothes";
import { composed, unstarred } from "./inventory";
import { harborTile, layAtSpawn, unusedId, withSpotKept } from "./harborRoom";
import { isInHarborAt } from "./objects";
import type { World } from "./world";

interface Fitted {
  readonly player: PlayerState;
  readonly left: readonly SlotStack[];
}

/** `loose`: Das lag bisher woanders und gehört jetzt der ersten Figur. */
export function fitBags(content: GameContent, state: GameState, world: World, loose: readonly SlotStack[]): GameState {
  const isKnown = ({ item, count }: SlotStack) => count > 0 && content.items.some(({ id, kind }) => id === item && kind !== "bag");
  const important: SlotStack[] = [];
  const placed = state.placed?.map((thing) => {
    if (thing.kind !== "storage") return thing;
    const shelf = fitShelf(content, thing.inventory, isKnown);
    important.push(...shelf.important);
    return { ...thing, inventory: shelf.inventory };
  });
  const fitted = state.players.map((player, index) => fitPlayer(content, player, index === 0 ? [...loose, ...important].filter(isKnown) : [], isKnown));
  const next = { ...state, ...(placed && { placed }), players: fitted.map(({ player }) => player) };
  const left = fitted.flatMap(({ left: over }) => over);
  return withNote(next, keepAtHarbor(content, next, world, left), left, isKnown);
}

const withIds = (known: readonly string[] = [], more: readonly { readonly id: string }[]): readonly string[] => [...new Set([...known, ...more.map(({ id }) => id)])];

/** Merkt sich, was wohin kam, bis es jemand erfährt. Davor kann der Stand noch einmal gespeichert und geladen werden. */
function withNote(before: GameState, after: GameState, left: readonly SlotStack[], isKnown: (stack: ItemStack) => boolean): GameState {
  const { kept: known, ...state } = after;
  const counts = new Map<ItemId, number>();
  for (const { item, count } of [...(known?.items ?? []).filter(isKnown), ...left]) counts.set(item, (counts.get(item) ?? 0) + count);
  if (counts.size === 0) return state;
  const shelves = new Map((before.placed ?? []).map((thing) => [thing.id, thing.kind === "storage" ? thing.inventory : null]));
  const filled = (state.placed ?? []).filter((thing) => thing.kind === "storage" && thing.inventory !== shelves.get(thing.id));
  const lying = (state.drops ?? []).slice(before.drops?.length ?? 0);
  const kept: KeptItems = { storages: withIds(known?.storages, filled), drops: withIds(known?.drops, lying), items: [...counts].map(([item, count]) => ({ item, count })) };
  return { ...state, kept };
}

/** Eine Truhe behält alles, auch wenn es mehr Fächer braucht als heute erlaubt. Nur Wichtiges kommt heraus, das gehört zur Figur. */
function fitShelf(content: GameContent, inventory: InventoryState, isKnown: (stack: SlotStack) => boolean) {
  const stacks = (shelved(content, inventory).slots ?? []).map((stack) => (stack && isKnown(stack) ? stack : null));
  const isOut = (stack: SlotStack | null) => stack !== null && isImportant(content, stack.item);
  const { slots, over } = trimmed(content, stacks.map((stack) => (isOut(stack) ? null : stack)), emptyStorage(content).slots?.length ?? 0, Infinity);
  const shelf = over.reduce((chest, stack) => putIn(content, chest, stack, Infinity).inventory, composed({ counts: {} }, slots));
  return { inventory: shelf, important: stacks.filter((stack) => stack !== null && isOut(stack)).map((stack) => stack as SlotStack) };
}

/** Bringt Fächer auf heutige Zahl und Höhe. `over`: Das braucht einen neuen Platz. */
function trimmed(content: GameContent, slots: readonly (SlotStack | null)[], size: number, most: number) {
  const over: SlotStack[] = [];
  const kept = slots.map((stack, index) => {
    if (!stack) return null;
    if (index >= most) {
      over.push(stack);
      return null;
    }
    const limit = stackLimit(content, stack.item);
    if (stack.count <= limit) return stack;
    over.push({ ...stack, count: stack.count - limit });
    return { ...stack, count: limit };
  });
  const last = kept.findLastIndex((stack) => stack !== null);
  const length = Math.min(most, Math.max(size, last + 1));
  return { slots: Array.from({ length }, (_, index) => kept[index] ?? null), over };
}

function fitPlayer(content: GameContent, before: PlayerState, more: readonly SlotStack[], isKnown: (stack: SlotStack) => boolean): Fitted {
  const { bag, worn: _, ...rest } = before;
  const hasBag = bag !== undefined && content.items.some(({ id, kind }) => id === bag && kind === "bag");
  const player: PlayerState = { ...rest, ...(hasBag && { bag }) };
  const size = bagSize(content, player);
  const isOld = !before.inventory.slots;
  // Vor den Fächern trug die Figur von selbst das Beste. Das behält sie an.
  const wanted = isOld ? formerlyWorn(content, before) : (before.worn ?? {});
  // Zuerst, was man in die Hand nimmt: Reicht der Platz nicht, kommt Material in die Truhe und nicht der Haken.
  const all = isOld ? heaps(content, before.inventory) : (before.inventory.slots ?? []);
  const aside: SlotStack[] = [];
  const open: SlotStack[] = [];
  const worn: Partial<Record<WornSlot, ItemId>> = {};
  const beside = [...(isOld ? [] : (before.inventory.aside ?? [])), ...more].filter(isKnown);
  const slots = all.map((stack) => (stack && isKnown(stack) ? stack : null));

  const putOn = (from: readonly (SlotStack | null)[]) =>
    from.map((stack) => {
      const slot = stack && slotOf(content.items.find(({ id }) => id === stack.item));
      if (!stack || !slot || wanted[slot] !== stack.item || worn[slot]) return stack;
      worn[slot] = stack.item;
      aside.push({ ...unstarred(stack), count: 1 });
      return stack.count > 1 ? { ...stack, count: stack.count - 1 } : null;
    });
  const dressed = putOn(beside);
  // Nur in alten Ständen liegt das Getragene noch bei den anderen Dingen.
  const packed = isOld ? putOn(slots) : slots;
  for (const stack of dressed) if (stack) (isImportant(content, stack.item) ? aside : open).push(stack);
  const inSlots = packed.map((stack) => {
    if (!stack || !isImportant(content, stack.item)) return stack;
    aside.push(stack);
    return null;
  });
  const { slots: kept, over } = trimmed(content, isOld ? [] : inSlots, size === Infinity ? 0 : size, size);
  const left: SlotStack[] = [];
  let inventory = aside.reduce((sum, stack) => composed(sum, kept, onto(sum.aside ?? [], stack)), composed({ counts: before.inventory.counts }, kept));
  for (const stack of [...(isOld ? inSlots : []), ...over, ...open]) {
    if (!stack) continue;
    const result = putIn(content, inventory, stack, size);
    inventory = result.inventory;
    if (result.left > 0) left.push({ ...stack, count: result.left });
  }
  const fitted: PlayerState = { ...player, inventory, ...((before.worn || Object.keys(worn).length > 0) && { worn: worn as WornState }) };
  return { player: left.length > 0 ? withBag(fitted, inventory) : fitted, left };
}

/** Stellt so viele Truhen an den Hafen, wie es braucht. Gibt es keinen Platz dafür, liegt es dort, wo man aufwacht. */
function keepAtHarbor(content: GameContent, before: GameState, world: World, left: readonly SlotStack[]): GameState {
  const def = content.items.find((item): item is FixtureDef => item.kind === "fixture" && item.sets === "storage");
  if (left.length === 0) return before;
  // Alte Stände bekommen ihre Werkbank erst danach, und die soll dort stehen, wo sie hingehört.
  const { state: cleared, kept: without } = withSpotKept(content, before, world, left);
  let state = cleared;
  // Gleiches zusammen, wie jeder Haufen in der Welt.
  let open: readonly SlotStack[] = left.reduce<readonly SlotStack[]>(onto, []);
  while (open.length > 0) {
    const at = def && harborTile(content, state, world, { without });
    if (!at) {
      const filled = fillChests(content, state, open);
      return layAtSpawn(content, filled.state, filled.left);
    }
    let inventory = emptyStorage(content);
    const size = inventory.slots?.length || Infinity;
    const rest: SlotStack[] = [];
    for (const stack of open) {
      const put = putIn(content, inventory, stack, size);
      inventory = put.inventory;
      if (put.left > 0) rest.push({ ...stack, count: put.left });
    }
    const chest: StorageState = { id: unusedId(`kept-${state.tick}`, state.placed ?? []), kind: "storage", item: def.id, ...at, inventory };
    state = { ...state, placed: [...(state.placed ?? []), chest] };
    open = rest;
  }
  return state;
}

/** Ist für keine neue Truhe Platz, kommt es in die, die schon im Hafen stehen. */
function fillChests(content: GameContent, state: GameState, open: readonly SlotStack[]): { readonly state: GameState; readonly left: readonly SlotStack[] } {
  let left = open;
  const placed = (state.placed ?? []).map((thing) => {
    if (thing.kind !== "storage" || left.length === 0 || !isInHarborAt(content, state, { x: thing.x + 0.5, y: thing.y + 0.5 })) return thing;
    const size = storageSize(content, thing.inventory);
    let { inventory } = thing;
    left = left.flatMap((stack) => {
      const put = putIn(content, inventory, stack, size);
      inventory = put.inventory;
      return put.left > 0 ? [{ ...stack, count: put.left }] : [];
    });
    return { ...thing, inventory };
  });
  return { state: { ...state, placed }, left };
}
