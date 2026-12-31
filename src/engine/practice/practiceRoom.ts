import {
  type Difficulty,
  type EquipmentSlot,
  type GameContent,
  type GameState,
  type ItemDef,
  type ItemId,
  type MapFile,
  type PlayerId,
  type RemnantPool,
  type SpeciesDef,
  type SpeciesId,
  type StrandedState,
  type TuningFile,
  type Vec2,
} from "../../contracts";
import { joinSections } from "../../core/sections";
import { createSimulation } from "../../core/simulation";
import { SOLO_PLAYER } from "../../core/soloSession";
import { SKY_ROWS } from "../content";
import { arenaRoom, wantsArena } from "./arena";
import { basinRoom, wantsBasin } from "./basin";
import file from "./raum.json";

export interface Bout {
  readonly id: string;
  readonly name: string;
  /** Damit wird gekämpft, das Erste je Platz ist ausgerüstet. */
  readonly gear: readonly ItemId[];
  readonly actors: readonly (Vec2 & { readonly species: SpeciesId })[];
}

export interface RoomFile {
  readonly map: MapFile;
  readonly pool: RemnantPool;
  readonly bouts: readonly Bout[];
  readonly time: TuningFile["time"];
  /** Liegt in jeder Lage bereit. */
  readonly supplies: Readonly<Record<ItemId, number>>;
  readonly placeable: ItemId;
  readonly combat: NonNullable<TuningFile["combat"]>;
  readonly items: readonly ItemDef[];
  readonly species: readonly SpeciesDef[];
  readonly names: Readonly<Record<ItemId, string>>;
  readonly texts: {
    readonly title: string;
    readonly keys: readonly (readonly [string, string])[];
    readonly won: string;
    readonly lost: string;
    readonly rescued: string;
    readonly before: string;
    readonly seconds: string;
    readonly landed: string;
    readonly missed: string;
    readonly crustedDamage: string;
    readonly bareDamage: string;
    readonly hits: string;
    readonly used: string;
    readonly heavy: string;
    readonly nothing: string;
  };
}
const plainRoom = file as unknown as RoomFile;
const address = globalThis.location?.search ?? "";
/** Beide Proberäume gibt es nur beim Entwickeln. Die Abfrage steht hier, damit sie im veröffentlichten Spiel ganz wegfallen. */
const chooseRoom = () => (wantsArena(address) ? arenaRoom(plainRoom) : wantsBasin(address) ? basinRoom(plainRoom) : plainRoom);
export const ROOM = import.meta.env.DEV ? chooseRoom() : plainRoom;

/** Zeigt diese Adresse den Übungsraum? Er fängt bei jedem Öffnen neu an und berührt keinen Spielstand. */
export const isPracticeRoom = (search: string) => new URLSearchParams(search).has("kampf");

/** Was es in den echten Inhalten schon gibt, geht vor. */
const addMissing = <T extends { readonly id: string }>(own: readonly T[], extra: readonly T[]): readonly T[] => [
  ...own,
  ...extra.filter(({ id }) => !own.some((known) => known.id === id)),
];

/** `?kampf` in der Adresse: ein eigener Raum zum Üben, ohne Geschichte und ohne Aufgaben. Nacht ist nur auf Wunsch. */
export function withPracticeRoom(content: GameContent, search: string): GameContent {
  if (!isPracticeRoom(search)) return content;
  const names = Object.fromEntries(Object.entries(ROOM.names).map(([id, name]) => [id, { name, description: "" }]));
  return {
    ...content,
    map: joinSections([ROOM.map], SKY_ROWS),
    items: addMissing(content.items, ROOM.items),
    species: addMissing(content.species ?? [], ROOM.species),
    tuning: { ...content.tuning, combat: content.tuning.combat ?? ROOM.combat, time: ROOM.time },
    quests: [],
    decisions: [],
    texts: { ...content.texts, items: { ...names, ...content.texts.items }, quests: {}, voices: [], dialogs: [], messages: [] },
  };
}

