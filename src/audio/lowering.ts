import type { RadioMessageId } from "../contracts";
import type { SoundName } from "./sounds";

/**
 * Die Partitur des Absenkens. Ein Schlag, dann fast nichts. Der Fels ächzt, das Tosen wächst, Blöcke setzen sich, das Wasser
 * zieht ab. Ganz zuletzt gurgelt es ein einziges Mal wie in einer Wanne, und dann ist es so still, dass die Stimme im Funk es sagt. Alles aus der Zeit der Simulation, nichts gemerkt.
 */

export interface LoweringTime {
  /** Anteil des Absenkens, 0 bis 1. `null`: Das Meer steht. */
  readonly share: number | null;
  /** Sekunden, seit es zur Ruhe gekommen ist. `Infinity`, wenn das nicht in diesem Spiel war. */
  readonly since: number;
}

/** Stärken von 0 bis 1. */
export interface LoweringMix {
  /** Ziehendes Wasser. */
  readonly flow: number;
  /** Grollen im Fels. Man spürt es mehr, als man es hört. */
  readonly rumble: number;
  /** Was von Wellen und Wind übrig bleibt. */
  readonly calm: number;
  /** Wie sehr es überall tropft. */
  readonly dripping: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** So lange ist es danach still. Der letzte Funkspruch kommt nach achteinhalb Sekunden, bis dahin gehört die Stille niemandem. */
const HUSH_SECONDS = 11.5;
const RETURN_SECONDS = 10;
/** So lange trocknet das Riff. */
const DRYING_SECONDS = 70;
/** So viel bleibt von Wellen, Wind und Druck auf den Ohren: fast 30 dB weniger. */
const QUIET = 0.035;

export function mixAt({ share, since }: LoweringTime): LoweringMix {
  if (share === null) {
    const back = smooth(HUSH_SECONDS, HUSH_SECONDS + RETURN_SECONDS, since);
    return { flow: 0, rumble: 0, calm: QUIET + (1 - QUIET) * back, dripping: smooth(HUSH_SECONDS, HUSH_SECONDS + RETURN_SECONDS, since) * (1 - smooth(HUSH_SECONDS, DRYING_SECONDS, since)) };
  }
  // Der Schlag geht gleich durch den Fels. Das Wasser braucht einen Moment und wird dann immer mehr.
  const pull = smooth(0.2, 0.68, share) * (1 - smooth(0.8, 0.95, share));
  return {
    flow: pull,
    rumble: Math.max(0.5 * (1 - smooth(0.01, 0.08, share)), pull ** 1.5),
    calm: 1 - (1 - QUIET) * smooth(0, 0.075, share),
    dripping: smooth(0.35, 0.75, share) * (1 - smooth(0.84, 0.92, share)),
  };
}

/** Ein einzelner Klang zu seiner Zeit. */
export interface Cue {
  /** Sekunden vor dem Ende sind negativ, ab dem Ende zählen sie vorwärts. `share` zählt während des Absenkens. */
  readonly at: { readonly share: number } | { readonly since: number };
  readonly sound: SoundName;
  /** -1 ist links, 1 ist rechts. */
  readonly side: number;
  readonly gain: number;
  readonly pitch: number;
  /** Möwen schlafen nachts. */
  readonly onlyByDay?: boolean;
}

export const CUES: readonly Cue[] = [
  { at: { share: 0.17 }, sound: "groan", side: -0.5, gain: 0.7, pitch: 1 },
  { at: { share: 0.33 }, sound: "groan", side: 0.6, gain: 0.9, pitch: 0.85 },
  { at: { share: 0.48 }, sound: "shift", side: -0.4, gain: 0.8, pitch: 1.05 },
  { at: { share: 0.6 }, sound: "groan", side: 0.2, gain: 1, pitch: 0.72 },
  { at: { share: 0.7 }, sound: "shift", side: 0.5, gain: 1, pitch: 0.88 },
  // Das Einzige, über das man lachen darf. Darum steht es allein: Das Meer ist ruhig, der Funk stumm, und dann kommt das noch.
  { at: { since: 1.6 }, sound: "gurgle", side: 0.1, gain: 1, pitch: 0.95 },
  // Erst, wenn der letzte Spruch gelesen ist.
  { at: { since: 29 }, sound: "gull", side: 0.7, gain: 0.35, pitch: 1.05, onlyByDay: true },
];

const isPassed = (cue: Cue, { share, since }: LoweringTime) =>
  "share" in cue.at ? share === null ? since < Infinity : share >= cue.at.share : share === null && since < Infinity && since >= cue.at.since;

/** Was seit dem letzten Mal fällig geworden ist. Wer mitten im Absenken lädt, bekommt das Versäumte nicht nachgereicht. */
export const cuesBetween = (before: LoweringTime | null, now: LoweringTime): readonly Cue[] =>
  before ? CUES.filter((cue) => isPassed(cue, now) && !isPassed(cue, before)) : [];

const [SUNRISE, SUNSET] = [5 * 60, 21 * 60];
export const isDay = (minuteOfDay: number) => minuteOfDay >= SUNRISE && minuteOfDay < SUNSET;

/** Was man hinter einer Stimme hört, solange sie spricht. */
export interface Background {
  readonly sound: SoundName;
  readonly everySeconds: number;
  readonly gain: number;
  readonly pitch: number;
}

/** Beim Taucher geht das Meer auch weg. Erst zieht es ihm um die Beine, dann tropft es nur noch. Und dann ist es still. */
const BACKGROUNDS: Readonly<Record<RadioMessageId, Background>> = {
  "veit-meer-sinkt": { sound: "slosh", everySeconds: 1.3, gain: 1, pitch: 1.1 },
  "veit-stiefel": { sound: "drip", everySeconds: 0.36, gain: 2.4, pitch: 0.75 },
};
export const backgroundOf = (message: RadioMessageId | undefined): Background | null => (message === undefined ? null : (BACKGROUNDS[message] ?? null));
