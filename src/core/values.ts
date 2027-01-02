import type { AttackDef, GameContent, ItemDef, ItemId, ItemValueKind, ItemValues, PieceState, PlayerState } from "../contracts";
import { slotOf, wornAt } from "./clothes";
import { bestPiece, isSamePiece } from "./inventory";
import { withPiece } from "./pieces";

type Numbers = readonly (readonly [ItemValueKind, number | undefined])[];

const secondsOf = (attack: AttackDef) => (attack.kind === "shot" ? attack.cycleSeconds : attack.windupSeconds + attack.activeSeconds + attack.recoverSeconds);
/** Auf zwei Stellen, sonst stünde bei Unterschieden 0,30000000000000004. */
const tidy = (value: number) => Math.round(value * 100) / 100;

/** Was ein Ding kann, das Wichtigste zuerst. */
function numbersOf(content: GameContent, known: ItemDef, piece: PieceState | undefined): Numbers {
  const item = known.kind === "weapon" ? withPiece(content, known, piece) : known;
  switch (item.kind) {
    case "weapon":
      return [["damage", item.light.damage], ["heavyDamage", item.heavy.damage], ["pace", 1 / secondsOf(item.light)], ["reach", item.light.reach]];
    case "tool":
      return [["miningPower", item.miningPower], ["airSeconds", item.airBonusSeconds]];
    case "food":
      return [["heals", item.heals], ["airSeconds", item.boost?.airBonusSeconds], ["damageFactor", item.boost?.damageFactor], ["boostSeconds", item.boost?.seconds]];
    case "placeable":
      return [["light", content.tiles.find(({ id }) => id === item.places)?.light]];
    case "gadget":
      if (item.use.kind === "pour") return [["charges", item.use.charges], ["reach", item.use.reach]];
      if (item.use.kind === "clamp") return [["holdSeconds", item.use.holdSeconds], ["ropeLength", item.use.ropeLength]];
      return [["reach", item.use.reach]];
    case "clothing":
      return [
        ["light", item.effect.light],
        ["protection", item.protectionPercent],
        ["climbFactor", item.effect.climbSpeedFactor],
        ["swimFactor", item.effect.swimSpeedFactor],
        ["stealth", item.effect.hearingRangeFactor === undefined ? undefined : (1 - item.effect.hearingRangeFactor) * 100],
        ["stormSightTiles", item.effect.saltStormSightTiles],
        ["hazardAirSeconds", item.effect.jellyfishAndMorayAirSavedSeconds],
      ];
    default:
      return [];
  }
}

/** Was an diesem Platz gerade zählt. Werkzeug wirkt, sobald man es hat, also gilt dort das beste. */
function wornInstead(content: GameContent, player: PlayerState, item: ItemDef): ItemId | null {
  if (item.kind === "weapon") return player.fighter?.equipment[item.slot] ?? null;
  if (item.kind === "gadget") return player.fighter?.equipment.gadget ?? null;
  const slot = slotOf(item);
  if (slot) return wornAt(content, player, slot)?.id ?? null;
  if (item.kind !== "tool") return null;
  let best: { readonly id: ItemId; readonly value: number } | null = null;
  for (const other of content.items) {
    const value = other.kind === "tool" && (player.inventory.counts[other.id] ?? 0) > 0 ? other.miningPower : undefined;
    if (value !== undefined && value > (best?.value ?? 0)) best = { id: other.id, value };
  }
  return best?.id ?? null;
}

/** Werte eines Dings und der Unterschied zu dem, was diese Figur trägt. Ohne `piece` ist es das beste Stück, das sie davon hat. */
export function valuesOf(content: GameContent, player: PlayerState, id: ItemId, piece?: PieceState): ItemValues {
  const find = (wanted: ItemId | null) => content.items.find((candidate) => candidate.id === wanted);
  const item = find(id);
  if (!item) return { values: [], against: null, isWorn: false };
  const own = (wanted: ItemId) => bestPiece(player.inventory, wanted);
  const worn = wornInstead(content, player, item);
  const isWorn = worn === id && (piece === undefined || isSamePiece(piece, own(id)));
  const against = isWorn ? undefined : find(worn);
  const others = new Map(against && numbersOf(content, against, own(against.id)));
  const values = numbersOf(content, item, piece ?? own(id)).flatMap(([kind, value]) => {
    if (value === undefined) return [];
    const other = others.get(kind);
    return [{ kind, value: tidy(value), worn: other === undefined ? null : tidy(other), difference: other === undefined ? null : tidy(value - other) }];
  });
  return { values, against: against?.id ?? null, isWorn };
}
