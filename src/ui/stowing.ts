/** Umräumen zwischen Tasche, Figur und Truhe: welcher Befehl zu welcher Geste gehört. Ohne Browser, damit es sich testen lässt. */
import type { GameCommand, GameContent, GameState, InventoryState, ItemId, ItemPlace, PlacedId, PlayerState, SlotStack, StorageState, TuningFile, WornSlot } from "../contracts";
import { stackLimit } from "../core/bag";
import { slotOf } from "../core/clothes";
import { isSameKind } from "../core/inventory";
import { isStorable } from "../core/storage";
import { FIXED, fits, hotbarOf, put } from "./places";
import { isBeside, itemDef } from "./views";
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
  if (to.at !== "worn" && isSameKind(there, { item: load.item, count: load.count, ...(piece && { piece }) })) return there.count < stackLimit(content, load.item);
  return load.count === whole && fitsAt(load.from, there.item);
}

/** Wohin Umschalt-Klick etwas schickt. `null`: Es liegt schon richtig. */
export type Sent = "worn" | "bag" | "storage" | "hotbar" | null;

/** Dorthin, wo es hingehört: an einer Truhe auf die andere Seite, sonst an die Figur, zurück in die Tasche oder auf die Schnellleiste. */
export function sentTo(content: GameContent, player: PlayerState, { at }: ItemPlace, item: ItemId, storage: PlacedId | null): Sent {
  if (at !== "bag") return "bag";
  if (storage !== null) return isStorable(content, item) ? "storage" : null;
  const def = itemDef(content, item);
  if (slotOf(def)) return "worn";
  if (def.kind === "weapon" || def.kind === "gadget") return Object.values(player.fighter?.equipment ?? {}).includes(item) ? null : "worn";
  const { places } = hotbarOf(player);
  return fits(content, item, FIXED) && !places.includes(item) && places.includes(null) ? "hotbar" : null;
}

export function sending(content: GameContent, player: PlayerState, { item, count, from }: Load, storage: PlacedId | null): readonly GameCommand[] {
  const to = sentTo(content, player, from, item, storage);
  if (to === null) return [];
  if (to === "hotbar") return put(content, player, item, hotbarOf(player).places.indexOf(null) + FIXED);
  return [{ type: "sendItem", from, to: to === "storage" ? { at: to, storage: storage ?? "" } : { at: to }, item, count: to === "worn" ? 1 : count }];
}

/** Was an einem Platz liegt. */
export function stackIn(player: PlayerState, storage: { readonly id: PlacedId; readonly inventory: PlayerState["inventory"] } | null, place: ItemPlace): SlotStack | null {
  if (place.at === "bag") return player.inventory.slots?.[place.slot] ?? null;
  if (place.at === "storage") return (storage?.id === place.storage ? storage.inventory.slots?.[place.slot] : null) ?? null;
  const item = player.worn?.[place.slot as WornSlot];
  return (item && player.inventory.aside?.find((stack) => stack.item === item)) || null;
}

export const countIn = (inventory: InventoryState | undefined, place: ItemPlace | null) => (place && place.at !== "worn" ? (inventory?.slots?.[place.slot]?.count ?? 0) : 0);

/** Die Truhen, an die man von hier aus herankommt. */
export const nearStorages = ({ placed = [] }: Pick<GameState, "placed">, player: PlayerState, tuning: TuningFile["player"]): readonly StorageState[] =>
  placed.filter((thing): thing is StorageState => thing.kind === "storage" && isBeside(player, thing, tuning));
