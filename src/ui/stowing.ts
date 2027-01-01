/** Umräumen zwischen Tasche, Figur und Truhe: welcher Befehl zu welcher Geste gehört. Ohne Browser, damit es sich testen lässt. */
import type { GameCommand, GameContent, GameState, InventoryState, ItemId, ItemPlace, PlacedId, PlayerState, RecipeDef, SlotStack, StorageState, WorldView, WornSlot } from "../contracts";
import { putIn, putInBag, stackLimit } from "../core/bag";
import { slotOf } from "../core/clothes";
import { isSameKind, takeOut } from "../core/inventory";
import { gapTo } from "../core/objects";
import { canReachTo } from "../core/sight";
import { isStorable } from "../core/storage";
import { FIXED, fits, hotbarOf, put, takes, wear } from "./places";
import { countOf, itemDef } from "./views";
import type { WearSlot } from "./wardrobe";

/** Was jemand an der Maus oder in der Hand hat. `count`: alles oder die Hälfte. */
export interface Load {
  readonly item: ItemId;
  readonly count: number;
  readonly from: ItemPlace;
}

export const keyOf = (place: ItemPlace) => (place.at === "storage" ? `storage:${place.storage}:${place.slot}` : `${place.at}:${place.slot}`);
/** Flossen und Stiefel teilen sich den Platz an den Füßen, darum hängt der Platz im Kern vom Ding ab. */
export const wornPlace = (content: GameContent, slot: WearSlot, item: ItemId): ItemPlace => {
  const own = slotOf(itemDef(content, item));
  return { at: "worn", slot: own === "fins" && slot === "feet" ? "fins" : slot };
};
export const halfOf = (count: number) => Math.ceil(count / 2);

/** Passt es dorthin? `there`: was gerade dort liegt. Ein halber Stapel tauscht nicht, das andere hätte sonst keinen Platz. */
export function accepts(content: GameContent, load: Load, whole: number, to: ItemPlace, there: SlotStack | null, piece?: SlotStack["piece"]): boolean {
  if (keyOf(load.from) === keyOf(to)) return false;
  const fitsAt = (place: ItemPlace, item: ItemId) => (place.at === "worn" ? slotOf(itemDef(content, item)) === place.slot : place.at !== "storage" || isStorable(content, item));
  if (!fitsAt(to, load.item)) return false;
  if (!there) return true;
  if (isSameKind(there, { item: load.item, count: load.count, ...(piece && { piece }) })) return there.count < (to.at === "worn" ? 1 : stackLimit(content, load.item));
  return load.count === whole && fitsAt(load.from, there.item);
}

/** Genau so ein Stück trägt man schon. Ein Tausch änderte nichts. */
export function isSpare(content: GameContent, player: PlayerState, from: ItemPlace): boolean {
  const stack = stackIn(player, null, from);
  const slot = stack && slotOf(itemDef(content, stack.item));
  const worn = slot ? stackIn(player, null, { at: "worn", slot }) : null;
  return from.at === "bag" && stack !== null && worn !== null && isSameKind(worn, stack);
}

/** Ist in der Truhe für alle diese Stapel Platz? Der erste kommt in das Fach `slot` und tauscht, was dort anderes liegt. */
export function holdsAll(content: GameContent, { inventory }: StorageState, slot: number, stacks: readonly SlotStack[]): boolean {
  const { slots = [] } = inventory;
  const [first] = stacks;
  const there = slots[slot];
  const isSwap = there != null && first !== undefined && !isSameKind(there, first);
  let now: InventoryState = isSwap ? { ...inventory, slots: slots.with(slot, null) } : inventory;
  return stacks.every((stack) => {
    const { inventory: next, left } = putIn(content, now, stack, slots.length);
    now = next;
    return left === 0;
  });
}

/** Hat man etwas dabei, das beim Einräumen in diese Truhe gehört? Gleich entscheidet es der Kern: kein Stern, kein Werkzeug, nichts in der Hand. */
export function wouldStore(content: GameContent, { inventory, fighter }: PlayerState, storage: StorageState): boolean {
  const inUse = new Set<ItemId | null>(Object.values(fighter?.equipment ?? {}));
  return (inventory.slots ?? []).some((stack) => stack && !stack.isStarred && !inUse.has(stack.item) && itemDef(content, stack.item).kind !== "tool" && countOf(storage.inventory, stack.item) > 0);
}

/** Wohin Umschalt-Klick etwas schickt. `null`: Es liegt schon richtig. */
export type Sent = "worn" | "bag" | "storage" | "hotbar" | null;

