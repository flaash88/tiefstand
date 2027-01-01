/** Was eine Figur bei sich hat: dazu, weg, und was nicht mehr hineinpasst, bleibt liegen. Nichts geht dabei verloren. */
import type { DropState, FighterState, GameContent, GameEventMap, GameState, InventoryState, ItemId, ItemStack, PlayerId, PlayerState, SlotStack, Vec2 } from "../contracts";
import { bagSize, emptyBag, isImportant, putInBag, shelved } from "./bag";
import { landingSpot } from "./falling";
import { addItems, composed, countOf, lessItems, takeOut, unstarred } from "./inventory";
import { emit, findPlayer, updatePlayer, type Step } from "./step";

const NOTHING: InventoryState = { counts: {} };

/** Ohne eine Waffe in der Hand geht das Ausholen nicht weiter, ohne den Eimer auch das Füllen nicht. */
function disarmed(fighter: FighterState, inventory: InventoryState): FighterState {
  const { equipment, hand, action } = fighter;
  const isGone = (slot: keyof typeof equipment) => equipment[slot] !== null && countOf(inventory, equipment[slot]) === 0;
  const isInterrupted =
    (action?.kind === "attack" && countOf(inventory, action.weapon) === 0) || ((action?.kind === "pour" || action?.kind === "fill") && countOf(inventory, action.gadget) === 0);
  if (!isInterrupted && !isGone("melee") && !isGone("ranged") && !isGone("gadget")) return fighter;
  const isEmptyHanded = hand !== "tool" && isGone(hand);
  return {
    ...fighter,
    equipment: { melee: isGone("melee") ? null : equipment.melee, ranged: isGone("ranged") ? null : equipment.ranged, gadget: isGone("gadget") ? null : equipment.gadget },
    hand: isEmptyHanded ? "tool" : hand,
    action: isInterrupted ? null : action,
    queued: null,
  };
}

const inSlots = (stacks: InventoryState["slots"] = [], item: ItemId) => stacks.reduce((sum, stack) => sum + (stack?.item === item ? stack.count : 0), 0);

/** Ob in den Fächern irgendwo mehr Platz ist als vorher. */
function isRoomier(before: InventoryState, { slots = [] }: InventoryState): boolean {
  return slots.includes(null) || Object.keys(before.counts).some((item) => inSlots(slots, item) < inSlots(before.slots, item));
}

/** Die Figur mit dieser Tasche. Was sie nicht mehr hat, hält, baut und trägt sie auch nicht mehr. */
export function withBag(player: PlayerState, inventory: InventoryState): PlayerState {
  const { fighter, worn, selectedPlaceable } = player;
  const isWorn = (item: ItemId | null | undefined) => item != null && (inventory.aside ?? []).some((stack) => stack.item === item);
  return {
    ...player,
    inventory,
    selectedPlaceable: selectedPlaceable !== null && countOf(inventory, selectedPlaceable) > 0 ? selectedPlaceable : null,
    ...(fighter && { fighter: disarmed(fighter, inventory) }),
    ...(worn && Object.values(worn).some((item) => item !== null && !isWorn(item)) && { worn: Object.fromEntries(Object.entries(worn).filter(([, item]) => isWorn(item))) }),
    ...(player.isBagFull && isRoomier(player.inventory, inventory) && { isBagFull: false }),
  };
}

/** So viel Frisches ist danach noch dabei. Frisch Gefundenes geht zuerst weg, so bleibt alles von vorher sicher. */
export const lessFresh = (gathered: InventoryState | undefined, gone: readonly ItemStack[]): Pick<PlayerState, "gathered"> =>
  gathered ? { gathered: gone.reduce(lessItems, gathered) } : {};

/** Die Figur, nachdem sie das hergegeben hat, oder null, wenn etwas fehlt. */
export function useUp(player: PlayerState, cost: readonly ItemStack[]): PlayerState | null {
  let { inventory } = player;
  for (const stack of cost) {
    const left = takeOut(inventory, stack);
    if (!left) return null;
    inventory = left;
  }
  return { ...withBag(player, inventory), ...lessFresh(player.gathered, cost) };
}

/** Legt es der Figur in die Tasche und den Rest in die Welt, an `at` oder vor ihre Füße. Liefert, wie viel sie jetzt hat. */
export function give(step: Step, id: PlayerId, stack: SlotStack, at?: Vec2): number {
  const player = findPlayer(step.state, id);
  if (!player || stack.count <= 0) return 0;
  const def = step.content.items.find((item) => item.id === stack.item);
  if (def?.kind === "bag") {
    wearBag(step, player, def.id);
    return stack.count;
  }
  const { inventory, left } = putInBag(step.content, player, stack);
  updatePlayer(step, id, withBag(player, inventory));
  if (left > 0) {
    lay(step, { ...stack, count: left }, at ?? player.position, { by: id, noSpace: true });
    sayFull(step, id, stack.item);
  }
  return stack.count - left;
}

