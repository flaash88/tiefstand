/** Wer auf welchem Platz der Schnellleiste liegt. Ohne Browser, damit es sich testen lässt. */
import { HOTBAR_KINDS, HOTBAR_PLACES, type EquipmentSlot, type GameCommand, type GameContent, type HotbarState, type ItemId, type PlayerState } from "../contracts";
import { miningTool } from "./fight";
import { countOf } from "./views";

/** Die ersten drei Plätze gehören fest dem Werkzeug, dem Nahkampf und der Fernwaffe. Plätze zählen ab 0, die Taste dazu ab 1. */
export const FIXED = 3;
export const PLACES = FIXED + HOTBAR_PLACES;

const WORN: Readonly<Partial<Record<number, EquipmentSlot>>> = { 1: "melee", 2: "ranged" };
const NOTHING: HotbarState = { places: Array.from({ length: HOTBAR_PLACES }, () => null), isArranged: false };

export const hotbarOf = ({ hotbar }: PlayerState): HotbarState => hotbar ?? NOTHING;

/** Gehört ein Ding dieser Art auf diesen Platz? */
export function fits({ items }: GameContent, id: ItemId, place: number): boolean {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) return false;
  if (place === 0) return item.kind === "tool" && item.miningPower !== undefined;
  if (place < FIXED) return item.kind === "weapon" && item.slot === WORN[place];
  return place < PLACES && HOTBAR_KINDS.includes(item.kind);
}

/** Lässt es sich jetzt dorthin legen? Tragen kann man nur, was man hat. Auf einen eigenen Platz darf es schon vorher. */
export const takes = (content: GameContent, { inventory }: PlayerState, id: ItemId, place: number): boolean =>
  fits(content, id, place) && (place >= FIXED || countOf(inventory, id) > 0);

/** Was auf einem Platz liegt. */
export function itemAt(content: GameContent, player: PlayerState, place: number): ItemId | null {
  if (place === 0) return miningTool(content, player);
  const slot = WORN[place];
  return (slot ? player.fighter?.equipment[slot] : hotbarOf(player).places[place - FIXED]) ?? null;
}

/** Auf welchem Platz ein Ding liegt. Was man trägt, zählt zuerst. */
export function placeOf(content: GameContent, player: PlayerState, id: ItemId): number | null {
  const place = Array.from({ length: PLACES }, (_, index) => index).find((index) => itemAt(content, player, index) === id);
  return place ?? null;
}

const arrange = ({ places }: HotbarState, change: (places: (ItemId | null)[]) => void): GameCommand[] => {
  const next = [...places];
  change(next);
  return next.every((id, index) => id === places[index]) ? [] : [{ type: "arrangeHotbar", hotbar: { places: next, isArranged: true } }];
};

/** Legt ein Ding auf einen Platz. Lag es schon auf einem anderen, tauschen die beiden. Passt es nicht, geschieht nichts. */
export function put(content: GameContent, player: PlayerState, id: ItemId, place: number): readonly GameCommand[] {
  if (!takes(content, player, id, place) || itemAt(content, player, place) === id) return [];
  if (place === 0) return [];
  const before = itemAt(content, player, place);
  const own = arrange(hotbarOf(player), (places) => {
    const from = places.indexOf(id);
    // Die alte Waffe nimmt den Platz der neuen, außer sie hat schon einen.
    if (from >= 0) places[from] = before !== null && places.indexOf(before) >= 0 && place < FIXED ? null : before;
    if (place >= FIXED) places[place - FIXED] = id;
  });
  return place < FIXED ? [{ type: "equip", item: id }, ...own] : own;
}

/**
 * Trägt eine andere Waffe oder ein anderes Hilfsmittel. Die Zahlen bleiben, wie sie sind. Nur was bisher getragen wurde und noch
 * keinen eigenen Platz hat, bekommt einen freien, sonst den des neuen. Sonst käme man im Kampf nicht mehr zurück.
 */
export function wear(player: PlayerState, id: ItemId, slot: EquipmentSlot): readonly GameCommand[] {
  const before = player.fighter?.equipment[slot] ?? null;
  const { places, isArranged } = hotbarOf(player);
  const equip: GameCommand = { type: "equip", item: id };
  if (before === null || before === id || places.includes(before)) return [equip];
  const place = places.includes(null) ? places.indexOf(null) : places.indexOf(id);
  if (place < 0) return [equip];
  return [equip, { type: "arrangeHotbar", hotbar: { places: places.map((held, index) => (index === place ? before : held)), isArranged } }];
}

/** Zieht, was auf einem Platz liegt, auf einen anderen. */
export function shift(content: GameContent, player: PlayerState, from: number, to: number): readonly GameCommand[] {
  const id = itemAt(content, player, from);
  if (id === null || from === to) return [];
  // Eine Waffe von Platz 2 auf eine andere: Dann trägt man die andere, und die alte liegt dort.
  const other = itemAt(content, player, to);
  if (from < FIXED && to >= FIXED && other !== null && takes(content, player, other, from)) return put(content, player, other, from);
  // Passt es nicht nach vorn, weicht es auf einen freien Platz aus. Verdrängt wird nichts.
  if (from < FIXED && to >= FIXED && other !== null && !hotbarOf(player).places.includes(id)) {
    if (!takes(content, player, id, to)) return [];
    const { places } = hotbarOf(player);
    const free = places.indexOf(null);
    if (free < 0) return [];
    return arrange({ places, isArranged: true }, (next) => {
      next[free] = other;
      next[to - FIXED] = id;
    });
  }
  return put(content, player, id, to);
}

/** Leert einen eigenen Platz. Das Ding bleibt in der Tasche. Die ersten drei Plätze sind fest. */
export const clear = (player: PlayerState, place: number): readonly GameCommand[] =>
  place < FIXED ? [] : arrange(hotbarOf(player), (places) => void (places[place - FIXED] = null));

/** Neues legt sich selbst in den ersten freien Platz, bis man die Leiste einmal selbst geordnet hat. `null`: Es bleibt alles. */
export function settled(content: GameContent, player: PlayerState): HotbarState | null {
  const { places, isArranged } = hotbarOf(player);
  if (isArranged) return null;
  const worn = Object.values(player.fighter?.equipment ?? {});
  const fresh = content.items.filter(({ id, kind }) => HOTBAR_KINDS.includes(kind) && countOf(player.inventory, id) > 0 && !worn.includes(id) && !places.includes(id)).map(({ id }) => id);
  if (fresh.length === 0 || !places.includes(null)) return null;
  return { isArranged, places: places.map((id) => id ?? fresh.shift() ?? null) };
}
