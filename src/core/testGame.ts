import {
  IDLE_INPUT,
  STEP_SECONDS,
  type GameCommand,
  type GameContent,
  type GameEvent,
  type GameEventMap,
  type GameEventName,
  type GameState,
  type InputFrame,
  type ItemId,
  type PlayerCommand,
  type PlayerInput,
  type PlayerState,
} from "../contracts";
import { slotOf } from "./clothes";
import { createSimulation } from "./simulation";

type Inputs = Readonly<Record<string, Partial<InputFrame>>>;

/** Hält Zustand und Ereignisse fest, damit Tests in Sekunden und Eingaben je Spieler denken können. Spieler heißen "a", "b", … */
export function testGame(content: GameContent, ids: readonly string[] = ["a"]) {
  const simulation = createSimulation(content);
  let state = simulation.start({ seed: 1, players: ids });
  const events: GameEvent[] = [];

  const step = (inputs: Inputs = {}, commands: readonly PlayerCommand[] = []) => {
    const list = Object.entries(inputs).map(([player, input]): PlayerInput => ({ player, input: { ...IDLE_INPUT, ...input } }));
    const result = simulation.step(state, { inputs: list, commands });
    state = result.state;
    events.push(...result.events);
  };
  const run = (seconds: number, inputs: Inputs = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) step(inputs);
  };
  /** Rechnet, bis die Bedingung gilt, und liefert die Zahl der Schritte. */
  const runUntil = (done: () => boolean, inputs: Inputs = {}) => {
    for (let steps = 0; steps < 600; steps++) {
      if (done()) return steps;
      step(inputs);
    }
    throw new Error("Nach 10 Sekunden Spielzeit noch nicht eingetreten");
  };
  const player = (id = "a") => {
    const found = state.players.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Spieler ${id} fehlt`);
    return found;
  };
  const heard = <K extends GameEventName>(name: K) =>
    events.filter((event) => event.name === name).map((event) => event.payload as GameEventMap[K]);

  return {
    simulation,
    step,
    run,
    runUntil,
    player,
    heard,
    /** Ein Druck auf eine Taste: einen Schritt gedrückt, einen losgelassen. */
    press(id: string, input: Partial<InputFrame>) {
      step({ [id]: input });
      step();
    },
    command: (id: string, command: GameCommand) => step({}, [{ player: id, command }]),
    state: () => state,
    world: () => simulation.worldOf(state),
    focus: (id = "a") => simulation.focusOf(state, id),
    patch(change: Partial<GameState>) {
      state = { ...state, ...change };
    },
    patchPlayer(id: string, change: Partial<PlayerState>) {
      state = { ...state, players: state.players.map((other) => (other.id === id ? { ...other, ...change } : other)) };
    },
    give(id: string, counts: Readonly<Record<ItemId, number>>) {
      state = {
        ...state,
        players: state.players.map((other) => (other.id === id ? { ...other, inventory: { counts } } : other)),
      };
    },
    /** Wie `give`, und was sich tragen lässt, hat sie gleich an. Bei zwei Teilen für einen Platz ist es das letzte. */
    dress(id: string, counts: Readonly<Record<ItemId, number>>) {
      const worn = Object.fromEntries(Object.keys(counts).flatMap((item) => [slotOf(content.items.find((known) => known.id === item))].flatMap((slot) => (slot ? [[slot, item]] : []))));
      state = { ...state, players: state.players.map((other) => (other.id === id ? { ...other, inventory: { counts }, worn } : other)) };
    },
    events: (): readonly GameEvent[] => events,
    counts: (id = "a") => player(id).inventory.counts,
    rejections: () => heard("commandRejected").map(({ reason }) => reason),
  };
}