/** Sagt es einmal, bis wieder Platz war. `isAsked`: Jemand hat es eben mit einer Taste versucht, dann braucht es jedes Mal eine Antwort. */
export function sayFull(step: Step, id: PlayerId, item: ItemId, isAsked = false): void {
  if (findPlayer(step.state, id)?.isBagFull && !isAsked) return;
  updatePlayer(step, id, { isBagFull: true });
  emit(step, "bagFull", { player: id, item });
}

/** Legt einen Fund in die Tasche. Material kann bei einer Ohnmacht liegen bleiben, bis man damit an einem sicheren Ort war. */
export function gather(step: Step, id: PlayerId, stack: SlotStack, at?: Vec2): number {
  const count = give(step, id, stack, at);
  const player = findPlayer(step.state, id);
  const isMaterial = step.content.items.some((item) => item.id === stack.item && item.kind === "material");
  if (player && isMaterial && count > 0) updatePlayer(step, id, { gathered: addItems(player.gathered ?? NOTHING, { item: stack.item, count }) });
  return count;
}

/**
 * Ein neuer Fund. Gemeldet wird nur, was wirklich in der Tasche ist, der Rest liegt schon als `itemDropped` da. `place`: Dort bleibt er
 * liegen. `isSafe`: Er bleibt auch bei einer Ohnmacht.
 */
export function find(step: Step, id: PlayerId, { item, count }: ItemStack, about: Pick<GameEventMap["itemCollected"], "source" | "at" | "mark">, { place, isSafe = false }: { readonly place?: Vec2; readonly isSafe?: boolean } = {}): void {
  const landed = (isSafe ? give : gather)(step, id, { item, count }, place ?? about.at);
  if (landed > 0) emit(step, "itemCollected", { player: id, item, count: landed, ...about });
}

/** Eine größere Tasche trägt man sofort. Eine kleinere bleibt zu Hause, so verliert niemand Fächer. */
function wearBag(step: Step, player: PlayerState, bag: ItemId): void {
  const size = bagSize(step.content, { bag });
  if (size <= bagSize(step.content, player)) return;
  const slots = player.inventory.slots ?? [];
  const more = Number.isFinite(size) ? Array.from({ length: Math.max(0, size - slots.length) }, () => null) : [];
  updatePlayer(step, player.id, { ...withBag(player, composed(player.inventory, [...slots, ...more], player.inventory.aside)), bag, isBagFull: false });
}

/** Legt etwas in die Welt. Dort bleibt es, bis es jemand aufhebt. */
export function lay(step: Step, laid: SlotStack, at: Vec2, { by, noSpace }: { readonly by: PlayerId; readonly noSpace: boolean }): void {
  const stack = unstarred(laid);
  const { drops = [], tick } = step.state;
  const taken = new Set(drops.map(({ id }) => id));
  let number = 0;
  while (taken.has(`${tick}-${number}`)) number++;
  // Was nicht hineinpasst, darf man sofort holen, sobald Platz ist. Weggeworfenes erst, wenn man einmal weg war.
  const drop: DropState = { id: `${tick}-${number}`, position: landingSpot(step.content, step.state, at), stack, ...(!noSpace && { leftBy: by }) };
  step.state = { ...step.state, drops: [...drops, drop] };
  emit(step, "itemDropped", { player: by, item: stack.item, count: stack.count, drop: drop.id, at: drop.position, noSpace });
}

const isOld = ({ inventory }: { readonly inventory: InventoryState }): boolean => !inventory.slots;

/** Gibt jeder Tasche und Truhe Fächer, die noch keine hat. Passt dabei etwas nicht, bekommt sie so viele, wie es braucht. */
export function unpack(content: GameContent, state: GameState): GameState {
  const { placed } = state;
  const hasOldStorage = placed?.some((thing) => thing.kind === "storage" && isOld(thing)) ?? false;
  if (!hasOldStorage && !state.players.some(isOld)) return state;
  return {
    ...state,
    players: state.players.map((player) => (isOld(player) ? { ...player, inventory: unpacked(content, player) } : player)),
    ...(placed && { placed: placed.map((thing) => (thing.kind === "storage" ? { ...thing, inventory: shelved(content, thing.inventory) } : thing)) }),
  };
}

/** Räumt eine Tasche ohne Fächer ein: Getragenes und Wichtiges daneben, sonst zuerst, was man in die Hand nimmt. */
function unpacked(content: GameContent, { inventory: { counts }, worn = {}, bag }: PlayerState): InventoryState {
  const aside: SlotStack[] = [];
  const open: Record<ItemId, number> = { ...counts };
  for (const item of Object.values(worn)) {
    if (item === null || item === undefined || !open[item]) continue;
    aside.push({ item, count: 1 });
    open[item]--;
  }
  for (const [item, count] of Object.entries(open)) {
    if (!isImportant(content, item) || count === 0) continue;
    aside.push({ item, count });
    open[item] = 0;
  }
  const rest = shelved(content, { counts: Object.fromEntries(Object.entries(open).filter(([, count]) => count > 0)) }, bagSize(content, { bag }));
  return composed({ counts }, rest.slots ?? emptyBag(content, {}).slots ?? [], aside);
}
