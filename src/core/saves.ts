import {
  CAVE_VERSION,
  HOTBAR_KINDS,
  HOTBAR_PLACES,
  MAP_SIGN_KINDS,
  MAX_MAP_SIGN_TEXT,
  MAX_MAP_SIGNS,
  MAX_STORAGE_NAME,
  MINUTES_PER_DAY,
  SAVE_VERSION,
  STORAGE_COLORS,
  WORN_SLOTS,
  type ActorAction,
  type ActorState,
  type AttackAction,
  type BasinState,
  type Blackout,
  type ChartState,
  type FormerLevel,
  type MapSign,
  type SleepState,
  type BossAction,
  type BossState,
  type BundleState,
  type CraftedState,
  type CraftSkill,
  type Crust,
  type DecisionMemory,
  type DodgeAction,
  type DrainedPool,
  type DropState,
  type EatAction,
  type EncounterState,
  type FallingRock,
  type FighterAction,
  type FighterState,
  type FillAction,
  type GameContent,
  type GameState,
  type HandiworkState,
  type HarpoonState,
  type HotbarState,
  type InventoryState,
  type ItemPlace,
  type ItemStack,
  type KeptItems,
  type LearnedLesson,
  type LureStoneState,
  type MementoState,
  type PieceState,
  type PlacedState,
  type PlayerState,
  type PourAction,
  type ProjectileState,
  type PumpState,
  type ResidentState,
  type RestPlaceState,
  type Rope,
  type SaveGame,
  type SaveProblem,
  type SlotStack,
  type Spill,
  type StationState,
  type SpitState,
  type StorageState,
  type StrandedState,
  type TalkState,
  type TilePos,
  type TiltStepState,
  type WedgeState,
  type WorkTarget,
  type WornState,
} from "../contracts";
import { fullHealth, homeOf, sectionOf, setupOf } from "./bossState";
import { fitBundles } from "./bundles";
import { fitDrops } from "./drops";
import { stationAt } from "./benches";
import { fitBags } from "./fitBags";
import { withRoomForBenches, withWorkbench } from "./harborRoom";
import { fitWork } from "./handiwork";
import { withKnownRecipes } from "./learning";
import { benchOf, standingOn } from "./placed";
import { fitFighter } from "./fighter";
import { isBlock } from "./chart";
import { clamp, lastTile } from "./geometry";
import { stoneAt } from "./lureStones";
import { isStuckAt, overlapsSolid } from "./movement";
import { spawnPoint } from "./objects";
import { createSimulation } from "./simulation";
import { SOLO_PLAYER } from "./soloSession";
import type { Step } from "./step";
import { giveMarks, moveIn } from "./reunion";
import { strand } from "./strandings";
import { isWall, mostDrop, tilesOf } from "./tiltSteps";
import { TRAIL_LENGTH } from "./unstick";
import { fitBasins, fillNewBasins } from "./wheels";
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
    // Was ab Version 2 dazugekommen ist, darf fehlen. Darum ist nichts umzuwandeln.
    if (save.version > SAVE_VERSION) return { problem: "newer" };
    if (!isGameState(save.state) || save.state.mapId !== content.map.id) return { problem: "damaged" };
    if ((save.state.caveVersion ?? 1) > CAVE_VERSION) return { problem: "newer" };

    const simulation = createSimulation(content);
    const step: Step = { content, worldOf: simulation.worldOf, events: [], state: fitToContent(save.state, content, simulation.worldOf) };
    fillNewBasins(step);
    strand(step, "loaded");
    giveMarks(step);
    moveIn(step, true);
    const world = simulation.worldOf(step.state);
    const state = withKnownRecipes(content, withWorkbench(content, withRoomForBenches(content, step.state, world), world));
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
  const onHotbar = new Set(content.items.filter(({ kind }) => HOTBAR_KINDS.includes(kind)).map(({ id }) => id));
  const fitHotbar = ({ places, isArranged }: HotbarState): HotbarState => ({
    isArranged,
    places: Array.from({ length: HOTBAR_PLACES }, (_, index) => {
      const id = places[index] ?? null;
      return id !== null && onHotbar.has(id) && places.indexOf(id) === index ? id : null;
    }),
  });
  const isStuck = ({ position }: PlayerState) => isStuckAt(position, world, content.tuning.player);
  /** Wer versetzt wird, steht nicht mehr neben der Person. Das Gespräch mit ihr ist damit vorbei. */
  const leftTalking = new Set(state.players.filter((player) => player.talk && isStuck(player)).map(({ id }) => id));
  const fitPlayer = (player: PlayerState): PlayerState => {
    return {
      ...player,
      ...(isStuck(player) && { position: spawnPoint(content.map), velocity: { x: 0, y: 0 }, talk: null, trail: [] }),
      ...(player.fighter && { fighter: fitFighter(content, player.fighter) }),
      ...(player.handiwork && { handiwork: isStuck(player) ? null : fitWork(content, player, state) }),
      ...(player.hotbar && { hotbar: fitHotbar(player.hotbar) }),
      ...(player.gathered && { gathered: fitItems(player.gathered) }),
      selectedPlaceable: player.selectedPlaceable !== null && items.has(player.selectedPlaceable) ? player.selectedPlaceable : null,
    };
  };

  // Solange es noch gar keine Arten gibt, bleibt jeder, wie er ist.
  const isKnownSpecies = (id: string) => !content.species?.length || content.species.some((species) => species.id === id);
  const isKnownActor = (actor: ActorState) => actor.kind !== "stranded" || isKnownSpecies(actor.species);

  const isOpen = (x: number, y: number) => world.isInside(x, y) && !world.isSolid(x, y);
  const harbor = spawnPoint(content.map);
  const fitActor = (actor: ActorState): ActorState => {
    const refuge = actor.kind === "stranded" && standsFree(actor.home) ? actor.home : harbor;
    return standsFree(actor.position) ? actor : { ...actor, position: refuge, velocity: { x: 0, y: 0 } };
  };
  const standsFree = ({ x, y }: ActorState["position"]) => isOpen(Math.floor(x), lastTile(y));
  /** Nichts Aufgestelltes geht verloren, schon gar kein volles Lager. */
  const fitPlaced = (before: PlacedState): PlacedState => {
    const bench = benchOf(content, before.item);
    // Ob ein Werkplatz hier noch passt, prüft `withRoomForBenches`.
    if (before.kind === "station" && bench) return stationAt({ ...before, bench }, before, before.level);
    const thing: PlacedState = before.kind === "station" ? { ...before, width: 1 } : before;
    const isFree = thing.kind === "lureStone" ? !overlapsSolid(thing.position, world, { width: 1, height: 1 }) : standingOn(thing).every(({ x, y }) => isOpen(x, y));
    const at = { x: Math.floor(harbor.x), y: lastTile(harbor.y) };
    return {
      ...thing,
      ...(!isFree && at),
      ...(!isFree && thing.kind === "lureStone" && stoneAt(at)),
      ...(thing.kind === "tiltStep" && { drop: Math.min(thing.drop, mostDrop(content, thing)) }),
    };
  };
  /** Ein Steg ohne Wand oder mit Fels in seinem Weg käme nirgends mehr unter. Er liegt dann in der Tasche. */
  const isLoose = (thing: PlacedState) => thing.kind === "tiltStep" && !(isWall(world.defAt(thing.x - thing.side, thing.y)) && tilesOf(thing).every(({ x, y }) => isOpen(x, y)));
  const loose = (state.placed ?? []).filter(isLoose);
  const canBeWet = (x: number, y: number) => !world.holdsWater(x, y);

  const fitted: GameState = {
    ...state,
    tileChanges,
    ...(state.bundles && { bundles: fitBundles(state.bundles, world, content) }),
    ...(state.drops && { drops: fitDrops(state.drops, world, content) }),
    ...(state.actors && { actors: state.actors.filter(isKnownActor).map(fitActor) }),
    ...(state.bosses && { bosses: state.bosses.flatMap((boss) => fitBoss(content, boss) ?? []) }),
    ...(state.projectiles && {
      projectiles: state.projectiles.filter((shot) => (shot.kind === "harpoon" ? items.has(shot.weapon) : isKnownSpecies(shot.species))),
    }),
    // Ein Prallkeil gehört in die Tasche. Gibt es ihn dort nicht mehr, steht er auch nicht mehr da.
    ...(state.placed && { placed: state.placed.filter((thing) => !isLoose(thing) && (thing.kind !== "wedge" || items.has(thing.item))).map(fitPlaced) }),
    players: state.players.map(fitPlayer),
    water: {
      ...state.water,
      // Vor der Karte hat sich niemand gemerkt, wo das Meer stand. Am ersten Tag stand es dort, wo es immer beginnt.
      ...(!state.water.former && state.water.surfaceY > content.map.startSurfaceY && { former: [{ surfaceY: content.map.startSurfaceY, day: 1 }] }),
      pools: fitCells(state.water.pools, canBeWet),
      ...(state.water.basins && { basins: fitBasins(content, state.water.basins) }),
      ...(state.water.spills && { spills: fitCells(state.water.spills, canBeWet) }),
      // Der frühere Stand gilt auch unter dem, was gerade im leeren Becken steht. Was davon nass werden kann, prüft der Regen.
      ...(state.water.drained && { drained: fitCells(state.water.drained, world.isInside) }),
    },
    dialogs: state.dialogs.filter(
      ({ dialog, node, startedBy }) =>
        startedBy === SOLO_PLAYER &&
        !leftTalking.has(startedBy) &&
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
  return fitBags(content, fitted, worldOf(fitted), loose.map(({ item }) => ({ item, count: 1 })));
}

/** Zwischen zwei Fassungen des Spiels können Arena und Abschnitte anders geworden sein. Was entschieden ist, bleibt entschieden. */
function fitBoss(content: GameContent, boss: BossState): BossState | null {
  const setup = setupOf(content, boss.id);
  if (!setup || setup.def.id !== boss.boss) return null;
  const { def, object } = setup;
  const section = Math.min(boss.section, def.sections.length - 1);
  const { width } = sectionOf(def, { section });
  const { attack } = boss.action;
  const isUnknown = attack !== undefined && def.attacks[attack] === undefined;
  return {
    ...boss,
    section,
    health: Math.min(boss.health, fullHealth(def, { section, healthFactor: boss.healthFactor })),
    position: { x: clamp(boss.position.x, object.floor.from + width / 2, object.floor.to - width / 2), y: homeOf(object).y },
    pillars: (object.pillars ?? []).map((_, index) => boss.pillars[index] ?? true),
    rocks: boss.rocks.filter(({ pillar }) => pillar === undefined || pillar < (object.pillars?.length ?? 0)),
    ...(isUnknown && { action: { phase: "idle", elapsedSeconds: 0 } }),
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
const isPositive: Check = (value) => isNumber(value) && value > 0;

const oneOf = (...options: readonly (string | number)[]): Check => (value) => options.some((option) => option === value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
const orMissing = (check: Check): Check => (value) => value === undefined || check(value);
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const recordOf = (check: Check): Check => (value) => isRecord(value) && Object.values(value).every(check);
/** Verlangt zu jedem Feld des Typs genau eine Prüfung. Kommt im Vertrag eines dazu, meldet es TypeScript hier. */
const shape = <T>(fields: { readonly [K in keyof Required<T>]: Check }): Check => {
  const checks = Object.entries<Check>(fields);
  return (value) => isRecord(value) && checks.every(([name, check]) => check(value[name]));
};

const variantOf = (field: string, variants: Readonly<Record<string, Check>>): Check => {
  const checks = new Map(Object.entries(variants));
  return (value) => {
    const name = isRecord(value) && value[field];
    return typeof name === "string" && (checks.get(name)?.(value) ?? false);
  };
};
/** Wie `shape`, aber je nach `kind` ein anderer Typ. Kommt eine Art dazu, meldet es TypeScript hier. */
const kinds = <T extends { readonly kind: string }>(variants: { readonly [K in T["kind"]]: Check }): Check => variantOf("kind", variants);

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type Control = PlayerState["control"];
type Water = GameState["water"];
type Progress = GameState["progress"];

const isPoint = shape<{ x: number; y: number }>({ x: isNumber, y: isNumber });
const tilePos = { x: isWhole, y: isWhole };
const texts = listOf(isText);
const actorFields = { id: isText, position: isPoint, velocity: isPoint, facing: oneOf("left", "right") };
const placedFields = { ...tilePos, id: isText, item: isText };

const isInput = shape<Control["lastInput"]>({
  moveX: isNumber,
  moveY: isNumber,
  jump: isFlag,
  mine: isFlag,
  build: isFlag,
  interact: isFlag,
  dodge: orMissing(isFlag),
  aim: orMissing(isPoint),
  aimMoved: orMissing(isFlag),
});

const isSlot = (value: unknown): value is number => isWhole(value) && value >= 0;
/** Mehr hat niemand gesammelt. Eine von Hand veränderte Datei soll das Laden nicht aufhalten. */
const MOST = 1_000_000;
const isAmount: Check = (value) => isCount(value) && value <= MOST;
const stackFields = { item: isText, count: isAmount };
const isSlotStack = shape<SlotStack>({ ...stackFields, piece: orMissing(shape<PieceState>({ upgrades: orMissing(isCount), isFine: orMissing(isFlag) })), isStarred: orMissing(isFlag) });
const isInventory = shape<InventoryState>({ counts: recordOf(isAmount), slots: orMissing(listOf(orNull(isSlotStack))), aside: orMissing(listOf(isSlotStack)) });

const actionFields = { kind: isText, elapsedSeconds: isPositiveOrZero };
const isFighterAction = kinds<FighterAction>({
  attack: shape<AttackAction>({
    ...actionFields,
    weapon: isText,
    phase: oneOf("windup", "strike", "recover"),
    heavy: isFlag,
    isReleased: orMissing(isFlag),
    aim: isPoint,
    struck: texts,
  }),
  pour: shape<PourAction>({ ...actionFields, gadget: isText, phase: oneOf("windup", "recover"), aim: isPoint }),
  fill: shape<FillAction>({ ...actionFields, gadget: isText }),
  eat: shape<EatAction>({ ...actionFields, food: isText }),
  dodge: shape<DodgeAction>({ ...actionFields, direction: oneOf("left", "right") }),
});

const isFighter = shape<FighterState>({
  health: isPositiveOrZero,
  maxHealth: isPositive,
  equipment: shape<FighterState["equipment"]>({ melee: orNull(isText), ranged: orNull(isText), gadget: orNull(isText) }),
  hand: oneOf("tool", "melee", "ranged"),
  charges: recordOf((value) => isWhole(value) && value >= 0),
  action: orNull(isFighterAction),
  graceSeconds: isPositiveOrZero,
  dodgeCooldownSeconds: isPositiveOrZero,
  eatCooldownSeconds: isPositiveOrZero,
  healing: orNull(shape<NonNullable<FighterState["healing"]>>({ amount: isPositiveOrZero, secondsLeft: isPositiveOrZero })),
  boost: orNull(shape<NonNullable<FighterState["boost"]>>({ food: isText, secondsLeft: isPositiveOrZero })),
  queued: orMissing(orNull(shape<NonNullable<FighterState["queued"]>>({ kind: oneOf("attack", "gadget", "dodge"), secondsLeft: isPositiveOrZero }))),
  shove: orMissing(orNull(shape<NonNullable<FighterState["shove"]>>({ speed: isNumber, secondsLeft: isPositiveOrZero }))),
  difficulty: oneOf("gentle", "normal", "harsh"),
});

type PlaceAt<A extends ItemPlace["at"]> = Extract<ItemPlace, { readonly at: A }>;
const isItemPlace = variantOf("at", {
  bag: shape<PlaceAt<"bag">>({ at: isText, slot: isSlot }),
  storage: shape<PlaceAt<"storage">>({ at: isText, storage: isText, slot: isSlot }),
  worn: shape<PlaceAt<"worn">>({ at: isText, slot: oneOf(...WORN_SLOTS) }),
} satisfies Readonly<Record<ItemPlace["at"], Check>>);

type Work<K extends WorkTarget["kind"]> = Extract<WorkTarget, { readonly kind: K }>;
const isHandiwork = shape<HandiworkState>({
  kind: oneOf("forge"),
  work: kinds<WorkTarget>({
    recipe: shape<Work<"recipe">>({ kind: isText, recipe: isText }),
    upgrade: shape<Work<"upgrade">>({ kind: isText, upgrade: isText, at: isItemPlace }),
    refine: shape<Work<"refine">>({ kind: isText, item: isText, at: isItemPlace }),
  }),
  placed: isText,
  standX: orMissing(isNumber),
  from: orMissing(isPoint),
  phase: oneOf("heating", "working"),
  heat: (value) => isNumber(value) && value >= 0 && value <= 1,
  momentInSeconds: orNull(isNumber),
  blows: listOf(oneOf("good", "early", "late")),
  blowsNeeded: isCount,
});

const isWorn = orMissing(orNull(isText));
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
  bag: orMissing(isText),
  isBagFull: orMissing(isFlag),
  gathered: orMissing(isInventory),
  blackout: orMissing(
    orNull(
      shape<Blackout>({ cause: oneOf("air", "health"), elapsedSeconds: isPositiveOrZero, durationSeconds: isPositive }),
    ),
  ),
  fighter: orMissing(isFighter),
  worn: orMissing(
    shape<WornState>({ head: isWorn, chest: isWorn, legs: isWorn, feet: isWorn, fins: isWorn, air: isWorn, light: isWorn }),
  ),
  restPlace: orMissing(orNull(isText)),
  resting: orMissing(orNull(isText)),
  handiwork: orMissing(orNull(isHandiwork)),
  skill: orMissing(shape<CraftSkill>({ made: texts, fine: texts, byButton: isFlag })),
  sleep: orMissing(orNull(shape<SleepState>({ in: isText, isBed: isFlag, until: orMissing(oneOf("morning", "evening")), seconds: isPositiveOrZero }))),
  rope: orMissing(orNull(shape<Rope>({ gadget: isText, at: isPoint, to: isPoint }))),
  talk: orMissing(orNull(shape<TalkState>({ with: isText, standX: isNumber }))),
  trail: orMissing((value) => listOf(isPoint)(value) && (value as readonly unknown[]).length <= TRAIL_LENGTH),
  unstickSeconds: orMissing(isPositiveOrZero),
  finds: orMissing(listOf(isText)),
  selectedPlaceable: orNull(isText),
  hotbar: orMissing(shape<HotbarState>({ places: listOf(orNull(isText)), isArranged: isFlag })),
  control: shape<Control>({
    lastInput: isInput,
    airborneSeconds: isPositiveOrZero,
    jumpBufferSeconds: isPositiveOrZero,
    mining: orNull(shape<NonNullable<Control["mining"]>>({ tile: shape(tilePos), seconds: isPositiveOrZero })),
    building: orMissing(orNull(shape<NonNullable<Control["building"]>>({ at: shape(tilePos), seconds: isPositiveOrZero }))),
    lookSeconds: orMissing(isPositiveOrZero),
    untilReleased: orMissing(isFlag),
  }),
});

const isFate = oneOf("slay", "release");
const isBoss = shape<BossState>({
  id: isText,
  boss: isText,
  mode: oneOf("waiting", "fighting", "resting", "yielded", "leading", "settled"),
  section: (value) => isWhole(value) && value >= 0,
  health: isPositiveOrZero,
  position: isPoint,
  facing: oneOf("left", "right"),
  moving: isNumber,
  action: shape<BossAction>({ phase: oneOf("idle", "wake", "announce", "attack", "recover", "open", "dazed"), elapsedSeconds: isPositiveOrZero, attack: orMissing(isText), struck: orMissing(texts) }),
  hunts: texts,
  attacks: isPositiveOrZero,
  pauseSeconds: isPositiveOrZero,
  wetSeconds: isPositiveOrZero,
  crust: orNull(shape<Crust>({ hits: isPositiveOrZero, brokenSeconds: isPositiveOrZero })),
  pillars: listOf(isFlag),
  bumps: isPositiveOrZero,
  rocks: listOf(shape<FallingRock>({ x: isNumber, secondsLeft: isPositiveOrZero, pillar: orMissing((value) => isWhole(value) && value >= 0) })),
  wreckX: orMissing(isNumber),
  healthFactor: orMissing(isPositive),
  absentSeconds: orMissing(isPositiveOrZero),
  lost: orMissing(shape<NonNullable<BossState["lost"]>>({ fromStart: isFlag })),
  losses: isPositiveOrZero,
  hitAtTick: orMissing(isPositiveOrZero),
  votes: recordOf(isFate),
  fate: orMissing(isFate),
});

const isActor = kinds<ActorState>({
  stranded: shape<StrandedState>({
    ...actorFields,
    kind: isText,
    species: isText,
    home: isPoint,
    health: isPositiveOrZero,
    wetSeconds: isPositiveOrZero,
    crust: orNull(shape<Crust>({ hits: isPositiveOrZero, brokenSeconds: isPositiveOrZero })),
    action: shape<ActorAction>({ phase: oneOf("idle", "announce", "attack", "open", "down"), elapsedSeconds: isPositiveOrZero, target: orNull(isText), struck: orMissing(listOf(isText)), wet: orMissing(isFlag), isExposed: orMissing(isFlag) }),
    spawn: orMissing(isText),
    steadySeconds: orMissing(isPositiveOrZero),
    isOutwitted: orMissing(isFlag),
    mark: orMissing(isText),
    isRescued: orMissing(isFlag),
    hitAtTick: orMissing(isPositiveOrZero),
    coverTurnedAtTick: orMissing(isPositiveOrZero),
    coverSide: orMissing(oneOf(-1, 0, 1)),
    pauseSeconds: orMissing(isPositiveOrZero),
    unreachedSeconds: orMissing(isPositiveOrZero),
    unseenSeconds: orMissing(isPositiveOrZero),
    coverSeconds: orMissing(isPositiveOrZero),
    hooked: orMissing(orNull(shape<NonNullable<StrandedState["hooked"]>>({ player: isText, secondsLeft: isPositiveOrZero }))),
    leash: orMissing(
      orNull(shape<NonNullable<StrandedState["leash"]>>({ player: isText, gadget: isText, at: isPoint, side: oneOf(-1, 1), length: isPositiveOrZero, secondsLeft: isPositiveOrZero })),
    ),
    lured: orMissing(orNull(shape<NonNullable<StrandedState["lured"]>>({ x: isNumber, secondsLeft: isPositiveOrZero }))),
    pull: orMissing(orNull(shape<NonNullable<StrandedState["pull"]>>({ waitSeconds: isPositiveOrZero, seconds: isPositiveOrZero, way: isNumber }))),
  }),
  resident: shape<ResidentState>({ ...actorFields, kind: isText, voice: isText }),
});

const projectileFields = { id: isText, kind: isText, position: isPoint, velocity: isPoint, flown: isPositiveOrZero };
const isProjectile = kinds<ProjectileState>({
  harpoon: shape<HarpoonState>({
    ...projectileFields,
    player: isText,
    weapon: isText,
    heavy: isFlag,
    isReturning: isFlag,
    caught: orNull(isText),
    outSeconds: orMissing(isPositiveOrZero),
    hasHit: orMissing(isFlag),
  }),
  spit: shape<SpitState>({ ...projectileFields, actor: isText, species: isText }),
});

const isPlaced = kinds<PlacedState>({
  pump: shape<PumpState>({ ...placedFields, kind: isText, isRunning: isFlag }),
  storage: shape<StorageState>({ ...placedFields, kind: isText, inventory: isInventory, name: orMissing((value) => typeof value === "string" && value.length <= MAX_STORAGE_NAME), color: orMissing(oneOf(...STORAGE_COLORS)) }),
  restPlace: shape<RestPlaceState>({ ...placedFields, kind: isText, isUpgraded: isFlag }),
  wedge: shape<WedgeState>({ ...placedFields, kind: isText, owner: isText, isFlat: isFlag, raisingSeconds: isPositiveOrZero }),
  tiltStep: shape<TiltStepState>({ ...placedFields, kind: isText, side: oneOf(-1, 1), fields: oneOf(1, 2, 3), drop: isPositiveOrZero }),
  lureStone: shape<LureStoneState>({ ...placedFields, kind: isText, position: isPoint, velocity: isPoint }),
  memento: shape<MementoState>({ ...placedFields, kind: isText }),
  station: shape<StationState>({ ...placedFields, kind: isText, station: isText, level: isCount, width: orMissing(isCount) }),
});

const cells = listOf(shape(tilePos));
const isWater = shape<Water>({
  surfaceY: isNumber,
  lowering: orNull(
    shape<NonNullable<Water["lowering"]>>({
      sluice: isText,
      fromY: isNumber,
      toY: isNumber,
      elapsedSeconds: isPositiveOrZero,
      durationSeconds: isPositive,
    }),
  ),
  pools: listOf(shape<ElementOf<Water["pools"]>>({ surfaceY: isNumber, cells })),
  spills: orMissing(listOf(shape<Spill>({ cells, secondsLeft: isPositiveOrZero }))),
  drained: orMissing(listOf(shape<DrainedPool>({ surfaceY: isNumber, cells, day: isCount }))),
  basins: orMissing(listOf(shape<BasinState>({ wheel: isText, to: oneOf("full", "empty"), stands: orNull(oneOf("full", "empty")), surfaceY: isNumber }))),
  former: orMissing(listOf(shape<FormerLevel>({ surfaceY: isNumber, day: isCount }))),
});

const isProgress = shape<Progress>({
  repairedSluices: texts,
  knownSluices: orMissing(texts),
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
  memories: orMissing(
    listOf(shape<DecisionMemory>({ decision: isText, option: isText, day: isCount, surfaceY: isNumber, position: orNull(isPoint), players: texts })),
  ),
  stations: orMissing(texts),
  learned: orMissing(texts),
  encounters: orMissing(listOf(shape<EncounterState>({
        spawn: isText,
        outcome: oneOf("defeated", "rescued"),
        day: isCount,
        mark: orMissing(isText),
        gifts: orMissing(shape<NonNullable<EncounterState["gifts"]>>({ count: isCount, day: isCount })),
      }))),
  crafted: orMissing(listOf(shape<CraftedState>({ recipe: isText, players: texts }))),
  lessons: orMissing(listOf(shape<LearnedLesson>({ boss: isText, option: isText }))),
});

const isMapSign = shape<MapSign>({ ...tilePos, kind: oneOf(...MAP_SIGN_KINDS), text: (value) => typeof value === "string" && value.length <= MAX_MAP_SIGN_TEXT, by: isText });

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
  tileChanges: listOf(shape<ElementOf<GameState["tileChanges"]>>({ ...tilePos, tile: orNull(isText), day: orMissing(isCount), by: orMissing(isText) })),
  caveVersion: orMissing(isCount),
  chart: orMissing(
    shape<ChartState>({
      seen: (value) => isRecord(value) && Object.entries(value).every(([key, block]) => isBlock(key, block)),
      signs: (value) => listOf(isMapSign)(value) && (value as readonly unknown[]).length <= MAX_MAP_SIGNS,
    }),
  ),
  bundles: orMissing(
    listOf(
      shape<BundleState>({
        id: isText,
        owner: isText,
        position: isPoint,
        items: listOf(shape<ItemStack>(stackFields)),
      }),
    ),
  ),
  drops: orMissing(listOf(shape<DropState>({ id: isText, position: isPoint, stack: isSlotStack, leftBy: orMissing(isText) }))),
  actors: orMissing(listOf(isActor)),
  bosses: orMissing(listOf(isBoss)),
  projectiles: orMissing(listOf(isProjectile)),
  placed: orMissing(listOf(isPlaced)),
  kept: orMissing(shape<KeptItems>({ storages: texts, drops: texts, items: listOf(shape<ItemStack>(stackFields)) })),
  dialogs: listOf(
    shape<ElementOf<GameState["dialogs"]>>({ dialog: isText, node: isText, startedBy: isText, votes: recordOf(isText) }),
  ),
  progress: isProgress,
});
const isGameState = (value: unknown): value is GameState => checkState(value);

/** Lässt von jedem Wasser nur die Felder übrig, die passen. */
const fitCells = <T extends { readonly cells: readonly TilePos[] }>(waters: readonly T[], fits: (x: number, y: number) => boolean): T[] =>
  waters
    .map((water) => ({ ...water, cells: water.cells.filter(({ x, y }) => fits(x, y)) }))
    .filter((water) => water.cells.length > 0);
