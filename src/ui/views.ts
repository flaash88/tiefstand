/** Was die Anzeige zeigt, berechnet aus Zustand und Inhalten. Ohne Browser, damit es sich testen lässt. */
import type {
  ItemStack,
  DialogChoice,
  DialogState,
  GameContent,
  GameHandle,
  GameState,
  InventoryState,
  ItemDef,
  ItemId,
  MapObject,
  Mood,
  ObjectId,
  PlayerFocus,
  PlayerId,
  PlayerState,
  ProgressState,
  QuestId,
  QuestStatus,
  TileId,
  TilePos,
  RadioMessageId,
  RecipeDef,
  SluiceObject,
  TuningFile,
  VoiceId,
  WorldView,
} from "../contracts";
import { costFor } from "../core/crafting";
import { dangerOf } from "../audio/heartbeat";
import { visibleChoices } from "../core/dialogs";
import { bagSize } from "../core/bag";
import { airBonusOf } from "../core/clothes";
import { isKnownRecipe } from "../core/spoils";
import { stockOf } from "../core/storage";
import { afterLowering } from "../core/water";
import { createWorld } from "../core/world";
import labels from "../../content/texte/oberflaeche.json";
import { benchLack, type Benches, type BenchLack } from "./benches";
import { BUBBLES, shellOf, type Shell } from "./bubbles";

export function ownPlayer({ state, localPlayer }: Pick<GameHandle, "state" | "localPlayer">): PlayerState {
  const player = state.players.find(({ id }) => id === localPlayer);
  if (!player) throw new Error(`Eigener Spieler ${localPlayer} fehlt im Spielstand`);
  return player;
}

/** Die eigene Figur, wie sie beim Craften zählt: Im Hafen gehört zur Tasche auch, was dort in Truhen liegt. */
export function crafterOf({ content, state, localPlayer }: Pick<GameHandle, "content" | "state" | "localPlayer">): PlayerState {
  const player = ownPlayer({ state, localPlayer });
  const inventory = stockOf(content, state, player);
  return inventory === player.inventory ? player : { ...player, inventory };
}

