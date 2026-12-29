/** Was die Anzeige über Leben, Hände und Essen wissen muss. Ohne Browser, damit es sich testen lässt. */
import type { EquipmentSlot, FighterState, FoodDef, GadgetDef, GameCommand, GameContent, GameState, Hand, ItemId, PlayerState, WeaponDef } from "../contracts";
import { countOf, hotbarView } from "./views";

/** Darunter wird die Kerze klein, siehe Ereignis `healthLow`. */
export const LOW_HEALTH = 0.25;
/** So viele Bauteile haben neben Werkzeug, Nahkampf und Fernwaffe noch eine Zahl. */
const NUMBERED_PARTS = 6;

export interface CandleView {
  readonly visible: boolean;
  /** Was brennt, was noch durchs Essen dazukommt und wie hoch sie voll ist, alles in Leben. */
  readonly health: number;
  readonly coming: number;
  readonly max: number;
  readonly isLow: boolean;
  readonly isOut: boolean;
}

/** Zu sehen ist sie nur, wenn etwas fehlt oder ein Gegner nahe ist. */
export function candleView({ fighter }: PlayerState, isThreatened: boolean): CandleView | null {
  if (!fighter) return null;
  const { health, maxHealth: max, healing } = fighter;
  return {
    visible: isThreatened || health < max,
    health: Math.max(0, health),
    coming: Math.min(max - health, healing?.amount ?? 0),
    max,
    isLow: health > 0 && health < max * LOW_HEALTH,
    isOut: health <= 0,
  };
}

const find = <Kind extends "weapon" | "gadget" | "food">({ items }: GameContent, kind: Kind, id: ItemId | null) =>
  items.find((item): item is Extract<(typeof items)[number], { kind: Kind }> => item.id === id && item.kind === kind) ?? null;
export const weaponOf = (content: GameContent, id: ItemId | null): WeaponDef | null => find(content, "weapon", id);
export const gadgetOf = (content: GameContent, id: ItemId | null): GadgetDef | null => find(content, "gadget", id);

/** An welchen Platz ein Ding gehört. `null`: Es ist weder Waffe noch Hilfsmittel. */
export const slotOf = (content: GameContent, id: ItemId): EquipmentSlot | null => weaponOf(content, id)?.slot ?? (gadgetOf(content, id) ? "gadget" : null);

/** Mit einer Waffe in der Hand gehört die rechte Taste dem Hilfsmittel. */
export const usesGadget = (fighter: FighterState | undefined) => fighter !== undefined && fighter.hand !== "tool" && fighter.equipment.gadget !== null;

/** Das stärkste Werkzeug zum Abbauen. `null`: Man hat nur die Hände. */
const miningTool = ({ items }: GameContent, { inventory }: PlayerState): ItemId | null =>
  items.reduce<{ readonly id: ItemId | null; readonly power: number }>(
    (best, item) => (item.kind === "tool" && countOf(inventory, item.id) > 0 && (item.miningPower ?? 0) > best.power ? { id: item.id, power: item.miningPower ?? 0 } : best),
    { id: null, power: 0 },
  ).id;

/** Was die linke Taste gerade tut. */
export interface LeftView {
  readonly does: "mine" | "strike" | "shoot";
  readonly item: ItemId | null;
  /** So weit ist ausgeholt, 0 bis 1. Bei 1 wird der Schlag schwer. */
  readonly windup: number;
  /** Sie schwingt noch nach, oder das Geschoss ist noch unterwegs. */
  readonly isBusy: boolean;
}

export function leftView(content: GameContent, state: Pick<GameState, "projectiles">, player: PlayerState): LeftView {
  const { fighter } = player;
  const weapon = fighter && fighter.hand !== "tool" ? weaponOf(content, fighter.equipment[fighter.hand]) : null;
  if (!fighter || !weapon) return { does: "mine", item: miningTool(content, player), windup: 0, isBusy: false };
  const { action } = fighter;
  const attack = action?.kind === "attack" ? action : null;
  const isOut = (state.projectiles ?? []).some((flying) => flying.kind === "harpoon" && flying.player === player.id && flying.weapon === weapon.id);
  return {
    does: weapon.slot === "melee" ? "strike" : "shoot",
    item: weapon.id,
    windup: attack?.phase === "windup" ? Math.min(1, attack.elapsedSeconds / weapon.heavy.windupSeconds) : 0,
    isBusy: isOut || (attack !== null && attack.phase !== "windup"),
  };
}

/** Was die rechte Taste gerade tut. `none`: nichts, es ist nichts gewählt. */
export interface RightView {
  readonly does: "interact" | "build" | "pour" | "fill" | "none";
  readonly item: ItemId | null;
  /** Güsse oder Stück. */
  readonly count: number;
  /** So viele Güsse passen hinein, sonst 0. */
  readonly total: number;
}

/** `isPointing`: Die Maus zeigt auf ein Ding, das sich benutzen lässt. */
export function rightView(content: GameContent, player: PlayerState, isPointing: boolean): RightView {
  const { fighter, selectedPlaceable, inventory } = player;
  const gadget = fighter && usesGadget(fighter) ? gadgetOf(content, fighter.equipment.gadget) : null;
  if (fighter && gadget) {
    const count = fighter.charges[gadget.id] ?? 0;
    return { does: count > 0 ? "pour" : "fill", item: gadget.id, count, total: gadget.use.charges };
  }
  if (isPointing) return { does: "interact", item: null, count: 0, total: 0 };
  if (selectedPlaceable === null || (fighter && fighter.hand !== "tool")) return { does: "none", item: null, count: 0, total: 0 };
  return { does: "build", item: selectedPlaceable, count: countOf(inventory, selectedPlaceable), total: 0 };
}

