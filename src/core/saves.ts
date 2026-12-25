import {
  MINUTES_PER_DAY,
  SAVE_VERSION,
  type Blackout,
  type BundleState,
  type GameContent,
  type GameState,
  type InventoryState,
  type ItemStack,
  type PlayerState,
  type SaveGame,
  type SaveProblem,
} from "../contracts";
import { fitBundles } from "./bundles";
import { overlapsSolid } from "./movement";
import { spawnPoint } from "./objects";
import { createSimulation } from "./simulation";
import { SOLO_PLAYER } from "./soloSession";
import type { World } from "./world";

export type LoadResult = { readonly state: GameState; readonly savedAt: string } | { readonly problem: SaveProblem };

/** `savedAt` als ISO-8601-Text, denn src/core kennt keine Uhr. */
export function writeSave(state: GameState, savedAt: string): string {
  return JSON.stringify({ game: "tiefstand", version: SAVE_VERSION, savedAt, state } satisfies SaveGame);
}

/**
 * Liest einen Stand für das Spiel allein. Die Datei kann von irgendwoher kommen, darum wird jedes Feld geprüft: Ein kaputter
 * Stand, der erst einmal übernommen ist, ließe das Spiel bei jedem Start wieder scheitern.
 */
export function readSave(text: string, content: GameContent): LoadResult {
  try {
    const save: unknown = JSON.parse(text);
    if (!isRecord(save) || save.game !== "tiefstand" || !isCount(save.version)) return { problem: "damaged" };
    // Version 1 kannte keine Ohnmacht und keine Bündel. Ihre Felder dürfen fehlen, darum ist nichts umzuwandeln.
    if (save.version > SAVE_VERSION) return { problem: "newer" };
    if (!isGameState(save.state) || save.state.mapId !== content.map.id) return { problem: "damaged" };

    const simulation = createSimulation(content);
    const state = fitToContent(save.state, content, simulation.worldOf);
    // Was trotz allem nicht spielbar ist, soll hier auffallen und nicht mitten im Spiel.
    simulation.step(state, { inputs: [], commands: [] });
    simulation.focusOf(state, SOLO_PLAYER);
    return { state, savedAt: typeof save.savedAt === "string" ? save.savedAt : "" };
  } catch {
    return { problem: "damaged" };
  }
}

/** Zwischen Speichern und Laden kann das Spiel ein Update bekommen haben. Was es nicht mehr gibt, fällt weg, der Rest bleibt. */
function fitToContent(state: GameState, content: GameContent, worldOf: (state: GameState) => World): GameState {
  const items = new Set(content.items.map(({ id }) => id));
  const tiles = new Set(content.tiles.map(({ id }) => id));
  const messages = new Set(content.texts.messages.map(({ id }) => id));
  const { isInside } = worldOf(state);

  const tileChanges = state.tileChanges.filter(({ x, y, tile }) => isInside(x, y) && (tile === null || tiles.has(tile)));
  const world = worldOf({ ...state, tileChanges });

  const fitItems = ({ counts }: InventoryState): InventoryState => ({
    counts: Object.fromEntries(Object.entries(counts).filter(([item]) => items.has(item))),
  });
  const fitPlayer = (player: PlayerState): PlayerState => {
    const isStuck = overlapsSolid(player.position, world, content.tuning.player);
    return {
      ...player,
      ...(isStuck && { position: spawnPoint(content.map), velocity: { x: 0, y: 0 } }),
      inventory: fitItems(player.inventory),
      ...(player.gathered && { gathered: fitItems(player.gathered) }),
      selectedPlaceable: player.selectedPlaceable !== null && items.has(player.selectedPlaceable) ? player.selectedPlaceable : null,
    };
  };

  return {
    ...state,
    tileChanges,
    ...(state.bundles && { bundles: fitBundles(state.bundles, world, content) }),
    players: state.players.map(fitPlayer),
    water: {
      ...state.water,
      pools: state.water.pools
        .map((pool) => ({ ...pool, cells: pool.cells.filter(({ x, y }) => !world.isSolid(x, y)) }))
        .filter(({ cells }) => cells.length > 0),
    },
    dialogs: state.dialogs.filter(
      ({ dialog, node, startedBy }) =>
        startedBy === SOLO_PLAYER &&
        content.texts.dialogs.some(({ id, nodes }) => id === dialog && nodes.some((known) => known.id === node)),
    ),
    progress: {
      ...state.progress,
      pendingMessages: state.progress.pendingMessages.filter(({ message }) => messages.has(message)),
      quests: state.progress.quests.flatMap((quest) => {
        const steps = content.quests.find(({ id }) => id === quest.quest)?.steps;
        if (!steps) return [];
        const isKnown = quest.status !== "active" || steps.some(({ id }) => id === quest.step);
        return isKnown ? quest : { ...quest, step: steps[0]?.id ?? null };
      }),
    },
  };
}

