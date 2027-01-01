import {
  MAX_STORAGE_NAME,
  STORAGE_COLORS,
  type CommandFailure,
  type CostPart,
  type GameContent,
  type GameState,
  type InventoryState,
  type ItemId,
  type ItemStack,
  type PlacedId,
  type PlayerId,
  type PlayerState,
  type SlotStack,
  type StorageState,
  type TilePos,
} from "../contracts";
import { putIn, putInBag, storageSize } from "./bag";
import { lessFresh, useUp, withBag } from "./carrying";
import { addItems, countOf, lift, sourcesOf, stackAt, takeOut, unstarred, type Source } from "./inventory";
import { gapTo, isInHarbor, isInHarborAt, middleDistance } from "./objects";
import { canReachTo } from "./sight";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import type { World } from "./world";

const storagesOf = ({ placed = [] }: GameState) => placed.filter((thing): thing is StorageState => thing.kind === "storage");

export interface NearbyStorage {
  readonly storage: StorageState;
  readonly isAimed: boolean;
  /** Abstand zur Mitte der Figur, damit sich zeigt, ob ein anderes Ding näher ist. */
  readonly distance: number;
}

const isInReach = ({ tuning }: GameContent, world: World, player: PlayerState, at: TilePos) =>
  gapTo(player, at, tuning.player) <= tuning.player.reach && canReachTo(world, player, at, tuning.player);

/** Die Truhe, auf die man zeigt, sonst die nächste. */
export function nearbyStorage(content: GameContent, state: GameState, world: World, player: PlayerState): NearbyStorage | null {
  const { aim } = player.control.lastInput;
  const [first] = storagesOf(state)
    .filter((storage) => isInReach(content, world, player, storage))
    .map((storage) => ({
      storage,
      isAimed: aim !== undefined && Math.floor(aim.x) === storage.x && Math.floor(aim.y) === storage.y,
      distance: middleDistance(player, storage, content.tuning.player),
    }))
    .toSorted((a, b) => Number(b.isAimed) - Number(a.isAimed) || a.distance - b.distance);
  return first ?? null;
}

export function setStorage(step: Step, id: PlacedId, inventory: InventoryState): void {
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === id && thing.kind === "storage" ? { ...thing, inventory } : thing)) };
}

/** Die Truhe, wenn die Figur hinkommt, sonst der Grund, warum nicht. */
export function reachable(step: Step, player: PlayerState, id: PlacedId): StorageState | CommandFailure {
  const storage = storagesOf(step.state).find((candidate) => candidate.id === id);
  if (!storage) return "unknownId";
  return isInReach(step.content, step.worldOf(step.state), player, storage) ? storage : "wrongPlace";
}

const isAmount = (count: number) => Number.isInteger(count) && count > 0;

/** Alles darf hinein, nur nicht, was man für Aufgaben, Schleusen oder Bosse braucht. */
export const isStorable = ({ items }: GameContent, id: ItemId) => items.some((item) => item.id === id && !item.isImportant && item.kind !== "bag");

interface Wanted {
  readonly source: Source;
  readonly count: number;
}

/** So viel davon und woher, höchstens `count`. */
function wantedFrom(inventory: InventoryState, item: ItemId, count: number): readonly Wanted[] {
  let open = count;
  return sourcesOf(inventory, item).flatMap((source) => {
    const part = Math.min(open, stackAt(inventory, source)?.count ?? 0);
    open -= part;
    return part > 0 ? [{ source, count: part }] : [];
  });
}

/** Trägt Stück für Stück von einer Seite auf die andere, so viel Platz hat. Der Rest bleibt, wo er ist. */
function carryOver(from: InventoryState, to: InventoryState, wanted: readonly Wanted[], put: (to: InventoryState, stack: SlotStack) => { readonly inventory: InventoryState; readonly left: number }) {
  const moved = new Map<ItemId, number>();
  let [giver, taker] = [from, to];
  for (const { source, count } of wanted) {
    const stack = stackAt(giver, source);
    if (!stack) continue;
    const { inventory, left } = put(taker, { ...stack, count });
    if (left === count) continue;
    taker = inventory;
    giver = lift(giver, source, count - left);
    moved.set(stack.item, (moved.get(stack.item) ?? 0) + count - left);
  }
  return { from: giver, to: taker, items: [...moved].map(([item, count]) => ({ item, count })) };
}

function putAway(step: Step, player: PlayerState, { id, inventory: shelf }: StorageState, wanted: readonly Wanted[]): CommandFailure | null {
  if (wanted.length === 0) return "missingItems";
  const size = storageSize(step.content, shelf);
  const { from, to, items } = carryOver(player.inventory, shelf, wanted, (storage, stack) => putIn(step.content, storage, unstarred(stack), size));
  if (items.length === 0) return "noSpace";
  updatePlayer(step, player.id, { ...withBag(player, from), ...lessFresh(player.gathered, items) });
  setStorage(step, id, to);
  emit(step, "itemsStored", { player: player.id, storage: id, items });
  return null;
}

