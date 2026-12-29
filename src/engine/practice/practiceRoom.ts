import {
  STEP_SECONDS,
  type Difficulty,
  type GameContent,
  type GameState,
  type Hand,
  type ItemId,
  type MapFile,
  type PlayerId,
  type SpitState,
  type TuningFile,
  type Vec2,
  type ItemDef,
  type SpeciesDef,
} from "../../contracts";
import { joinSections } from "../../core/sections";
import { createSimulation } from "../../core/simulation";
import { SOLO_PLAYER, type GameSession } from "../../core/soloSession";
import { spitAt } from "../../core/spit";
import { SKY_ROWS } from "../content";
import type { PracticeActions } from "./practiceKeys";
import file from "./raum.json";

interface RoomFile {
  readonly map: MapFile;
  /** Loch in der Wand, aus dem es spuckt. */
  readonly spit: { readonly from: Vec2; readonly species: string; readonly everySeconds: number };
  readonly time: TuningFile["time"];
  readonly gear: Readonly<Record<ItemId, number>>;
  readonly equip: readonly ItemId[];
  /** Was die Tasten 1 bis 4 in die Hand nehmen. */
  readonly inHand: readonly { readonly hand: Hand; readonly item?: ItemId }[];
  readonly placeable: ItemId;
  readonly food: ItemId;
  readonly gadget: ItemId;
  readonly combat: NonNullable<TuningFile["combat"]>;
  readonly items: readonly ItemDef[];
  readonly species: readonly SpeciesDef[];
  readonly names: Readonly<Record<ItemId, string>>;
  readonly texts: {
    readonly wall: string;
    readonly health: string;
    readonly hand: string;
    readonly tool: string;
    readonly gadget: string;
    readonly food: string;
    readonly difficulty: string;
    readonly difficulties: Readonly<Record<Difficulty, string>>;
    readonly spitOn: string;
    readonly spitOff: string;
    readonly keys: readonly (readonly [string, string])[];
  };
}
export const ROOM = file as unknown as RoomFile;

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
  restart(): void;
  toggleSpit(): void;
  /** Nachts sieht man, ob Gefahr auch im Dunkeln leuchtet. */
  toggleNight(): void;
  readonly isSpitting: boolean;
}

/** Womit die Figur anfängt. */
const commandsOf = (player: PlayerId, difficulty: Difficulty) => [
  { player, command: { type: "setDifficulty", difficulty } as const },
  ...ROOM.equip.map((item) => ({ player, command: { type: "equip", item } as const })),
  // Etwas zum Bauen in der Hinterhand, dann bleibt die Oberfläche beim Rechtsklick still.
  { player, command: { type: "selectPlaceable", item: ROOM.placeable } as const },
  { player, command: { type: "takeInHand", hand: "melee" } as const },
];

export function createPractice(content: GameContent): Practice {
  const simulation = createSimulation(content);
  const { spit } = ROOM;
  let wantsRestart = false;
  let isSpitting = false;
  let isNight = false;
  let sinceSpit = 0;

  /** Neuer Anfang mit voller Tasche. Die Schwierigkeit bleibt, wie sie war. */
  const begin = ({ seed, players, tick }: Pick<GameState, "seed" | "players" | "tick">): GameState => {
    const ids = players.map(({ id }) => id);
    const start = simulation.start({ seed, players: ids });
    const state = { ...start, players: start.players.map((player) => ({ ...player, inventory: { counts: ROOM.gear } })) };
    const commands = players.flatMap(({ id, fighter }) => commandsOf(id, fighter?.difficulty ?? "normal"));
    return { ...simulation.step(state, { inputs: [], commands }).state, tick: tick + 1 };
  };

  const spitNow = (state: GameState): GameState => {
    const speed = content.species?.find(({ id }) => id === spit.species)?.attack.speed;
    const target = state.players.find(({ presence, blackout }) => presence === "here" && !blackout);
    if (!target || speed === undefined) return state;
    const chest = { x: target.position.x, y: target.position.y - content.tuning.player.height / 2 };
    const velocity = spitAt(spit.from, chest, speed);
    const drop: SpitState = { id: `wand-${state.tick}`, kind: "spit", actor: "wand", species: spit.species, position: spit.from, velocity, flown: 0 };
    return { ...state, projectiles: [...(state.projectiles ?? []), drop] };
  };

  return {
    start: (seed) => begin(simulation.start({ seed, players: [SOLO_PLAYER] })),
    before(state) {
      if (wantsRestart) {
        wantsRestart = false;
        sinceSpit = 0;
        return begin(state);
      }
      const now = { ...state, clock: { ...state.clock, minuteOfDay: isNight ? 0 : content.tuning.time.startMinuteOfDay } };
      if (!isSpitting) return now;
      sinceSpit += STEP_SECONDS;
      if (sinceSpit < spit.everySeconds) return now;
      sinceSpit = 0;
      return spitNow(now);
    },
    restart() {
      wantsRestart = true;
    },
    toggleSpit() {
      isSpitting = !isSpitting;
      // Die erste kommt bald, dann im Takt.
      sinceSpit = spit.everySeconds - 0.6;
    },
    toggleNight() {
      isNight = !isNight;
    },
    get isSpitting() {
      return isSpitting;
    },
  };
}

const DIFFICULTIES: readonly Difficulty[] = ["gentle", "normal", "harsh"];

/** Was die Tasten im Übungsraum tun. Alles geht als gewöhnlicher Befehl an die Spiellogik. */
export function practiceActions({ dispatch, state }: Pick<GameSession, "dispatch"> & { state(): GameState }, practice: Practice, own: PlayerId): PracticeActions {
  const fighter = () => state().players.find(({ id }) => id === own)?.fighter;
  const pick = (index: number) => {
    const choice = ROOM.inHand[index];
    if (!choice) return;
    if (choice.item) dispatch({ type: "equip", item: choice.item });
    dispatch({ type: "takeInHand", hand: choice.hand });
  };
  return {
    pick,
    turn(direction) {
      const now = fighter();
      const held = ROOM.inHand.findIndex(({ hand, item }) => hand === now?.hand && (hand === "tool" || item === now.equipment[hand]));
      pick((held + direction + ROOM.inHand.length) % ROOM.inHand.length);
    },
    keys: {
      KeyQ: () => dispatch({ type: "eat", item: ROOM.food }),
      KeyT: practice.toggleSpit,
      KeyN: practice.toggleNight,
      KeyR: practice.restart,
      KeyG() {
        const next = (DIFFICULTIES.indexOf(fighter()?.difficulty ?? "normal") + 1) % DIFFICULTIES.length;
        dispatch({ type: "setDifficulty", difficulty: DIFFICULTIES[next] ?? "normal" });
      },
    },
  };
}