type Check = (value: unknown) => boolean;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const isText: Check = (value) => typeof value === "string";
const isFlag: Check = (value) => typeof value === "boolean";
// JSON kennt kein NaN, aber 1e999 wird beim Lesen unendlich.
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isWhole = (value: unknown): value is number => Number.isSafeInteger(value);
const isCount = (value: unknown): value is number => isWhole(value) && value > 0;
const isPositiveOrZero: Check = (value) => isNumber(value) && value >= 0;

const oneOf = (...options: readonly string[]): Check => (value) => options.some((option) => option === value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
const orMissing = (check: Check): Check => (value) => value === undefined || check(value);
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const recordOf = (check: Check): Check => (value) => isRecord(value) && Object.values(value).every(check);
/** Verlangt zu jedem Feld des Typs genau eine Prüfung. Kommt im Vertrag eines dazu, meldet es TypeScript hier. */
const shape = <T>(fields: { readonly [K in keyof Required<T>]: Check }): Check => {
  const checks = Object.entries<Check>(fields);
  return (value) => isRecord(value) && checks.every(([name, check]) => check(value[name]));
};

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type Control = PlayerState["control"];
type Water = GameState["water"];
type Progress = GameState["progress"];

const isPoint = shape<{ x: number; y: number }>({ x: isNumber, y: isNumber });
const tilePos = { x: isWhole, y: isWhole };
const texts = listOf(isText);

const isInput = shape<Control["lastInput"]>({
  moveX: isNumber,
  moveY: isNumber,
  jump: isFlag,
  mine: isFlag,
  build: isFlag,
  interact: isFlag,
  aim: orMissing(isPoint),
});

const isInventory = shape<InventoryState>({ counts: recordOf(isCount) });

const isPlayer = shape<PlayerState>({
  id: oneOf(SOLO_PLAYER),
  presence: oneOf("here"),
  position: isPoint,
  velocity: isPoint,
  facing: oneOf("left", "right"),
  pose: oneOf("idle", "run", "jump", "fall", "climb", "swim"),
  airSeconds: isNumber,
  maxAirSeconds: isNumber,
  inventory: isInventory,
  gathered: orMissing(isInventory),
  blackout: orMissing(
    orNull(
      shape<Blackout>({ cause: oneOf("air"), elapsedSeconds: isPositiveOrZero, durationSeconds: (value) => isNumber(value) && value > 0 }),
    ),
  ),
  selectedPlaceable: orNull(isText),
  control: shape<Control>({
    lastInput: isInput,
    airborneSeconds: isPositiveOrZero,
    jumpBufferSeconds: isPositiveOrZero,
    mining: orNull(shape<NonNullable<Control["mining"]>>({ tile: shape(tilePos), seconds: isPositiveOrZero })),
  }),
});

const isWater = shape<Water>({
  surfaceY: isNumber,
  lowering: orNull(
    shape<NonNullable<Water["lowering"]>>({
      sluice: isText,
      fromY: isNumber,
      toY: isNumber,
      elapsedSeconds: isPositiveOrZero,
      durationSeconds: (value) => isNumber(value) && value > 0,
    }),
  ),
  pools: listOf(shape<ElementOf<Water["pools"]>>({ surfaceY: isNumber, cells: listOf(shape(tilePos)) })),
});

const isProgress = shape<Progress>({
  repairedSluices: texts,
  sluiceConsents: listOf(shape<ElementOf<Progress["sluiceConsents"]>>({ sluice: isText, players: texts })),
  openedSluices: texts,
  collectedPickups: texts,
  foundVoices: texts,
  receivedMessages: texts,
  pendingMessages: listOf(shape<ElementOf<Progress["pendingMessages"]>>({ message: isText, atTick: isWhole })),
  quests: listOf(
    shape<ElementOf<Progress["quests"]>>({ quest: isText, status: oneOf("active", "done", "missed"), step: orNull(isText) }),
  ),
  endedDialogs: texts,
  decisions: recordOf(isText),
});

const checkState = shape<GameState>({
  mapId: isText,
  seed: isWhole,
  tick: (value) => isWhole(value) && value >= 0,
  clock: shape<GameState["clock"]>({
    day: isCount,
    minuteOfDay: (value) => isNumber(value) && value >= 0 && value < MINUTES_PER_DAY,
  }),
  // Im Koop liegt die Welt auf dem Server, ein Stand zum Mitnehmen hat genau eine Figur.
  players: (value) => Array.isArray(value) && value.length === 1 && value.every(isPlayer),
  water: isWater,
  tileChanges: listOf(shape<ElementOf<GameState["tileChanges"]>>({ ...tilePos, tile: orNull(isText) })),
  bundles: orMissing(
    listOf(
      shape<BundleState>({
        id: isText,
        owner: isText,
        position: isPoint,
        items: listOf(shape<ItemStack>({ item: isText, count: isCount })),
      }),
    ),
  ),
  dialogs: listOf(
    shape<ElementOf<GameState["dialogs"]>>({ dialog: isText, node: isText, startedBy: isText, votes: recordOf(isText) }),
  ),
  progress: isProgress,
});
const isGameState = (value: unknown): value is GameState => checkState(value);