const METERS = new Intl.NumberFormat("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const metersText = (meters: number) => `${METERS.format(meters)} m`;

export const countOf = (inventory: InventoryState, item: ItemId) => inventory.counts[item] ?? 0;

export interface AirView {
  /** Unter Wasser und danach, bis der Vorrat wieder voll ist. */
  readonly visible: boolean;
  /** Füllung jeder Blase von 0 bis 1, die letzte leert sich zuerst. */
  readonly bubbles: readonly number[];
  /** Je nach bester Ausrüstung. */
  readonly shell: Shell;
  /** 0: kein Problem. Steigt ab der Warnschwelle bis 1, wenn nichts mehr da ist. */
  readonly danger: number;
}

export function airView(player: PlayerState, content: GameContent): AirView {
  const { airSeconds, maxAirSeconds } = player;
  const filled = (Math.max(0, airSeconds) / maxAirSeconds) * BUBBLES;
  return {
    visible: airSeconds < maxAirSeconds,
    bubbles: Array.from({ length: BUBBLES }, (_, index) => Math.min(1, Math.max(0, filled - index))),
    shell: shellOf(airBonusOf(content, player)),
    danger: dangerOf(airSeconds, content.tuning.air.warningSeconds),
  };
}

/** Der Tag dauert nur Minuten. Genauer angezeigt würde die Uhr ablenken. */
export const clockText = (minuteOfDay: number) => {
  const minutes = Math.floor(minuteOfDay / 10) * 10;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

export interface LevelView {
  /** Wasserstand, siehe `levelAt`. */
  readonly meters: number;
  /** Lage auf der Messlatte: 0 ist oben, 1 unten. */
  readonly surface: number;
  readonly highestSurface: number;
  readonly player: number;
  /** Wie tief die eigenen Bündel liegen. */
  readonly bundles: readonly number[];
  readonly sinking: boolean;
  /** Uhrzeit in der Spielwelt, auf zehn Minuten genau. */
  readonly clock: string;
}

/** So viele Meter zeigt der Pegel, wenn das Wasser auf dieser Höhe steht. Der Nullpunkt steht in den Inhalten, darum ändert sich keine Zahl, wenn die Karte wächst. */
export const levelAt = ({ map, tuning }: Pick<GameContent, "map" | "tuning">, surfaceY: number): number => (tuning.water.zeroY ?? (map.y ?? 0) + map.rows.length) - surfaceY;

export function levelView({ state, content, world }: GameHandle, player: PlayerState): LevelView {
  const onStaff = (y: number) => Math.min(1, Math.max(0, y / world.height));
  return {
    meters: levelAt(content, state.water.surfaceY),
    surface: onStaff(state.water.surfaceY),
    highestSurface: onStaff(content.map.startSurfaceY),
    player: onStaff(player.position.y),
    bundles: (state.bundles ?? []).filter(({ owner }) => owner === player.id).map(({ position }) => onStaff(position.y)),
    sinking: state.water.lowering !== null,
    clock: clockText(state.clock.minuteOfDay),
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

/** Warum gerade nichts abgebaut wird. `alive`: Erst, wenn es trocken liegt. `bedrock`: Nie. `fixed`: Leitern aus der Karte. `chestFull`: Eine Truhe, in der noch etwas liegt. */
export type MiningRefusal = "tooHard" | "alive" | "bedrock" | "tooFar" | "blocked" | "fixed" | "nothingThere" | "chestFull";

/**
 * Was jemand erfahren soll, der „Abbauen“ gedrückt hat, ohne dass etwas geschieht. Erst nach dem Rechenschritt fragen,
 * der den Druck gesehen hat: Vorher weiß das Spiel nicht, worauf er zielt. `null`: Es geht, oder es gibt nichts zu sagen.
 */
export function miningRefusal({ content, state, world }: Pick<GameHandle, "content" | "state" | "world">, focus: PlayerFocus, player: PlayerState): MiningRefusal | null {
  const { lastInput, mining } = player.control;
  if (mining || !lastInput.mine || player.blackout) return null;
  if (miningView(content, world, focus, player) === "tooHard") return "tooHard";
  const { position, facing } = player;
  const { height } = content.tuning.player;
  const reach = Math.floor(content.tuning.player.reach);
  const column = Math.floor(position.x);
  const [head, foot] = [Math.floor(position.y - height + 0.01), Math.floor(position.y - 0.01)];

  if (lastInput.aim) {
    // Ein Klick auf ein Ding oder auf ein Feld, das eben erst abgebaut wurde, braucht keine Antwort.
    if (focus.aimedObject || focus.targetTile) return null;
    const [x, y] = [Math.floor(lastInput.aim.x), Math.floor(lastInput.aim.y)];
    const id = world.tileAt(x, y);
    const isFar = Math.abs(x - column) > reach || y < head - reach || y > foot + reach;
    if (id === null) {
      const thing = placedAt(state, x, y);
      if (thing && isFar) return "tooFar";
      return thing?.kind === "storage" && thing.inventory.slots?.some((stack) => stack !== null) ? "chestFull" : null;
    }
    if (isFar) return "tooFar";
    if (isFixedLadder(content, state, x, y, id)) return "fixed";
    return stubbornness(content, id) ?? (canGive(content, id) ? "blocked" : "nothingThere");
  }
  if (focus.targetTile) return null;
  // Ohne Zielpunkt zählt, was vor der Figur und schräg unter ihr in Reichweite steht. Korallen wachsen meist am Boden.
  const forward = facing === "right" ? 1 : -1;
  const near = Array.from({ length: reach + 1 }, (_, step) => Array.from({ length: foot - head + 2 }, (__, row) => ({ x: column + forward * step, y: head + row }))).flat();
  const reasons = near.map(({ x, y }) => stubbornness(content, world.tileAt(x, y)));
  if (reasons.includes("alive")) return "alive";
  const isAtFixedLadder = [column, column + forward].some((x) => [head, foot].some((y) => isFixedLadder(content, state, x, y, world.tileAt(x, y))));
  return isAtFixedLadder ? "fixed" : "nothingThere";
}

/** Was dort hingestellt ist. Ein Werkplatz gilt auf jedem seiner Felder. */
const placedAt = ({ placed }: GameState, x: number, y: number) => placed?.find((thing) => thing.y === y && x >= thing.x && x < thing.x + (thing.kind === "station" ? (thing.width ?? 1) : 1));

/** Leitern, die schon auf der Karte stehen, bleiben. Sonst wäre mancher Ort nicht mehr zu erreichen. */
const isFixedLadder = ({ tiles }: GameContent, { tileChanges }: GameState, x: number, y: number, id: TileId | null) =>
  tiles.some((tile) => tile.id === id && tile.climbable) && !tileChanges.some((change) => change.x === x && change.y === y);

const canGive = ({ tiles }: GameContent, id: TileId | null) => tiles.some((tile) => tile.id === id && tile.mining);

function stubbornness({ tiles }: GameContent, id: TileId | null): "alive" | "bedrock" | null {
  const tile = tiles.find((candidate) => candidate.id === id);
  if (!tile?.solid || tile.mining) return null;
  return tiles.some((dry) => dry.id === tile.whenDry && dry.mining) ? "alive" : "bedrock";
}

export interface CostView {
  readonly item: ItemId;
  readonly need: number;
  readonly have: number;
}

export interface RecipeView {
  readonly cost: readonly CostView[];
  /** Fehlt Material, geht das vor. Was am Werkplatz fehlt, steht in benches.ts. */
  readonly status: "ready" | "missingItems" | BenchLack | "owned";
}

export const costView = (cost: readonly ItemStack[], { inventory }: PlayerState): CostView[] => cost.map(({ item, count }) => ({ item, need: count, have: countOf(inventory, item) }));
export const isPayable = (cost: readonly ItemStack[], player: PlayerState) => costView(cost, player).every(({ need, have }) => have >= need);

/** Hat man es schon und geht es um den nächsten Schritt daran (`improves`), zählt der wie ein eigenes Rezept. */
export function recipeView(content: GameContent, recipe: RecipeDef & { readonly improves?: object }, player: PlayerState, benches: Benches): RecipeView {
  const cost = costView(recipe.cost, player);
  if (!recipe.improves && isOwned(content, player, recipe.result.item)) return { cost, status: "owned" };
  return { cost, status: cost.some(({ need, have }) => have < need) ? "missingItems" : (benchLack(content, recipe, benches) ?? "ready") };
}

let priced: { readonly content: GameContent; readonly crafted: ProgressState["crafted"]; readonly learned: string; readonly player: PlayerId; readonly result: GameContent } | null = null;

/** Die Inhalte mit den Preisen, die für einen selbst gelten, ohne das, was die Gruppe erst lernen muss. Hat ein anderer etwas schon gebaut, fehlt darin beim ersten Mal die Tierbeute. */
export function pricedFor({ content, state, localPlayer: player }: Pick<GameHandle, "content" | "state" | "localPlayer">): GameContent {
  const { crafted } = state.progress;
  const known = content.recipes.filter((recipe) => isKnownRecipe(content, state, recipe));
  const learned = known.flatMap(({ id, lesson, learnedBy }) => (lesson || learnedBy ? [id] : [])).join();
  if (priced?.content === content && priced.crafted === crafted && priced.learned === learned && priced.player === player) return priced.result;
  const recipes = known.map((recipe) => {
    const cost = costFor(content, state, player, recipe);
    return cost.length === recipe.cost.length ? recipe : { ...recipe, cost };
  });
  priced = { content, crafted, learned, player, result: recipes.length === content.recipes.length && recipes.every((recipe, i) => recipe === content.recipes[i]) ? content : { ...content, recipes } };
  return priced.result;
}

/** Davon braucht man nur eines: Werkzeug, Waffen und Hilfsmittel. Ein zweites gleiches lehnt die Spiellogik ab. */
export const isSingle = ({ items }: GameContent, item: ItemId) => items.some(({ id, kind }) => id === item && (kind === "tool" || kind === "weapon" || kind === "gadget" || kind === "clothing"));

/** Davon hat man schon eines und braucht kein zweites. Ein Beutel liegt nicht in der Tasche, er ist sie. Gleich groß oder größer genügt. */
export function isOwned(content: GameContent, player: PlayerState, item: ItemId): boolean {
  const def = content.items.find(({ id }) => id === item);
  return def?.kind === "bag" ? def.slots <= bagSize(content, player) : isSingle(content, item) && countOf(player.inventory, item) > 0;
}

export const timesCraftable = ({ cost }: RecipeDef, { inventory }: PlayerState) =>
  Math.min(...cost.map(({ item, count }) => Math.floor(countOf(inventory, item) / count)));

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
  const { content, state, localPlayer } = game;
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
    meters: { from: levelAt(content, state.water.surfaceY), to: levelAt(content, sluice.lowersToY) },
    agreed: agreed.length,
    needed: state.players.filter(({ presence }) => presence !== "gone").length,
  };
}

/** Was sich beim Absenken an einem Material ändert. */
export interface LoweringChange {
  readonly item: ItemId;
  /** `gone`: Es vertrocknet, wo kein Wasser stehen bleibt. `new`: Danach lässt es sich abbauen. */
  readonly change: "gone" | "new";
  /** Ein Werkzeug, das noch fehlt und dieses Material braucht. */
  readonly tool: { readonly item: ItemId; readonly need: number; readonly have: number } | null;
}

/** Eine Vorschau gilt, bis jemand die Welt umbaut. Dann ist die Liste der Änderungen eine neue. */
const forecasts = new WeakMap<GameState["tileChanges"], { readonly content: GameContent; readonly surfaceY: number; readonly toY: number; readonly found: ReadonlyMap<ItemId, LoweringChange["change"]> }>();

/** Rechnet das Absenken mit der Spiellogik zu Ende. Nur sie weiß, in welchen Mulden Wasser stehen bleibt. */
function forecast(content: GameContent, state: GameState, { id, lowersToY: toY }: Pick<SluiceObject, "id" | "lowersToY">): ReadonlyMap<ItemId, LoweringChange["change"]> {
  const { surfaceY } = state.water;
  const known = forecasts.get(state.tileChanges);
  if (known?.content === content && known.surfaceY === surfaceY && known.toY === toY) return known.found;
  const worldOf = createWorld(content.map, content.tiles);
  const lowering = { sluice: id, fromY: surfaceY, toY, elapsedSeconds: 0, durationSeconds: content.tuning.water.loweringSeconds };
  const [before, after] = [worldOf(state), worldOf(afterLowering(content, worldOf, { ...state, water: { ...state.water, lowering } }))];
  const found = new Map<ItemId, LoweringChange["change"]>();
  for (let y = 0; y < before.height; y++) {
    for (let x = 0; x < before.width; x++) {
      if (before.tileAt(x, y) === after.tileAt(x, y)) continue;
      const [wet, dry] = [before, after].map((world) => world.defAt(x, y)?.mining?.drops.map(({ item }) => item) ?? []);
      for (const item of wet ?? []) if (!dry?.includes(item)) found.set(item, "gone");
      for (const item of dry ?? []) if (!wet?.includes(item)) found.set(item, "new");
    }
  }
  forecasts.set(state.tileChanges, { content, surfaceY, toY, found });
  return found;
}

/** Was vertrocknet und was dazukommt, wenn diese Schleuse aufgeht, und ob das Material für ein Werkzeug noch fehlt. */
export function loweringChanges(game: Pick<GameHandle, "content" | "state" | "localPlayer">, sluice: Pick<SluiceObject, "id" | "lowersToY">): LoweringChange[] {
  const { content, state } = game;
  const own = ownPlayer(game).inventory;
  // Was daheim in einer Truhe liegt, fehlt auch nicht.
  const has = (item: ItemId) => (state.placed ?? []).reduce((sum, thing) => sum + (thing.kind === "storage" ? countOf(thing.inventory, item) : 0), countOf(own, item));
  const toolFor = (item: ItemId): LoweringChange["tool"] => {
    for (const { result, cost } of content.recipes) {
      // Auch das Seil der Lufttasche braucht Fasern. Bereits fertige Teile nicht doppelt zählen.
      const need = cost.reduce((sum, part) => {
        if (part.item === item) return sum + part.count;
        const missing = part.count - has(part.item);
        const recipe = content.recipes.find(r => r.result.item === part.item);
        const raw = recipe?.cost.find(c => c.item === item);
        return recipe && raw && missing > 0 ? sum + Math.ceil(missing / recipe.result.count) * raw.count : sum;
      }, 0);
      const isTool = content.items.some(({ id, kind }) => id === result.item && kind === "tool");
      if (need && isTool && has(result.item) === 0) return { item: result.item, need, have: has(item) };
    }
    return null;
  };
  // Zuerst, was man verliert.
  return [...forecast(content, state, sluice)].toSorted(([, a], [, b]) => a.localeCompare(b)).map(([item, change]) => ({ item, change, tool: change === "gone" ? toolFor(item) : null }));
}

/** Steht die Figur noch bei dem Ding? Nur für die Anzeige. Ob etwas wirklich geht, entscheidet die Spiellogik. */
export function isBeside({ position }: PlayerState, { x, y }: TilePos, { width, height, reach }: TuningFile["player"]): boolean {
  const dx = Math.max(0, Math.abs(position.x - (x + 0.5)) - (width + 1) / 2);
  const dy = Math.max(0, y - position.y, position.y - height - (y + 1));
  return Math.hypot(dx, dy) <= reach;
}

/** Solange man eine Stimme nicht gefunden hat, heißt sie nur so, wie sie klingt. */
export function voiceName({ content, state }: Pick<GameHandle, "content" | "state">, id: VoiceId): string {
  const voice = content.texts.voices.find((candidate) => candidate.id === id);
  return (state.progress.foundVoices.includes(id) ? voice?.name : voice?.unknownName) ?? id;
}

export interface LogEntry {
  readonly id: RadioMessageId;
  readonly speaker: string;
  readonly lines: readonly string[];
}

/** Alles, was über Funk gekommen ist, das Neueste zuerst. */
export function radioLog(game: Pick<GameHandle, "content" | "state">): readonly LogEntry[] {
  return game.state.progress.receivedMessages
    .flatMap((id) => game.content.texts.messages.filter((message) => message.id === id))
    .map(({ id, voice, lines }) => ({ id, speaker: voiceName(game, voice), lines }))
    .toReversed();
}

/** Hat an diesem Funkgerät schon jemand geantwortet? Wer sich meldet, ohne dass man etwas tut, zählt nicht. */
export function hasAnswered({ content, state }: Pick<GameHandle, "content" | "state">, radio: ObjectId): boolean {
  const { receivedMessages } = state.progress;
  return content.texts.messages.some(({ id, start }) => start?.on?.on === "objectUsed" && start.on.object === radio && receivedMessages.includes(id));
}

/** Das Funkgerät, an dem jemand gerufen hat und noch auf Antwort wartet. */
export function callingRadio(game: Pick<GameHandle, "content" | "state">): MapObject | null {
  if (game.state.progress.receivedMessages.length === 0) return null;
  return game.content.map.objects.find(({ id, kind }) => kind === "radio" && !hasAnswered(game, id)) ?? null;
}

export interface QuestView {
  readonly id: QuestId;
  readonly status: QuestStatus;
  readonly title: string;
  /** Hinweis zum laufenden Schritt, nach dem Ende das Ergebnis. */
  readonly hint: string;
}

/** Begonnene Quests in der Reihenfolge, in der sie begonnen haben. */
export function questViews({ content, state }: Pick<GameHandle, "content" | "state">): readonly QuestView[] {
  return state.progress.quests.flatMap(({ quest: id, status, step }) => {
    const text = content.texts.quests[id];
    if (!text) return [];
    const hint = status === "active" ? (step === null ? "" : (text.steps[step] ?? "")) : labels.quests[status];
    return [{ id, status, title: text.title, hint }];
  });
}

export interface DialogView {
  readonly running: DialogState;
  /** `null` ist die erzählende Stimme. */
  readonly speaker: string | null;
  readonly voice: VoiceId | null;
  readonly mood: Mood | undefined;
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
    shown = {
      running,
      speaker: node.speaker === null ? null : voiceName({ content, state }, node.speaker),
      voice: node.speaker,
      mood: node.mood,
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

