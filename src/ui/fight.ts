/** Was die Anzeige über Leben, Hände und Essen wissen muss. Ohne Browser, damit es sich testen lässt. */
import type { FighterState, FoodDef, GadgetDef, GameCommand, GameContent, GameState, Hand, ItemId, PlayerFocus, PlayerState, WeaponDef } from "../contracts";
import { weaponOf as weaponWith } from "../core/pieces";
import { countOf } from "./views";

/** Darunter wird die Kerze klein, siehe Ereignis `healthLow`. */
export const LOW_HEALTH = 0.25;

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

/** Mit einer Waffe in der Hand gehört die rechte Taste dem Hilfsmittel. */
export const usesGadget = (fighter: FighterState | undefined) => fighter !== undefined && fighter.hand !== "tool" && fighter.equipment.gadget !== null;

/**
 * Was ein Rechtsklick hier tut. Steht dort die Bauvorschau, gilt er ihr, auch wenn das Bild eines Dings daneben noch darüber ragt: Er baut,
 * oder es steht da, warum nicht. Benutzen geht dann mit E, oder man zeigt genau auf das Ding, denn dort ist nie Platz zum Bauen.
 */
export function rightClick({ fighter }: Pick<PlayerState, "fighter">, { aimedObject, nearbyTile, nearbyStorage, nearbyStation, targetTile, buildPreview }: RightFocus, isOnPicture: () => boolean): "interact" | "build" {
  if (usesGadget(fighter)) return "build";
  if (buildPreview && buildPreview.problem === null) return "build";
  if (aimedObject || nearbyTile?.isAimed || nearbyStorage?.isAimed || nearbyStation?.isAimed) return "interact";
  return !targetTile && !buildPreview && isOnPicture() ? "interact" : "build";
}
type RightFocus = Pick<PlayerFocus, "aimedObject" | "nearbyTile" | "nearbyStorage" | "nearbyStation" | "targetTile" | "buildPreview">;

/** Das stärkste Werkzeug zum Abbauen. `null`: Man hat nur die Hände. */
export const miningTool = ({ items }: GameContent, { inventory }: PlayerState): ItemId | null =>
  items.reduce<{ readonly id: ItemId | null; readonly power: number }>(
    (best, item) => (item.kind === "tool" && countOf(inventory, item.id) > 0 && (item.miningPower ?? 0) > best.power ? { id: item.id, power: item.miningPower ?? 0 } : best),
    { id: null, power: 0 },
  ).id;

/** Wie voll ein Hilfsmittel ist und ob es bereit ist. */
export interface GadgetView {
  readonly total: number;
  /** So viele Güsse sind drin. Beim Füllen steigt es schon mit. */
  readonly full: number;
  readonly isReady: boolean;
}

export function gadgetView(content: GameContent, { fighter }: PlayerState, id: ItemId): GadgetView | null {
  const gadget = gadgetOf(content, id);
  if (!fighter || gadget?.use.kind !== "pour") return null;
  const { charges: total, fillSeconds } = gadget.use;
  const charges = fighter.charges[id] ?? 0;
  const action = (fighter.action?.kind === "fill" || fighter.action?.kind === "pour") && fighter.action.gadget === id ? fighter.action : null;
  const filled = action?.kind === "fill" ? Math.floor((total - charges) * Math.min(1, action.elapsedSeconds / fillSeconds)) : 0;
  return { total, full: Math.min(total, charges + filled), isReady: charges > 0 && action === null };
}

/** Welches Gericht noch wirkt, wie lange und wie lange insgesamt. */
export function boostView({ items }: GameContent, { fighter }: PlayerState): { readonly food: ItemId; readonly secondsLeft: number; readonly seconds: number } | null {
  const boost = fighter?.boost;
  const food = items.find((item): item is FoodDef => item.id === boost?.food && item.kind === "food");
  return boost && food?.boost ? { food: food.id, secondsLeft: boost.secondsLeft, seconds: food.boost.seconds } : null;
}

