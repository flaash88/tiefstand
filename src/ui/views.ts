/** Was die Anzeige zeigt, berechnet aus Zustand und Inhalten. Ohne Browser, damit es sich testen lässt. */
import type {
  DialogChoice,
  DialogState,
  GameContent,
  GameHandle,
  InventoryState,
  ItemDef,
  ItemId,
  PlayerFocus,
  PlayerState,
  RecipeDef,
  TuningFile,
  WorldView,
} from "../contracts";
import { visibleChoices } from "../core/dialogs";

export function ownPlayer({ state, localPlayer }: Pick<GameHandle, "state" | "localPlayer">): PlayerState {
  const player = state.players.find(({ id }) => id === localPlayer);
  if (!player) throw new Error(`Eigener Spieler ${localPlayer} fehlt im Spielstand`);
  return player;
}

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

