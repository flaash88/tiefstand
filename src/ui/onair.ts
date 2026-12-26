import type { RadioMessage, RadioMessageId } from "../contracts";
import { typingMs } from "./noise";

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
  let from = 0;
  const lines = message.lines.map((text) => {
    const line = { text, from };
    from += typingMs(text, message.noise) + LINE_GAP_MS;
    return line;
  });
  const signs = message.lines.reduce((sum, { length }) => sum + length, 0);
  return { lines, typedAt: from, endsAt: from + HOLD_MS + signs * READ_MS_PER_SIGN };
}

/** Wenn das Meer geht, ist alles andere unwichtig. Käme der Spruch später, redete die Stimme am Geschehen vorbei. */
const cutsIn = ({ start }: RadioMessage) => start?.on?.on === "waterLoweringStarted";

export interface Queue {
  receive(message: RadioMessage): void;
  /** Wirft weg, was noch wartet und nicht `keep` entspricht. */
  keepOnly(keep: (message: RadioMessage) => boolean): void;
  /** Erst steht der Spruch ganz da, beim zweiten Mal ist er vorbei. */
  hurry(): void;
  /** Lässt Zeit vergehen und sagt, was gerade zu hören ist. */
  advance(deltaMs: number): OnAir | null;
  /** Beendet den laufenden Spruch, wenn seine Zeit um ist. */
  finish(): boolean;
  current(): OnAir | null;
  /** Was noch läuft oder wartet. */
  unheard(): readonly RadioMessageId[];
}

/** Die Sprüche nacheinander. Was dabei ausfällt, lässt sich am Funkgerät nachlesen. */
export function createQueue(): Queue {
  let waiting: readonly RadioMessage[] = [];
  let playing: OnAir | null = null;
  let silentFor = SILENCE_MS;
  return {
    receive(message) {
      if (cutsIn(message)) {
        waiting = [];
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
    advance(deltaMs) {
      if (!playing) {
        silentFor += deltaMs;
        const [next, ...others] = waiting;
        if (silentFor < SILENCE_MS || !next) return null;
        waiting = others;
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