/** Was man in die Hand nehmen kann: Werkzeug mit oder ohne Bauteil, oder eine Waffe. */
export interface Grip {
  readonly hand: Hand;
  readonly placeable: ItemId | null;
}

/** Hält die Figur gerade dieses Bauteil? Es bleibt gewählt, während sie eine Waffe hält. */
export const isHolding = ({ fighter, selectedPlaceable }: PlayerState, item: ItemId) => selectedPlaceable === item && (fighter?.hand ?? "tool") === "tool";

/** Was dafür zu befehlen ist. */
export function toHold({ fighter, selectedPlaceable }: PlayerState, { hand, placeable }: Grip): readonly GameCommand[] {
  return [
    ...(fighter && fighter.hand !== hand ? [{ type: "takeInHand", hand } as const] : []),
    ...(hand === "tool" && placeable !== selectedPlaceable ? [{ type: "selectPlaceable", item: placeable } as const] : []),
  ];
}

/** Das Mausrad geht der Reihe nach durch alles, was man hat. `null`: Es gibt nichts anderes. */
export function nextGrip(content: GameContent, player: PlayerState, direction: 1 | -1): Grip | null {
  const { fighter, selectedPlaceable } = player;
  if (!fighter) return null;
  const grips: readonly Grip[] = [
    { hand: "tool", placeable: null },
    ...(["melee", "ranged"] as const).filter((slot) => fighter.equipment[slot] !== null).map((hand) => ({ hand, placeable: null })),
    ...hotbarView(content, player).filter(({ count }) => count > 0).map(({ item }) => ({ hand: "tool" as const, placeable: item })),
  ];
  if (grips.length < 2) return null;
  const now = grips.findIndex(({ hand, placeable }) => hand === fighter.hand && (hand !== "tool" || placeable === selectedPlaceable));
  return grips[(Math.max(0, now) + direction + grips.length) % grips.length] ?? null;
}

/** Welches Bauteil hinter einer Zahl liegt: Mit Waffen beginnen sie bei 4, ohne bei 1. */
export const numberOfPart = (index: number, hasFighter: boolean): number | null => {
  if (!hasFighter) return index + 1;
  return index < NUMBERED_PARTS ? index + 4 : null;
};

/** Warum gerade nichts gegessen wird. */
export type FoodRefusal = "nothingToEat" | "stillChewing" | "notHungry";

/**
 * Was Q isst. Zuerst zählt, dass nichts verloren geht: Solange ein Gericht wirkt, kommt eines ohne Wirkung dran, wenn es eines
 * gibt. Dann das kleinste, das reicht, sonst das größte. Wer nichts braucht, isst nur, was noch eine Wirkung bringt.
 */
export function foodFor(content: GameContent, { fighter, inventory }: PlayerState): ItemId | FoodRefusal {
  const owned = content.items.filter((item): item is FoodDef => item.kind === "food" && countOf(inventory, item.id) > 0);
  if (!fighter || owned.length === 0) return "nothingToEat";
  if (fighter.eatCooldownSeconds > 0 || fighter.action?.kind === "eat") return "stillChewing";
  const missing = fighter.maxHealth - fighter.health - (fighter.healing?.amount ?? 0);
  if (missing <= 0) return (fighter.boost ? undefined : owned.find(({ boost }) => boost))?.id ?? "notHungry";
  const plain = owned.filter(({ boost }) => !boost);
  const choice = (fighter.boost && plain.length > 0 ? plain : owned).toSorted((a, b) => a.heals - b.heals);
  return (choice.find(({ heals }) => heals >= missing) ?? choice.at(-1))?.id ?? "nothingToEat";
}
export const isRefusal = (answer: ItemId | FoodRefusal): answer is FoodRefusal => answer === "nothingToEat" || answer === "stillChewing" || answer === "notHungry";

/** So lange bleibt es nach dem letzten Gegner noch ruhig, in Sekunden der Spielzeit. */
const CALM_SECONDS = 2.5;

/** Ist gerade Kampf? Reißt der Blickkontakt kurz ab, flackert nichts. */
export function createAlarm(): (isThreatened: boolean, seconds: number) => boolean {
  let last = -Infinity;
  return (isThreatened, seconds) => {
    if (isThreatened) last = seconds;
    return seconds >= last && seconds - last < CALM_SECONDS;
  };
}

/** Zweimal kurz in dieselbe Richtung heißt ausweichen, siehe Spielbuch, Abschnitt 2. */
const DOUBLE_TAP_MS = 240;

/** Liefert bei jedem neuen Druck, ob es der zweite war. */
export function createDoubleTap(now: () => number): (way: "left" | "right") => boolean {
  let last: { readonly way: string; readonly at: number } | null = null;
  return (way) => {
    const at = now();
    const isSecond = last?.way === way && at - last.at <= DOUBLE_TAP_MS;
    last = isSecond ? null : { way, at };
    return isSecond;
  };
}
