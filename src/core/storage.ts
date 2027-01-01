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
  type StorageState,
  type TilePos,
} from "../contracts";
import { useUp } from "./bundles";
import { addItems, payItems } from "./inventory";
import { gapTo, isInHarbor, isInHarborAt, middleDistance } from "./objects";
import { canReachTo } from "./sight";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import type { World } from "./world";

const storagesOf = ({ placed = [] }: GameState) => placed.filter((thing): thing is StorageState => thing.kind === "storage");
const countOf = ({ counts }: InventoryState, item: ItemId) => counts[item] ?? 0;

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

function setStorage(step: Step, changed: StorageState): void {
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === changed.id ? changed : thing)) };
}

/** Die Truhe, wenn die Figur hinkommt, sonst der Grund, warum nicht. */
function reachable(step: Step, player: PlayerState, id: PlacedId): StorageState | CommandFailure {
  const storage = storagesOf(step.state).find((candidate) => candidate.id === id);
  if (!storage) return "unknownId";
  return isInReach(step.content, step.worldOf(step.state), player, storage) ? storage : "wrongPlace";
}

const isAmount = (count: number) => Number.isInteger(count) && count > 0;

/** Werkzeug, Waffen und Hilfsmittel bleiben bei der Figur: Davon hat jeder nur eines. */
export const isStorable = ({ items }: GameContent, id: ItemId) => items.some((item) => item.id === id && item.kind !== "tool" && item.kind !== "weapon" && item.kind !== "gadget" && item.kind !== "clothing");

function putIn(step: Step, player: PlayerState, storage: StorageState, items: readonly ItemStack[]): CommandFailure | null {
  const left = useUp(player, items);
  if (!left || items.length === 0) return "missingItems";
  const { selectedPlaceable } = player;
  const isStillThere = selectedPlaceable !== null && countOf(left.inventory, selectedPlaceable) > 0;
  updatePlayer(step, player.id, { ...left, selectedPlaceable: isStillThere ? selectedPlaceable : null });
  setStorage(step, { ...storage, inventory: items.reduce(addItems, storage.inventory) });
  emit(step, "itemsStored", { player: player.id, storage: storage.id, items });
  return null;
}

export function storeItem(step: Step, player: PlayerState, { storage: id, item, count }: ItemStack & { readonly storage: PlacedId }): CommandFailure | null {
  if (!isAmount(count) || !step.content.items.some((known) => known.id === item)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  if (!isStorable(step.content, item)) return "notReady";
  const carried = Math.min(count, countOf(player.inventory, item));
  return putIn(step, player, storage, carried > 0 ? [{ item, count: carried }] : []);
}

/** „Gleiches einräumen“ */
export function storeMatching(step: Step, player: PlayerState, id: PlacedId): CommandFailure | null {
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const items = Object.entries(player.inventory.counts)
    .map(([item, count]) => ({ item, count }))
    .filter(({ item, count }) => count > 0 && countOf(storage.inventory, item) > 0 && isStorable(step.content, item));
  return putIn(step, player, storage, items);
}

export function takeItem(step: Step, player: PlayerState, { storage: id, item, count }: ItemStack & { readonly storage: PlacedId }): CommandFailure | null {
  if (!isAmount(count)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const taken = { item, count: Math.min(count, countOf(storage.inventory, item)) };
  const inventory = payItems(storage.inventory, [taken]);
  if (!inventory || taken.count === 0) return "missingItems";
  setStorage(step, { ...storage, inventory });
  // Was schon einmal verstaut war, gilt als sicher und bleibt bei keiner Ohnmacht liegen.
  updatePlayer(step, player.id, { inventory: addItems(player.inventory, taken) });
  emit(step, "itemsTaken", { player: player.id, storage: id, items: [taken] });
  return null;
}

export function labelStorage(step: Step, player: PlayerState, { storage: id, name, color }: Pick<StorageState, "color"> & { readonly storage: PlacedId; readonly name: string }): CommandFailure | null {
  const text = typeof name === "string" ? name.trim() : null;
  if (text === null || text.length > MAX_STORAGE_NAME || !color || !STORAGE_COLORS.includes(color)) return "unknownId";
  const storage = reachable(step, player, id);
  if (typeof storage === "string") return storage;
  const { name: _old, ...unnamed } = storage;
  setStorage(step, { ...unnamed, ...(text !== "" && { name: text }), color });
  return null;
}

/** Diese Truhen zählen beim Craften mit: die im Hafen, solange die Figur selbst dort ist. */
const countedFor = (content: GameContent, state: GameState, player: PlayerState): readonly StorageState[] =>
  isInHarbor(content, state, player) ? storagesOf(state).filter(({ x, y }) => isInHarborAt(content, state, { x: x + 0.5, y: y + 0.5 })) : [];

/** Zuletzt gezählt, je Tasche. Die Oberfläche fragt in jedem Bild und merkt an derselben Antwort, dass sich nichts geändert hat. */
const counted = new WeakMap<InventoryState, { readonly from: readonly InventoryState[]; readonly stock: InventoryState }>();

/** Alles, womit diese Figur gerade craften kann: ihre Tasche und die Truhen, die mitzählen. */
export function stockOf(content: GameContent, state: GameState, player: PlayerState): InventoryState {
  const from = countedFor(content, state, player).map(({ inventory }) => inventory);
  const known = counted.get(player.inventory);
  if (known && known.from.length === from.length && known.from.every((inventory, index) => inventory === from[index])) return known.stock;
  const stock = from.flatMap(({ counts }) => Object.entries(counts)).reduce((sum, [item, count]) => addItems(sum, { item, count }), player.inventory);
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
    const inventory = payItems(storage.inventory, taken);
    if (!inventory || taken.length === 0) continue;
    setStorage(step, { ...storage, inventory });
    for (const { item, count } of taken) open.set(item, (open.get(item) ?? 0) - count);
  }
  updatePlayer(step, id, paid);
  return true;
}
