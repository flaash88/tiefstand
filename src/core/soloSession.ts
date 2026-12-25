import type { GameContent, GameHandle, GameState, InputFrame, PlayerCommand } from "../contracts";
import { createEventBus, type EventBus } from "./eventBus";
import { createSimulation } from "./simulation";
import type { World } from "./world";

/** Was die Engine antreibt. Im Koop (F5) steckt hinter derselben Form die Verbindung zum Server. */
export interface GameSession extends GameHandle {
  /** Rechnet einen Schritt von STEP_SECONDS mit der Eingabe des eigenen Spielers. */
  step(input: InputFrame): void;
  readonly world: World;
  readonly events: EventBus;
  /** Stand vor dem letzten Rechenschritt. Wer auf ein Ereignis hört, sieht hier, wie es davor war. */
  readonly previousState: GameState;
  /** Hält an, solange niemand am Spiel sitzt. Unabhängig von `setPaused`: Wer selbst pausiert hat, bleibt es nach der Rückkehr. */
  setSuspended(suspended: boolean): void;
}

interface SoloOptions {
  readonly seed: number;
  /** Geladener Stand. Er bringt seinen eigenen Startwert mit. */
  readonly saved?: GameState | undefined;
}

/** Kennung des einzigen Spielers. Sie steht so auch in jedem Spielstand. */
export const SOLO_PLAYER = "solo";

/** Ein Spieler, alles im Browser, ohne Server. */
export function createSoloSession(content: GameContent, { seed, saved }: SoloOptions): GameSession {
  const simulation = createSimulation(content);
  const events = createEventBus();
  let state = saved ?? simulation.start({ seed, players: [SOLO_PLAYER] });
  let previousState = state;
  let paused = false;
  let suspended = false;
  let waiting: PlayerCommand[] = [];

  const isHalted = () => paused || suspended;
  const change = (apply: () => void) => {
    const before = isHalted();
    apply();
    if (isHalted() !== before) events.emit({ name: before ? "gameResumed" : "gamePaused", payload: {} });
  };

  return {
    mode: "solo",
    localPlayer: SOLO_PLAYER,
    content,
    events,
    get state() {
      return state;
    },
    get previousState() {
      return previousState;
    },
    get world() {
      return simulation.worldOf(state);
    },
    get paused() {
      return isHalted();
    },
    focusOf: (player) => simulation.focusOf(state, player),
    dispatch(command) {
      waiting.push({ player: SOLO_PLAYER, command });
    },
    setPaused(next) {
      change(() => (paused = next));
    },
    setSuspended(next) {
      change(() => (suspended = next));
    },
    step(input) {
      if (isHalted()) return;
      const commands = waiting;
      waiting = [];
      const result = simulation.step(state, { inputs: [{ player: SOLO_PLAYER, input }], commands });
      previousState = state;
      state = result.state;
      for (const event of result.events) events.emit(event);
    },
  };
}
