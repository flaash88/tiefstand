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
  /** Hält an, solange niemand am Spiel sitzt. Unabhängig von `setPaused`: Wer selbst pausiert hat, bleibt es nach der Rückkehr. */
  setSuspended(suspended: boolean): void;
}

interface SoloOptions {
  readonly seed: number;
  /** Geladener Stand. Er bringt seinen eigenen Startwert mit. */
  readonly saved?: GameState | undefined;
  /**
   * Sichert den Stand unmittelbar vor dem Öffnen einer Schleuse. Bis zur Antwort steht das Spiel, das sind wenige Bilder.
   * Misslingt es, bleibt die Schleuse zu. Fehlt es, öffnet sie ohne Sicherung.
   */
  readonly secure?: ((before: GameState) => Promise<boolean>) | undefined;
  /** Der Übungsraum stellt vor jedem Schritt um, was er braucht. Im echten Spiel fehlt es. */
  readonly before?: ((state: GameState) => GameState) | undefined;
}

/** Kennung des einzigen Spielers. Sie steht so auch in jedem Spielstand. */
export const SOLO_PLAYER = "solo";

/** Gelten auch in der Pause sofort. Sonst wären sie verloren, wenn man von dort aus geht, und auf der Karte sähe man sein Zeichen nicht. */
const WHILE_PAUSED: ReadonlySet<PlayerCommand["command"]["type"]> = new Set(["setDifficulty", "setMapSign", "removeMapSign"]);
const isSetting = ({ command }: PlayerCommand) => WHILE_PAUSED.has(command.type);
const opensSluice = ({ command }: PlayerCommand) => command.type === "setSluiceConsent" && command.consent;

/** Ein Spieler, alles im Browser, ohne Server. */
export function createSoloSession(content: GameContent, { seed, saved, secure, before }: SoloOptions): GameSession {
  const simulation = createSimulation(content);
  const events = createEventBus();
  let state = saved ?? simulation.start({ seed, players: [SOLO_PLAYER] });
  let paused = false;
  let suspended = false;
  let waiting: PlayerCommand[] = [];
  /** Sichert gerade jemand, oder ist die Antwort für den nächsten Schritt schon da? */
  let securing: "idle" | "running" | "secured" | "failed" = "idle";

  const isHalted = () => paused || suspended;
  const applySettings = () => {
    const settings = waiting.filter(isSetting);
    if (!isHalted() || settings.length === 0) return;
    waiting = waiting.filter((command) => !isSetting(command));
    const result = simulation.obey(state, settings);
    state = result.state;
    for (const event of result.events) events.emit(event);
  };
  const change = (apply: () => void) => {
    const wasHalted = isHalted();
    apply();
    if (isHalted() !== wasHalted) events.emit({ name: wasHalted ? "gameResumed" : "gamePaused", payload: {} });
    applySettings();
  };

  return {
    mode: "solo",
    localPlayer: SOLO_PLAYER,
    content,
    events,
    get state() {
      return state;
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
      applySettings();
    },
    setPaused(next) {
      change(() => (paused = next));
    },
    setSuspended(next) {
      change(() => (suspended = next));
    },
    step(input) {
      if (isHalted() || securing === "running") return;
      if (before) state = before(state);
      const refused = securing === "failed" ? waiting.filter(opensSluice) : [];
      const commands = waiting.filter((command) => !refused.includes(command));
      const result = simulation.step(state, { inputs: [{ player: SOLO_PLAYER, input }], commands });
      if (secure && securing !== "secured" && result.events.some(({ name }) => name === "sluiceOpened")) {
        // Dieser Schritt zählt nicht. Seine Befehle warten, bis der Stand davor gesichert ist.
        securing = "running";
        secure(state).then(
          (isSecured) => (securing = isSecured ? "secured" : "failed"),
          () => (securing = "failed"),
        );
        return;
      }
      securing = "idle";
      waiting = [];
      state = result.state;
      for (const event of result.events) events.emit(event);
      for (const { player, command } of refused) events.emit({ name: "commandRejected", payload: { player, command, reason: "notStored" } });
    },
  };
}
