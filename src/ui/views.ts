/** Was die Anzeige zeigt, berechnet aus Zustand und Inhalten. Ohne Browser, damit es sich testen lässt. */
import type {
  DialogChoice,
  DialogState,
  GameContent,
  GameHandle,
  InventoryState,
  ItemDef,
  ItemId,
  MapObject,
  PlayerFocus,
  PlayerState,
  RecipeDef,
  SluiceObject,
  TuningFile,
  WorldView,
} from "../contracts";
import { visibleChoices } from "../core/dialogs";

export function ownPlayer({ state, localPlayer }: Pick<GameHandle, "state" | "localPlayer">): PlayerState {
  const player = state.players.find(({ id }) => id === localPlayer);
  if (!player) throw new Error(`Eigener Spieler ${localPlayer} fehlt im Spielstand`);
  return player;
}

const METERS = new Intl.NumberFormat("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const metersText = (meters: number) => `${METERS.format(meters)} m`;

export const countOf = (inventory: InventoryState, item: ItemId) => inventory.counts[item] ?? 0;

/** Eine Luftblase in der Anzeige steht für so viele Sekunden. Mehr Vorrat heißt also mehr Blasen. */
export const SECONDS_PER_BUBBLE = 3;

export interface AirView {
  readonly visible: boolean;
  /** Füllung jeder Blase von 0 bis 1, die letzte leert sich zuerst. */
  readonly bubbles: readonly number[];
  /** 0: kein Problem. Steigt ab der Warnschwelle bis 1, wenn nichts mehr da ist. */
  readonly danger: number;
}

export function airView({ airSeconds, maxAirSeconds, pose }: PlayerState, tuning: TuningFile["air"]): AirView {
  const total = Math.max(1, Math.ceil(maxAirSeconds / SECONDS_PER_BUBBLE));
  const filled = (Math.max(0, airSeconds) / maxAirSeconds) * total;
  return {
    visible: pose === "swim" || airSeconds < maxAirSeconds,
    bubbles: Array.from({ length: total }, (_, index) => Math.min(1, Math.max(0, filled - index))),
    danger: Math.min(1, Math.max(0, 1 - airSeconds / tuning.warningSeconds)),
  };
}

export interface LevelView {
  /** Wasserstand über dem tiefsten Punkt der Karte, in Metern. Ein Feld ist ein Meter. */
  readonly meters: number;
  /** Lage auf der Messlatte: 0 ist oben, 1 unten. */
  readonly surface: number;
  readonly highestSurface: number;
  readonly player: number;
  readonly sinking: boolean;
}

export function levelView({ state, content, world }: GameHandle, player: PlayerState): LevelView {
  const onStaff = (y: number) => Math.min(1, Math.max(0, y / world.height));
  return {
    meters: world.height - state.water.surfaceY,
    surface: onStaff(state.water.surfaceY),
    highestSurface: onStaff(content.map.startSurfaceY),
    player: onStaff(player.position.y),
    sinking: state.water.lowering !== null,
  };
}

/** Was ein Druck auf „Abbauen“ gerade bewirkt. `tooHard`: Mit besserem Werkzeug ginge es. */
export type MiningView = "nothing" | "tooHard" | "ready";

export function miningView(content: GameContent, world: WorldView, focus: PlayerFocus, player: PlayerState): MiningView {
  if (!focus.targetTile) return "nothing";
  const id = world.tileAt(focus.targetTile.x, focus.targetTile.y);
  const mining = content.tiles.find((tile) => tile.id === id)?.mining;
  if (!mining) return "nothing";
  const power = content.items.reduce(
    (best, item) =>
      item.kind === "tool" && countOf(player.inventory, item.id) > 0 ? Math.max(best, item.miningPower ?? 0) : best,
    0,
  );
  return power >= mining.power ? "ready" : "tooHard";
}

export interface CostView {
  readonly item: ItemId;
  readonly need: number;
  readonly have: number;
}

export interface RecipeView {
  readonly cost: readonly CostView[];
  readonly status: "ready" | "missingItems" | "harborOnly" | "owned";
}

export function recipeView(content: GameContent, recipe: RecipeDef, player: PlayerState, inHarbor: boolean): RecipeView {
  const cost = recipe.cost.map(({ item, count }) => ({ item, need: count, have: countOf(player.inventory, item) }));
  let status: RecipeView["status"] = "ready";
  if (cost.some(({ need, have }) => have < need)) status = "missingItems";
  else if (recipe.station === "harbor" && !inHarbor) status = "harborOnly";
  if (isSpareTool(content, recipe.result.item, player.inventory)) status = "owned";
  return { cost, status };
}

/** Werkzeug wirkt durch Besitz. Ein zweites gleiches lehnt die Spiellogik ab. */
const isSpareTool = ({ items }: GameContent, item: ItemId, inventory: InventoryState) =>
  countOf(inventory, item) > 0 && items.some(({ id, kind }) => id === item && kind === "tool");

export const timesCraftable = ({ cost }: RecipeDef, { inventory }: PlayerState) =>
  Math.min(...cost.map(({ item, count }) => Math.floor(countOf(inventory, item) / count)));

/** Tasten 1 bis 9. */
const HOTBAR_SLOTS = 9;

export interface SlotView {
  readonly item: ItemId;
  readonly count: number;
  readonly inHand: boolean;
}

/** Jedes Bauteil behält seinen Platz, damit sich die Finger die Zahl merken. */
export function hotbarView({ items }: GameContent, { inventory, selectedPlaceable }: PlayerState): readonly SlotView[] {
  return items
    .filter(({ kind }) => kind === "placeable")
    .slice(0, HOTBAR_SLOTS)
    .map(({ id }) => ({ item: id, count: countOf(inventory, id), inHand: id === selectedPlaceable }));
}

/** Das nächste Bauteil, das man hat. `null`, wenn es keines gibt. */
export function nextPlaceable(content: GameContent, player: PlayerState, direction: 1 | -1): ItemId | null {
  const owned = hotbarView(content, player).filter(({ count }) => count > 0);
  const current = owned.findIndex(({ inHand }) => inHand);
  const next = current < 0 && direction < 0 ? owned.length - 1 : (current + direction + owned.length) % owned.length;
  return owned[next]?.item ?? null;
}

export interface SluicePartView extends CostView {
  /** Wo sich das Teil herstellen lässt. `null`: Man muss es finden. */
  readonly madeAt: RecipeDef["station"] | null;
}

export interface SluiceView {
  /** `waiting`: Man selbst hat zugestimmt, jemand anderer noch nicht. Gibt es nur im Koop. */
  readonly status: "broken" | "repaired" | "waiting" | "opened";
  readonly cost: readonly SluicePartView[];
  readonly canRepair: boolean;
  /** Pegel vor und nach dem Öffnen, gemessen wie auf der Messlatte. */
  readonly meters: { readonly from: number; readonly to: number };
  /** So viele haben zugestimmt, so viele braucht es. */
  readonly agreed: number;
  readonly needed: number;
}

export function sluiceView(game: Pick<GameHandle, "content" | "state" | "world" | "localPlayer">, sluice: SluiceObject): SluiceView {
  const { content, state, world, localPlayer } = game;
  const { openedSluices, repairedSluices, sluiceConsents } = state.progress;
  const { inventory } = ownPlayer(game);
  const cost = sluice.repairCost.map(({ item, count }) => ({
    item,
    need: count,
    have: countOf(inventory, item),
    madeAt: content.recipes.find(({ result }) => result.item === item)?.station ?? null,
  }));
  const agreed = sluiceConsents.find((entry) => entry.sluice === sluice.id)?.players ?? [];
  let status: SluiceView["status"] = "broken";
  if (openedSluices.includes(sluice.id)) status = "opened";
  else if (agreed.includes(localPlayer)) status = "waiting";
  else if (repairedSluices.includes(sluice.id)) status = "repaired";
  return {
    status,
    cost,
    canRepair: cost.every(({ need, have }) => have >= need),
    meters: { from: world.height - state.water.surfaceY, to: world.height - sluice.lowersToY },
    agreed: agreed.length,
    needed: state.players.filter(({ presence }) => presence !== "gone").length,
  };
}

/** Steht die Figur noch bei dem Ding? Nur für die Anzeige. Ob etwas wirklich geht, entscheidet die Spiellogik. */
export function isBeside({ position }: PlayerState, { x, y }: MapObject, { width, height, reach }: TuningFile["player"]): boolean {
  const dx = Math.max(0, Math.abs(position.x - (x + 0.5)) - (width + 1) / 2);
  const dy = Math.max(0, y - position.y, position.y - height - (y + 1));
  return Math.hypot(dx, dy) <= reach;
}

export interface DialogView {
  readonly running: DialogState;
  /** `null` ist die erzählende Stimme. */
  readonly speaker: string | null;
  readonly lines: readonly string[];
  /** Leer: Es geht ohne Auswahl weiter. */
  readonly choices: readonly DialogChoice[];
}

/** Das Gespräch, das dieses Gerät zeigt: das eigene, sonst eines, das auf alle wartet. */
export function dialogView({ content, state, localPlayer }: Pick<GameHandle, "content" | "state" | "localPlayer">): DialogView | null {
  let shown: DialogView | null = null;
  for (const running of state.dialogs) {
    const node = content.texts.dialogs.find(({ id }) => id === running.dialog)?.nodes.find(({ id }) => id === running.node);
    const isOwn = running.startedBy === localPlayer;
    if (!node || (!isOwn && (!node.needsAll || shown))) continue;
    const voice = content.texts.voices.find(({ id }) => id === node.speaker);
    const isFound = voice !== undefined && state.progress.foundVoices.includes(voice.id);
    shown = {
      running,
      speaker: (isFound ? voice.name : voice?.unknownName) ?? null,
      lines: node.lines,
      choices: visibleChoices(content, state, running),
    };
    if (isOwn) break;
  }
  return shown;
}

export function itemDef(content: GameContent, id: ItemId): ItemDef {
  return content.items.find((item) => item.id === id) ?? { id, kind: "material" };
}

export const itemName = (content: GameContent, id: ItemId) => content.texts.items[id]?.name ?? id;

