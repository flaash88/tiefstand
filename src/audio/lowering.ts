import type { RadioMessageId } from "../contracts";
import type { SoundName } from "./sounds";

/**
 * Die Partitur des Absenkens. Erst ein Schlag, dann hält das Meer den Atem an, dann geht es. Am Ende gurgelt es wie in
 * einer Wanne, und danach ist es so still, dass die Stimme im Funk es sagt. Alles aus der Zeit der Simulation, nichts gemerkt.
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

/** So lange ist es danach still. Der letzte Funkspruch kommt nach sechs Sekunden, mitten hinein. */
const HUSH_SECONDS = 9;
const RETURN_SECONDS = 10;
/** So lange trocknet das Riff. */
const DRYING_SECONDS = 70;
const QUIET = 0.22;

export function mixAt({ share, since }: LoweringTime): LoweringMix {
  if (share === null) {
    const back = smooth(HUSH_SECONDS, HUSH_SECONDS + RETURN_SECONDS, since);
    return { flow: 0, rumble: 0, calm: QUIET + (1 - QUIET) * back, dripping: 1 - smooth(0, DRYING_SECONDS, since) };
  }
  // Der Schlag geht gleich durch den Fels, das Wasser braucht einen Moment.
  const pull = smooth(0.1, 0.36, share) * (1 - smooth(0.78, 1, share));
  return {
    flow: pull,
    rumble: Math.max(0.55 * (1 - smooth(0.02, 0.12, share)), pull ** 1.5),
    calm: 1 - (1 - QUIET) * smooth(0, 0.09, share),
    dripping: smooth(0.3, 0.8, share),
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
  { at: { share: 0.15 }, sound: "groan", side: -0.5, gain: 0.7, pitch: 1.1 },
  { at: { share: 0.33 }, sound: "groan", side: 0.6, gain: 0.9, pitch: 0.9 },
  { at: { share: 0.52 }, sound: "groan", side: -0.2, gain: 1, pitch: 0.75 },
  { at: { share: 0.7 }, sound: "groan", side: 0.4, gain: 0.7, pitch: 1.2 },
  { at: { share: 0.84 }, sound: "gurgle", side: -0.6, gain: 0.7, pitch: 1.1 },
  { at: { share: 0.92 }, sound: "gurgle", side: 0.1, gain: 1, pitch: 0.8 },
  { at: { since: 0 }, sound: "boom", side: 0, gain: 0.5, pitch: 0.8 },
  { at: { since: 3.1 }, sound: "gull", side: -0.8, gain: 0.55, pitch: 1, onlyByDay: true },
  // Erst, wenn der letzte Spruch gelesen ist.
  { at: { since: 25 }, sound: "gull", side: 0.7, gain: 0.35, pitch: 1.12, onlyByDay: true },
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

/** Beim Taucher geht das Meer auch weg. Erst gluckst es davon, dann tropft es nur noch. Und dann ist es still. */
const BACKGROUNDS: Readonly<Record<RadioMessageId, Background>> = {
  "veit-meer-sinkt": { sound: "gurgle", everySeconds: 1.5, gain: 0.75, pitch: 1.25 },
  "veit-stiefel": { sound: "drip", everySeconds: 0.36, gain: 2.4, pitch: 0.75 },
};
export const backgroundOf = (message: RadioMessageId | undefined): Background | null => (message === undefined ? null : (BACKGROUNDS[message] ?? null));
