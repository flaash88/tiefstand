import type {
  GameContent,
  GameEvent,
  GameEventMap,
  GameEventName,
  GameState,
  PlayerId,
  PlayerState,
  ProgressState,
} from "../contracts";
import type { World } from "./world";

/**
 * Arbeitsstand eines einzelnen Rechenschritts. `state` wird dabei immer durch einen neuen Wert ersetzt, nie verändert.
 * Lebt nur innerhalb von `Simulation.step`.
 */
export interface Step {
  readonly content: GameContent;
  readonly worldOf: (state: GameState) => World;
  readonly events: GameEvent[];
  state: GameState;
}

export function emit<K extends GameEventName>(step: Step, name: K, payload: Readonly<GameEventMap[K]>): void {
  // Name und Inhalt passen durch die Signatur zusammen, nur der Verbund-Typ sieht das nicht.
  step.events.push({ name, payload } as GameEvent);
}

export const findPlayer = (state: GameState, id: PlayerId): PlayerState | undefined =>
  state.players.find((player) => player.id === id);

export function updatePlayer(step: Step, id: PlayerId, change: Partial<PlayerState>): void {
  const players = step.state.players.map((player) => (player.id === id ? { ...player, ...change } : player));
  step.state = { ...step.state, players };
}

export function updateProgress(step: Step, change: Partial<ProgressState>): void {
  step.state = { ...step.state, progress: { ...step.state.progress, ...change } };
}
