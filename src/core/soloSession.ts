import type { GameContent, GameHandle, InputFrame, PlayerCommand } from "../contracts";
import { createEventBus } from "./eventBus";
import { createSimulation } from "./simulation";
import type { World } from "./world";

/** Was die Engine antreibt. Im Koop (F5) steckt hinter derselben Form die Verbindung zum Server. */
export interface GameSession extends GameHandle {
  /** Rechnet einen Schritt von STEP_SECONDS mit der Eingabe des eigenen Spielers. */
  step(input: InputFrame): void;
  readonly world: World;
}

const LOCAL_PLAYER = "solo";

/** Ein Spieler, alles im Browser, ohne Server. */
export function createSoloSession(content: GameContent, { seed }: { readonly seed: number }): GameSession {
  const simulation = createSimulation(content);
  const events = createEventBus();
  let state = simulation.start({ seed, players: [LOCAL_PLAYER] });
  let paused = false;
  let waiting: PlayerCommand[] = [];

  return {
    mode: "solo",
    localPlayer: LOCAL_PLAYER,
    content,
    events,
    get state() {
      return state;
    },
    get world() {
      return simulation.worldOf(state);
    },
    get paused() {
      return paused;
    },
    focusOf: (player) => simulation.focusOf(state, player),
    dispatch(command) {
      waiting.push({ player: LOCAL_PLAYER, command });
    },
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      events.emit({ name: paused ? "gamePaused" : "gameResumed", payload: {} });
    },
    step(input) {
      if (paused) return;
      const commands = waiting;
      waiting = [];
      const result = simulation.step(state, { inputs: [{ player: LOCAL_PLAYER, input }], commands });
      state = result.state;
      for (const event of result.events) events.emit(event);
    },
  };
}
