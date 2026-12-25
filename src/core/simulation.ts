import {
  IDLE_INPUT,
  MAX_PLAYERS,
  STEP_SECONDS,
  type GameContent,
  type GameEvent,
  type GameState,
  type PlayerCommand,
  type PlayerFocus,
  type PlayerId,
  type PlayerInput,
  type PlayerState,
  type WorldView,
} from "../contracts";
import { applyCommand } from "./commands";
import { movePlayer } from "./movement";
import { createWorld } from "./world";

export interface StepRequest {
  /** Fehlt ein Spieler, gilt für ihn: nichts gedrückt. */
  readonly inputs: readonly PlayerInput[];
  /** Werden in dieser Reihenfolge ausgeführt, vor der Bewegung. */
  readonly commands: readonly PlayerCommand[];
}

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/**
 * Die Spielregeln. Merkt sich selbst nichts: Alles Veränderliche steht im `GameState`, der hinein- und hinausgereicht wird.
 * Derselbe Code läuft allein im Browser und im Koop auf dem Server.
 */
export interface Simulation {
  start(options: { readonly seed: number; readonly players: readonly PlayerId[] }): GameState;
  /** Rechnet genau STEP_SECONDS weiter und lässt den übergebenen Zustand unverändert. */
  step(state: GameState, request: StepRequest): StepResult;
  worldOf(state: GameState): WorldView;
  focusOf(state: GameState, player: PlayerId): PlayerFocus;
}

// Vorläufig: Zielfeld, Reichweite und Hafen kommen mit F2.
const NO_FOCUS: PlayerFocus = { targetTile: null, miningProgress: 0, nearbyObject: null, inHarbor: false };

export function createSimulation(content: GameContent): Simulation {
  const { map, tiles, tuning } = content;
  const spawns = map.objects.filter((object) => object.kind === "spawn");
  const [spawn] = spawns;
  if (spawn === undefined || spawns.length > 1) {
    throw new Error(`Karte ${map.id}: genau ein Objekt "spawn" nötig, gefunden: ${spawns.length}`);
  }
  const worldAt = createWorld(map, tiles);
  const worldOf = (state: GameState) => worldAt(state.water.surfaceY);

  const createPlayer = (id: PlayerId): PlayerState => ({
    id,
    presence: "here",
    position: { x: spawn.x + 0.5, y: spawn.y + 1 },
    velocity: { x: 0, y: 0 },
    facing: "right",
    pose: "idle",
    airSeconds: tuning.air.baseSeconds,
    maxAirSeconds: tuning.air.baseSeconds,
    inventory: { counts: {} },
    selectedPlaceable: null,
    control: { lastInput: IDLE_INPUT, airborneSeconds: 0, jumpBufferSeconds: 0, mining: null },
  });

  return {
    worldOf,
    focusOf: () => NO_FOCUS,

    start({ seed, players }) {
      if (players.length < 1 || players.length > MAX_PLAYERS || new Set(players).size !== players.length) {
        throw new Error(`1 bis ${MAX_PLAYERS} verschiedene Spieler nötig, bekommen: [${players.join(", ")}]`);
      }
      return {
        mapId: map.id,
        seed,
        tick: 0,
        clock: { day: 1, minuteOfDay: tuning.time.startMinuteOfDay },
        players: players.map(createPlayer),
        water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] },
        tileChanges: [],
        dialogs: [],
        progress: {
          repairedSluices: [],
          sluiceConsents: [],
          openedSluices: [],
          collectedPickups: [],
          foundVoices: [],
          receivedMessages: [],
          pendingMessages: [],
          quests: [],
          endedDialogs: [],
          decisions: {},
        },
      };
    },

    step(before, { inputs, commands }) {
      const events: GameEvent[] = [];
      let state = before;
      for (const command of commands) {
        const outcome = applyCommand(content, state, command);
        state = outcome.state;
        events.push(...outcome.events);
      }

      const world = worldOf(state);
      const inputOf = new Map(inputs.map(({ player, input }) => [player, input]));
      const players = state.players.map((player) => {
        if (player.presence === "gone") return player;
        const input = (player.presence === "here" && inputOf.get(player.id)) || IDLE_INPUT;
        const move = movePlayer(player, input, world, tuning.player, STEP_SECONDS);
        if (move.jumped) events.push({ name: "playerJumped", payload: { player: player.id } });
        if (move.landingSpeed !== null) {
          events.push({ name: "playerLanded", payload: { player: player.id, speed: move.landingSpeed } });
        }
        return move.player;
      });
      return { state: { ...state, tick: state.tick + 1, players }, events };
    },
  };
}