/** Wie viel von der Pause bis zum nächsten Bissen noch übrig ist, 1 bis 0. */
export function biteWait({ tuning }: GameContent, { fighter }: PlayerState): number {
  const pause = tuning.combat?.eating.cooldownSeconds ?? 0;
  return fighter && pause > 0 ? Math.min(1, fighter.eatCooldownSeconds / pause) : 0;
}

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
  const weapon = fighter && fighter.hand !== "tool" ? weaponWith(content, player.inventory, fighter.equipment[fighter.hand] ?? "") : null;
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
  /** Es schüttet oder füllt sich gerade. */
  readonly isBusy: boolean;
}

/** `isPointing`: Die Maus zeigt auf ein Ding, das sich benutzen lässt. */
export function rightView(content: GameContent, player: PlayerState, isPointing: boolean): RightView {
  const { fighter, selectedPlaceable, inventory } = player;
  const gadget = fighter && usesGadget(fighter) ? gadgetOf(content, fighter.equipment.gadget) : null;
  if (fighter && gadget) {
    const { full, total } = gadgetView(content, player, gadget.id) ?? { full: 0, total: 0 };
    const isBusy = fighter.action?.kind === "pour" || fighter.action?.kind === "fill";
    return { does: (fighter.charges[gadget.id] ?? 0) > 0 ? "pour" : "fill", item: gadget.id, count: full, total, isBusy };
  }
  if (isPointing) return { does: "interact", item: null, count: 0, total: 0, isBusy: false };
  if (selectedPlaceable === null || (fighter && fighter.hand !== "tool")) return { does: "none", item: null, count: 0, total: 0, isBusy: false };
  return { does: "build", item: selectedPlaceable, count: countOf(inventory, selectedPlaceable), total: 0, isBusy: false };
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

/**
 * Das Mausrad geht der Reihe nach durch Werkzeug, getragene Waffen und die Bauteile auf der Leiste, soweit man sie hat.
 * `null`: Es gibt nichts anderes. Weitere Waffen und Essen nimmt nur, wer ihre Zahl drückt.
 */
export function nextGrip({ items }: GameContent, { fighter, hotbar, inventory, selectedPlaceable }: PlayerState, direction: 1 | -1): Grip | null {
  const isPart = (id: ItemId | null): id is ItemId => id !== null && items.some((item) => item.id === id && (item.kind === "placeable" || item.kind === "fixture")) && countOf(inventory, id) > 0;
  const grips: readonly Grip[] = [
    { hand: "tool", placeable: null },
    ...(["melee", "ranged"] as const).filter((slot) => fighter && fighter.equipment[slot] !== null).map((hand) => ({ hand, placeable: null })),
    ...(hotbar?.places ?? []).filter(isPart).map((placeable) => ({ hand: "tool" as const, placeable })),
  ];
  if (grips.length < 2) return null;
  const held = fighter?.hand ?? "tool";
  const now = grips.findIndex(({ hand, placeable }) => hand === held && (hand !== "tool" || placeable === selectedPlaceable));
  return grips[(Math.max(0, now) + direction + grips.length) % grips.length] ?? null;
}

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
/** Warum es sich nicht lohnt, gerade dieses Essen zu essen. `null`: Es lohnt sich. */
export function whyNotEat({ items }: GameContent, { fighter, inventory }: PlayerState, id: ItemId): FoodRefusal | null {
  const food = items.find((item): item is FoodDef => item.id === id && item.kind === "food");
  if (!fighter || !food || countOf(inventory, id) === 0) return "nothingToEat";
  if (fighter.eatCooldownSeconds > 0 || fighter.action?.kind === "eat") return "stillChewing";
  const isHurt = fighter.maxHealth - fighter.health - (fighter.healing?.amount ?? 0) > 0;
  return isHurt || (food.boost && !fighter.boost) ? null : "notHungry";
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