export function storeItem(step: Step, player: PlayerState, { storage: id, item, count }: ItemStack & { readonly storage: PlacedId }): CommandFailure | null {
  if (!isAmount(count) || !step.content.items.some((known) => known.id === item)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  if (!isStorable(step.content, item)) return "isImportant";
  return putAway(step, player, storage, wantedFrom(player.inventory, item, count));
}

/** „Gleiches einräumen“. Was man trägt, in der Hand hat oder zum Arbeiten braucht, bleibt da, ebenso alles mit einem Stern. */
export function storeMatching(step: Step, player: PlayerState, id: PlacedId): CommandFailure | null {
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const inUse = new Set<ItemId | null>(Object.values(player.fighter?.equipment ?? {}));
  const isTool = (item: ItemId) => step.content.items.some((known) => known.id === item && known.kind === "tool");
  const wanted = (player.inventory.slots ?? []).flatMap((stack, index) =>
    stack && !stack.isStarred && countOf(storage.inventory, stack.item) > 0 && !inUse.has(stack.item) && !isTool(stack.item)
      ? [{ source: { from: "slots", index } as const, count: stack.count }]
      : [],
  );
  return putAway(step, player, storage, wanted);
}

export function takeItem(step: Step, player: PlayerState, { storage: id, item, count }: ItemStack & { readonly storage: PlacedId }): CommandFailure | null {
  if (!isAmount(count)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const wanted = wantedFrom(storage.inventory, item, count);
  if (wanted.length === 0) return "missingItems";
  const { from, to, items } = carryOver(storage.inventory, player.inventory, wanted, (bag, stack) => putInBag(step.content, { ...player, inventory: bag }, stack));
  if (items.length === 0) return "noSpace";
  setStorage(step, id, from);
  // Was schon einmal verstaut war, gilt als sicher und bleibt bei keiner Ohnmacht liegen.
  updatePlayer(step, player.id, withBag(player, to));
  emit(step, "itemsTaken", { player: player.id, storage: id, items });
  return null;
}

export function labelStorage(step: Step, player: PlayerState, { storage: id, name, color }: Pick<StorageState, "color"> & { readonly storage: PlacedId; readonly name: string }): CommandFailure | null {
  const text = typeof name === "string" ? name.trim() : null;
  if (text === null || text.length > MAX_STORAGE_NAME || !color || !STORAGE_COLORS.includes(color)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const { name: _old, ...unnamed } = storage;
  const labeled: StorageState = { ...unnamed, ...(text !== "" && { name: text }), color };
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === id ? labeled : thing)) };
  return null;
}

/** Diese Truhen zählen beim Craften mit: alle in der Nähe, und im Hafen alle, die dort stehen. Wer am Amboss arbeitet, zählt von dort, wo er anfing. */
export function countedFor(content: GameContent, state: GameState, here: PlayerState): readonly StorageState[] {
  const from = here.handiwork?.from;
  const player = from ? { ...here, position: from } : here;
  const { stationReach = -1, player: tuning } = content.tuning;
  const isHome = isInHarbor(content, state, player);
  return storagesOf(state).filter((storage) => (isHome && isInHarborAt(content, state, { x: storage.x + 0.5, y: storage.y + 0.5 })) || gapTo(player, storage, tuning) <= stationReach);
}

/** Zuletzt gezählt, je Tasche. Die Oberfläche fragt in jedem Bild und merkt an derselben Antwort, dass sich nichts geändert hat. */
const counted = new WeakMap<InventoryState, { readonly from: readonly InventoryState[]; readonly stock: InventoryState }>();

/** Alles, womit diese Figur gerade craften kann: ihre Tasche und die Truhen, die mitzählen. */
export function stockOf(content: GameContent, state: GameState, player: PlayerState): InventoryState {
  const from = countedFor(content, state, player).map(({ inventory }) => inventory);
  const known = counted.get(player.inventory);
  if (known && known.from.length === from.length && known.from.every((inventory, index) => inventory === from[index])) return known.stock;
  const stock = from.flatMap(({ counts }) => Object.entries(counts)).reduce<InventoryState>((sum, [item, count]) => addItems(sum, { item, count }), player.inventory);
  counted.set(player.inventory, { from, stock });
  return stock;
}

/** Woher jede Zutat käme. Fehlt etwas, ergeben `fromBag` und `fromStorage` zusammen weniger als `count`. */
export function costParts(content: GameContent, state: GameState, player: PlayerState, cost: readonly ItemStack[]): CostPart[] {
  const stock = stockOf(content, state, player);
  return cost.map(({ item, count }) => {
    const have = countOf(stock, item);
    const fromBag = Math.min(count, countOf(player.inventory, item));
    return { item, count, have, fromBag, fromStorage: Math.min(count, have) - fromBag };
  });
}

/** Zahlt aus der Tasche und den Rest aus den Truhen. `false`: Es fehlt etwas, dann bleibt alles, wo es ist. */
export function pay(step: Step, id: PlayerId, cost: readonly ItemStack[]): boolean {
  const player = findPlayer(step.state, id);
  if (!player) return false;
  const parts = costParts(step.content, step.state, player, cost);
  if (parts.some(({ count, have }) => have < count)) return false;
  const paid = useUp(player, parts.map(({ item, fromBag }) => ({ item, count: fromBag })).filter(({ count }) => count > 0));
  if (!paid) return false;
  const open = new Map(parts.map(({ item, fromStorage }) => [item, fromStorage]));
  for (const storage of countedFor(step.content, step.state, player)) {
    const taken = [...open].map(([item, count]) => ({ item, count: Math.min(count, countOf(storage.inventory, item)) })).filter(({ count }) => count > 0);
    if (taken.length === 0) continue;
    setStorage(step, storage.id, taken.reduce((inventory, stack) => takeOut(inventory, stack) ?? inventory, storage.inventory));
    for (const { item, count } of taken) open.set(item, (open.get(item) ?? 0) - count);
  }
  updatePlayer(step, id, paid);
  return true;
}
