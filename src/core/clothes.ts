/** Was eine Figur trägt und was es bewirkt, siehe SPIELBUCH.md, Abschnitt 9 („Rüstung“). */
import { WORN_SLOTS, type GameContent, type ItemDef, type Outfit, type PlayerState, type WornSlot, type WornState } from "../contracts";
import { hasItems } from "./inventory";
import { isSwimming } from "./movement";
import type { World } from "./world";

/** `null`: Das trägt man nicht. */
export function slotOf(item: ItemDef | undefined): WornSlot | null {
  if (item?.kind === "clothing") return item.slot;
  return item?.kind === "tool" && item.airBonusSeconds !== undefined ? "air" : null;
}

const airOf = (item: ItemDef | null) => (item?.kind === "tool" ? (item.airBonusSeconds ?? 0) : 0);
/** Was an diesem Platz steckt. Von selbst zieht sich nichts an. */
export function wornAt({ items }: GameContent, { inventory, worn }: PlayerState, slot: WornSlot): ItemDef | null {
  const id = worn?.[slot];
  const item = id ? items.find((known) => known.id === id) : undefined;
  return item && slotOf(item) === slot && hasItems(inventory, { item: item.id, count: 1 }) ? item : null;
}

const worthOf = (item: ItemDef) => (item.kind === "clothing" ? item.protectionPercent : airOf(item));

/** So entschied das Spiel vor den Fächern: Ohne eigene Wahl trug die Figur das Beste, das sie dafür hatte. */
export function formerlyWorn(content: GameContent, { inventory, worn = {} }: PlayerState): WornState {
  const owned = content.items.filter((item) => hasItems(inventory, { item: item.id, count: 1 }));
  const bestFor = (slot: WornSlot) => {
    const fitting = owned.filter((item) => slotOf(item) === slot);
    return (fitting.find(({ id }) => id === worn[slot]) ?? fitting.toSorted((a, b) => worthOf(b) - worthOf(a))[0])?.id;
  };
  return Object.fromEntries(WORN_SLOTS.flatMap((slot) => (worn[slot] === null ? [] : [[slot, bestFor(slot)] as const])).filter(([, item]) => item !== undefined));
}

/** So viel Luft gibt das Tauchzeug dazu. */
export const airBonusOf = (content: GameContent, player: PlayerState): number => airOf(wornAt(content, player, "air"));

const feetOf = (content: GameContent, player: PlayerState, swims: boolean) => (swims && wornAt(content, player, "fins")) || wornAt(content, player, "feet");

export function outfitOf(content: GameContent, player: PlayerState, world: World): Outfit {
  const swims = isSwimming(player, world, content.tuning.player);
  const at = (slot: WornSlot) => wornAt(content, player, slot)?.id ?? null;
  return {
    head: at("head"),
    chest: at("chest"),
    legs: at("legs"),
    feet: feetOf(content, player, swims)?.id ?? null,
    air: swims ? at("air") : null,
    light: at("light"),
  };
}

/** So viele Felder weit leuchtet, was sie am Körper trägt, im Wasser wie an Land. Bei mehrerem zählt das Weiteste. */
export const lightOf = (content: GameContent, player: PlayerState): number =>
  Math.max(0, ...WORN_SLOTS.map((slot) => wornAt(content, player, slot)).map((item) => (item?.kind === "clothing" ? (item.effect.light ?? 0) : 0)));

const PLAIN = { protectionPercent: 0, climbSpeedFactor: 1, swimSpeedFactor: 1, hearingRangeFactor: 1, saltStormSightTiles: 0, jellyfishAndMorayAirSavedSeconds: 0 };

/** Was die Kleidung gerade bewirkt. An den Füßen zählt nur, was die Figur dort eben anhat. */
export function effectsOf(content: GameContent, player: PlayerState, swims: boolean): typeof PLAIN {
  const all = { ...PLAIN };
  for (const item of [wornAt(content, player, "head"), wornAt(content, player, "chest"), wornAt(content, player, "legs"), feetOf(content, player, swims)]) {
    if (item?.kind !== "clothing") continue;
    const { climbSpeedFactor = 0, swimSpeedFactor = 0, hearingRangeFactor = 1, saltStormSightTiles = 0, jellyfishAndMorayAirSavedSeconds = 0 } = item.effect;
    all.protectionPercent = Math.min(100, all.protectionPercent + item.protectionPercent);
    all.climbSpeedFactor = Math.max(all.climbSpeedFactor, climbSpeedFactor);
    all.swimSpeedFactor = Math.max(all.swimSpeedFactor, swimSpeedFactor);
    all.hearingRangeFactor = Math.min(all.hearingRangeFactor, hearingRangeFactor);
    all.saltStormSightTiles = Math.max(all.saltStormSightTiles, saltStormSightTiles);
    all.jellyfishAndMorayAirSavedSeconds = Math.max(all.jellyfishAndMorayAirSavedSeconds, jellyfishAndMorayAirSavedSeconds);
  }
  return all;
}
