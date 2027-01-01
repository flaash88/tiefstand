/** Was eine Figur trägt und was es bewirkt, siehe SPIELBUCH.md, Abschnitt 9 („Rüstung“). */
import { WORN_SLOTS, type CommandFailure, type GameContent, type ItemDef, type ItemId, type Outfit, type PlayerState, type WornSlot } from "../contracts";
import { hasItems } from "./inventory";
import { isSwimming } from "./movement";
import { updatePlayer, type Step } from "./step";
import type { World } from "./world";

/** `null`: Das trägt man nicht. */
export function slotOf(item: ItemDef | undefined): WornSlot | null {
  if (item?.kind === "clothing") return item.slot;
  return item?.kind === "tool" && item.airBonusSeconds !== undefined ? "air" : null;
}

const airOf = (item: ItemDef | null) => (item?.kind === "tool" ? (item.airBonusSeconds ?? 0) : 0);
const worthOf = (item: ItemDef) => (item.kind === "clothing" ? item.protectionPercent : airOf(item));

/** Was an diesem Platz steckt. Ohne eigene Entscheidung ist es das Beste, das die Figur dafür hat. */
export function wornAt({ items }: GameContent, { inventory, worn }: PlayerState, slot: WornSlot): ItemDef | null {
  const chosen = worn?.[slot];
  if (chosen === null) return null;
  let best: ItemDef | null = null;
  for (const item of items) {
    if (slotOf(item) !== slot || !hasItems(inventory, { item: item.id, count: 1 })) continue;
    if (item.id === chosen) return item;
    if (!best || worthOf(item) > worthOf(best)) best = item;
  }
  return best;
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

const put = (step: Step, player: PlayerState, slot: WornSlot, item: ItemId | null) => updatePlayer(step, player.id, { worn: { ...player.worn, [slot]: item } });

export function wear(step: Step, player: PlayerState, id: ItemId): CommandFailure | null {
  const slot = slotOf(step.content.items.find((item) => item.id === id));
  if (!slot) return "unknownId";
  if (!hasItems(player.inventory, { item: id, count: 1 })) return "missingItems";
  put(step, player, slot, id);
  return null;
}

export function takeOff(step: Step, player: PlayerState, slot: WornSlot): CommandFailure | null {
  if (!WORN_SLOTS.includes(slot)) return "unknownId";
  if (wornAt(step.content, player, slot)) put(step, player, slot, null);
  return null;
}

/** Frisch Gecraftetes kommt an einen leeren Platz. Kleidung zieht es niemandem aus, mehr Luft ist immer willkommen. */
export function putOnNew(step: Step, player: PlayerState, made: ItemDef): void {
  const slot = slotOf(made);
  if (!slot) return;
  const before = wornAt(step.content, { ...player, inventory: { counts: { ...player.inventory.counts, [made.id]: 0 } } }, slot);
  const isBetter = !before || (slot === "air" && airOf(made) > airOf(before));
  put(step, player, slot, isBetter ? made.id : before.id);
}

/** Passt einen geladenen Stand an die heutigen Inhalte an. Was es nicht mehr gibt, trägt niemand mehr. */
export function fitWorn({ items }: GameContent, worn: NonNullable<PlayerState["worn"]>): NonNullable<PlayerState["worn"]> {
  const fits = (slot: WornSlot, id: ItemId) => slotOf(items.find((item) => item.id === id)) === slot;
  return Object.fromEntries(WORN_SLOTS.flatMap((slot) => (worn[slot] === null || (worn[slot] !== undefined && fits(slot, worn[slot])) ? [[slot, worn[slot]]] : [])));
}
