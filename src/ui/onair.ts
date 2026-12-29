import type { GameState, RadioMessage, RadioMessageId } from "../contracts";
import { allHold } from "../core/conditions";
import { typingMs } from "./noise";

/** Erst der Schalter und der kleine Ton des Funks, siehe `radio-on` in src/audio/sounds.ts, dann die Stimme. */
const LEAD_MS = 550;
/** Pause zwischen zwei Zeilen und Zeit zum Fertiglesen am Schluss. */
export const LINE_GAP_MS = 550;
const HOLD_MS = 2200;
const READ_MS_PER_SIGN = 32;
/** Kurze Stille, bevor der nächste Spruch kommt. */
const SILENCE_MS = 700;

export interface OnAir {
  readonly message: RadioMessage;
  readonly lines: readonly { readonly text: string; readonly from: number }[];
  /** Ab hier steht alles da. */
  readonly typedAt: number;
  readonly endsAt: number;
  readonly elapsed: number;
}

/** Zeitplan eines Spruchs in Millisekunden ab seinem Anfang. */
export function planOf(message: RadioMessage): Pick<OnAir, "lines" | "typedAt" | "endsAt"> {
  let from = LEAD_MS;
  const lines = message.lines.map((text) => {
    const line = { text, from };
    from += typingMs(text, message.noise) + LINE_GAP_MS;
    return line;
  });
  const signs = message.lines.reduce((sum, { length }) => sum + length, 0);
  return { lines, typedAt: from, endsAt: from + HOLD_MS + signs * READ_MS_PER_SIGN };
}

/** Der erste Spruch zum sinkenden Meer fällt jedem ins Wort. Käme er später, redete die Stimme am Geschehen vorbei. */
const cutsIn = ({ start }: RadioMessage) => start?.on?.on === "waterLoweringStarted";

/** Alle Sprüche, die zum Absenken gehören: was an Anfang oder Ende hängt, und was darauf folgt. */
export function seaMessagesOf(messages: readonly RadioMessage[]): ReadonlySet<RadioMessageId> {
  const found = new Set<RadioMessageId>();
  for (let before = -1; before < found.size; ) {
    before = found.size;
    for (const { id, start } of messages) {
      const on = start?.on;
      if (on?.on === "waterLoweringStarted" || on?.on === "waterLoweringFinished" || (on?.on === "messageReceived" && found.has(on.message))) found.add(id);
    }
  }
  return found;
}

/** Sinkt das Meer noch, oder kommt gleich noch ein Spruch dazu? Solange gehört der Funk ihm. */
export const isSeaOnAir = ({ water, progress }: Pick<GameState, "water" | "progress">, sea: ReadonlySet<RadioMessageId>) =>
  water.lowering !== null || progress.pendingMessages.some(({ message }) => sea.has(message));

/** Was noch wartet, wenn das Meer zu sinken beginnt, kann überholt sein: Den alten Pegel sagt dann niemand mehr durch. */
export const isStillTrue = (state: GameState, { start }: RadioMessage) => allHold(state, start?.when, null);

export interface Queue {
  receive(message: RadioMessage): void;
  /** Wirft weg, was noch wartet und nicht `keep` entspricht. */
  keepOnly(keep: (message: RadioMessage) => boolean): void;
  /** Erst steht der Spruch ganz da, beim zweiten Mal ist er vorbei. */
  hurry(): void;
  /** Lässt Zeit vergehen und sagt, was gerade zu hören ist. `isReserved`: Alles, was nicht zum Meer gehört, wartet. */
  advance(deltaMs: number, isReserved: boolean): OnAir | null;
  /** Beendet den laufenden Spruch, wenn seine Zeit um ist. */
  finish(): boolean;
  current(): OnAir | null;
  /** Was noch läuft oder wartet. */
  unheard(): readonly RadioMessageId[];
}

/** Die Sprüche nacheinander, `sea` zuerst. Was dabei ausfällt, lässt sich am Funkgerät nachlesen. */
export function createQueue(sea: ReadonlySet<RadioMessageId>): Queue {
  let waiting: readonly RadioMessage[] = [];
  let playing: OnAir | null = null;
  let silentFor = SILENCE_MS;
  return {
    receive(message) {
      // Wer aus Ungeduld dreimal funkt, bekommt denselben Satz nicht dreimal.
      if (playing?.message === message || waiting.includes(message)) return;
      if (cutsIn(message)) {
        // Was dieselbe Stimme vorher sagen wollte, ist überholt. Alle anderen kommen danach dran.
        waiting = waiting.filter(({ voice }) => voice !== message.voice);
        if (playing) playing = { ...playing, elapsed: playing.endsAt };
      }
      waiting = [...waiting, message];
    },
    keepOnly(keep) {
      waiting = waiting.filter(keep);
    },
    hurry() {
      if (playing) playing = { ...playing, elapsed: playing.elapsed < playing.typedAt ? playing.typedAt : playing.endsAt };
    },
    advance(deltaMs, isReserved) {
      if (!playing) {
        silentFor += deltaMs;
        const next = waiting.find(({ id }) => sea.has(id)) ?? (isReserved ? undefined : waiting[0]);
        if (silentFor < SILENCE_MS || !next) return null;
        waiting = waiting.filter((message) => message !== next);
        playing = { message: next, ...planOf(next), elapsed: 0 };
      }
      playing = { ...playing, elapsed: playing.elapsed + deltaMs };
      return playing;
    },
    finish() {
      if (!playing || playing.elapsed < playing.endsAt) return false;
      playing = null;
      silentFor = 0;
      return true;
    },
    current: () => playing,
    unheard: () => [...(playing ? [playing.message.id] : []), ...waiting.map(({ id }) => id)],
  };
}
