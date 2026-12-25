import {
  IDLE_INPUT,
  type CommandResult,
  type GameCommand,
  type GameContent,
  type GameHandle,
  type GameState,
  type InputFrame,
  type PlayerFocus,
} from "../contracts";
import { createEventBus } from "./eventBus";
import { movePlayer } from "./movement";
import { createWorld } from "./world";

/** Die Logik rechnet immer in gleich langen Schritten, egal wie schnell der Bildschirm zeichnet. */
export const STEP_SECONDS = 1 / 60;

export interface Game extends GameHandle {
  /** Rechnet genau einen Schritt von STEP_SECONDS weiter. */
  step(input: InputFrame): void;
}

// Vorläufig: Zielfeld, Reichweite und Hafen kommen mit F2.
const NO_FOCUS: PlayerFocus = {
  targetTile: null,
  miningProgress: 0,
  nearbyObject: null,
  inHarbor: false,
  selectedPlaceable: null,
};

export function createGame(content: GameContent): Game {
  const events = createEventBus();
  let state = createInitialState(content);
  let paused = false;
  let previousInput: InputFrame = IDLE_INPUT;
  const world = createWorld(content.map, content.tiles, () => state.water.surfaceY);

  function dispatch(command: GameCommand): CommandResult {
    if (command.type !== "setPaused") return { ok: false, reason: "notImplemented" };
    if (command.paused !== paused) {
      paused = command.paused;
      events.emit(paused ? "gamePaused" : "gameResumed", {});
    }
    return { ok: true };
  }

  function step(input: InputFrame): void {
    if (paused) return;
    const jumpPressed = input.jump && !previousInput.jump;
    previousInput = input;
    const move = movePlayer(state.player, input, jumpPressed, world, content.tuning.player, STEP_SECONDS);
    state = { ...state, player: move.player, playSeconds: state.playSeconds + STEP_SECONDS };
    if (move.jumped) events.emit("playerJumped", {});
    if (move.landingSpeed !== null) events.emit("playerLanded", { speed: move.landingSpeed });
  }

  return {
    content,
    events,
    world,
    get state() {
      return state;
    },
    get focus() {
      return NO_FOCUS;
    },
    get paused() {
      return paused;
    },
    dispatch,
    step,
  };
}

function createInitialState({ map, tuning }: GameContent): GameState {
  const spawns = map.objects.filter((object) => object.kind === "spawn");
  const [spawn] = spawns;
  if (spawn === undefined || spawns.length > 1) {
    throw new Error(`Karte ${map.id}: genau ein Objekt "spawn" nötig, gefunden: ${spawns.length}`);
  }
  return {
    mapId: map.id,
    playSeconds: 0,
    player: {
      position: { x: spawn.x + 0.5, y: spawn.y + 1 },
      velocity: { x: 0, y: 0 },
      facing: "right",
      pose: "idle",
      airSeconds: tuning.air.baseSeconds,
      maxAirSeconds: tuning.air.baseSeconds,
    },
    inventory: { counts: {} },
    water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] },
    tileChanges: [],
    progress: { repairedSluices: [], openedSluices: [], collectedPickups: [], foundVoices: [], receivedMessages: [] },
  };
}