export interface Practice {
  /** Womit es losgeht. Der erste Rechenschritt ist schon vorbei, darum kommt auch kein Vorspann. */
  start(seed: number): GameState;
  /** Greift vor jedem Rechenschritt ein, siehe `SoloOptions.before`. */
  readonly before: (state: GameState) => GameState;
  /** Wechselt zu dieser Lage, gezählt ab 0, und beginnt sie. */
  choose(index: number): void;
  restart(): void;
  /** Nachts sieht man, ob Gefahr auch im Dunkeln leuchtet. */
  toggleNight(): void;
  readonly bout: Bout;
  /** Steigt mit jedem neuen Anfang. */
  readonly round: number;
}

/** Womit die Figur anfängt. */
function commandsOf(content: GameContent, { gear }: Bout, player: PlayerId, difficulty: Difficulty) {
  const first = new Map<EquipmentSlot, ItemId>();
  for (const id of gear) {
    const item = content.items.find((candidate) => candidate.id === id);
    const slot = item?.kind === "weapon" ? item.slot : item?.kind === "gadget" ? "gadget" : null;
    if (slot && !first.has(slot)) first.set(slot, id);
  }
  const [hand = "melee"] = [...first.keys()].filter((slot) => slot !== "gadget");
  return [
    { player, command: { type: "setDifficulty", difficulty } as const },
    ...[...first.values()].map((item) => ({ player, command: { type: "equip", item } as const })),
    { player, command: { type: "selectPlaceable", item: ROOM.placeable } as const },
    { player, command: { type: "takeInHand", hand } as const },
  ];
}

export function createPractice(content: GameContent): Practice {
  const simulation = createSimulation(content);
  let index = 0;
  let round = 0;
  let wantsRestart = false;
  let isNight = false;
  const boutNow = () => {
    const bout = ROOM.bouts[index];
    if (!bout) throw new Error(`Lage ${index} fehlt in raum.json`);
    return bout;
  };

  const actorsOf = ({ actors }: Bout): StrandedState[] =>
    actors.flatMap(({ species, x, y }, i) => {
      const def = content.species?.find(({ id }) => id === species);
      if (!def) return [];
      return {
        id: `gegner-${round}-${i}`,
        kind: "stranded",
        species,
        position: { x, y },
        velocity: { x: 0, y: 0 },
        facing: "left",
        home: { x, y },
        health: def.health,
        wetSeconds: 0,
        crust: def.crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 },
        action: { phase: "idle", elapsedSeconds: 0, target: null },
      };
    });

  const withTime = (state: GameState): GameState => ({ ...state, clock: { ...state.clock, minuteOfDay: isNight ? 0 : content.tuning.time.startMinuteOfDay } });

  /** Neuer Anfang mit vollem Leben und voller Tasche. Die Schwierigkeit bleibt, wie sie war. */
  const begin = ({ seed, players, tick }: Pick<GameState, "seed" | "players" | "tick">): GameState => {
    const bout = boutNow();
    round++;
    const start = simulation.start({ seed, players: players.map(({ id }) => id) });
    const counts = { ...ROOM.supplies, ...Object.fromEntries(bout.gear.map((id) => [id, 1])) };
    const state = {
      ...start,
      tick,
      water: { ...start.water, pools: [...start.water.pools, ROOM.pool] },
      actors: actorsOf(bout),
      players: start.players.map((player) => ({ ...player, inventory: { counts } })),
    };
    const commands = players.flatMap(({ id, fighter }) => commandsOf(content, bout, id, fighter?.difficulty ?? "normal"));
    const { state: ready } = simulation.obey(state, commands);
    // Der Eimer ist schon voll, sonst beginnt jede Runde mit demselben Weg zum Wasser.
    const charges = Object.fromEntries(content.items.flatMap((item) => (item.kind === "gadget" && item.use.kind === "pour" ? [[item.id, item.use.charges]] : [])));
    return { ...ready, tick: tick + 1, players: ready.players.map((player) => ({ ...player, ...(player.fighter && { fighter: { ...player.fighter, charges } }) })) };
  };

  return {
    start: (seed) => begin(simulation.start({ seed, players: [SOLO_PLAYER] })),
    before(state) {
      if (wantsRestart) {
        wantsRestart = false;
        return withTime(begin(state));
      }
      return withTime(state);
    },
    choose(next) {
      if (!ROOM.bouts[next]) return;
      index = next;
      wantsRestart = true;
    },
    restart() {
      wantsRestart = true;
    },
    toggleNight() {
      isNight = !isNight;
    },
    get bout() {
      return boutNow();
    },
    get round() {
      return round;
    },
  };
}