/** Dorthin, wo es hingehört: an einer Truhe auf die andere Seite, sonst an die Figur, zurück in die Tasche oder auf die Schnellleiste. */
export function sentTo(content: GameContent, player: PlayerState, from: ItemPlace, item: ItemId, storage: PlacedId | null): Sent {
  if (from.at !== "bag") return "bag";
  if (storage !== null) return isStorable(content, item) ? "storage" : null;
  const def = itemDef(content, item);
  if (slotOf(def)) return isSpare(content, player, from) ? null : "worn";
  if (def.kind === "weapon" || def.kind === "gadget") return Object.values(player.fighter?.equipment ?? {}).includes(item) ? null : "worn";
  const { places } = hotbarOf(player);
  return fits(content, item, FIXED) && !places.includes(item) && places.includes(null) ? "hotbar" : null;
}

export function sending(content: GameContent, player: PlayerState, { item, count, from }: Load, storage: PlacedId | null): readonly GameCommand[] {
  const to = sentTo(content, player, from, item, storage);
  if (to === null) return [];
  if (to === "hotbar") return put(content, player, item, hotbarOf(player).places.indexOf(null) + FIXED);
  const def = itemDef(content, item);
  if (to === "worn" && (def.kind === "weapon" || def.kind === "gadget")) return wear(player, item, def.kind === "weapon" ? def.slot : "gadget");
  return [{ type: "sendItem", from, to: to === "storage" ? { at: to, storage: storage ?? "" } : { at: to }, item, count: to === "worn" ? 1 : count }];
}

/** Die Figur, als hätte sie schon in der Tasche, was sie gerade aus einer Truhe zieht. */
export const holding = (player: PlayerState, { item, count, from }: Load): PlayerState =>
  from.at === "storage" ? { ...player, inventory: { ...player.inventory, counts: { ...player.inventory.counts, [item]: countOf(player.inventory, item) + count } } } : player;

/** Legt etwas auf die Schnellleiste. Aus einer Truhe kommt es dabei zuerst in die Tasche, sonst stünde dort etwas, das man nicht hat. */
export function toBar(content: GameContent, player: PlayerState, load: Load, place: number): readonly GameCommand[] {
  const { item, count, from } = load;
  if (from.at !== "storage") return put(content, player, item, place);
  const owner = holding(player, load);
  if (!takes(content, owner, item, place)) return [];
  const fetch: GameCommand = { type: "sendItem", from, to: { at: "bag" }, item, count };
  // Passt nichts davon hinein, sagt das Spiel ab, und der Platz bleibt, wie er war.
  return putInBag(content, player, { item, count }).left < count ? [fetch, ...put(content, owner, item, place)] : [fetch];
}

/** So oft passt es nacheinander in die Tasche, mindestens einmal. Was man dabei verbraucht, macht Platz. */
export function timesFitting(content: GameContent, { bag, inventory }: PlayerState, { cost, result }: RecipeDef, most: number): number {
  let now = inventory;
  for (let times = 0; times < most; times++) {
    for (const { item, count } of cost) {
      const own = Math.min(count, countOf(now, item));
      if (own > 0) now = takeOut(now, { item, count: own }) ?? now;
    }
    const { inventory: next, left } = putInBag(content, { ...(bag !== undefined && { bag }), inventory: now }, result);
    if (left > 0) return Math.max(1, times);
    now = next;
  }
  return most;
}

/** Was an einem Platz liegt. */
export function stackIn(player: PlayerState, storage: { readonly id: PlacedId; readonly inventory: PlayerState["inventory"] } | null, place: ItemPlace): SlotStack | null {
  if (place.at === "bag") return player.inventory.slots?.[place.slot] ?? null;
  if (place.at === "storage") return (storage?.id === place.storage ? storage.inventory.slots?.[place.slot] : null) ?? null;
  const item = player.worn?.[place.slot as WornSlot];
  return (item && player.inventory.aside?.find((stack) => stack.item === item)) || null;
}

export const countIn = (inventory: InventoryState | undefined, place: ItemPlace | null) => (place && place.at !== "worn" ? (inventory?.slots?.[place.slot]?.count ?? 0) : 0);

/** Die Truhen, an die man von hier aus herankommt. Hinter einer Wand zählt nicht. */
export const nearStorages = (content: GameContent, { placed = [] }: Pick<GameState, "placed">, world: Pick<WorldView, "isSolid">, player: PlayerState): readonly StorageState[] =>
  placed.filter((thing): thing is StorageState => thing.kind === "storage" && gapTo(player, thing, content.tuning.player) <= content.tuning.player.reach && canReachTo(world, player, thing, content.tuning.player));
