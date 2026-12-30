import type { Playing, Stage } from "../stage";
import { createRandom, type Samples } from "../synth";
import { BAR_SECONDS, MUSIC_RATE } from "./fragments";
import { barrel, wood, type Instrument, type Tone } from "./instruments";
import { mixDown, type Part } from "./mix";
import { hertzOf } from "./score";

/**
 * Bei kleinen Gegnern kommt nur ein Rhythmus dazu, keine Melodie: ein Fass und zwei Stücke Holz, im selben Dreier und im
 * selben Tempo wie die Titelmelodie an Land. Das Fass ist da, sobald einen jemand bemerkt hat. Das Holz kommt erst dazu,
 * wenn es ernst wird.
 */

export const LAYERS = ["barrel", "wood"] as const;
export type Layer = (typeof LAYERS)[number];
/** Zwei Sätze zu je vier Takten wechseln sich ab, sonst zählt man mit. */
export const PHRASES = [0, 1] as const;
const BARS = 4;
export const PHRASE_SECONDS = BARS * BAR_SECONDS;
/** Damit der letzte Schlag ausklingt, während der nächste Satz schon läuft. */
const TAIL = 1;

export interface RenderedRhythm {
  readonly layer: Layer;
  readonly phrase: number;
  readonly channels: readonly Samples[];
}

/** Je Takt sechs Achtel: `X` betont, `x` leise, `.` nichts. */
const PATTERNS: Readonly<Record<Layer, readonly (readonly string[])[]>> = {
  barrel: [
    ["X.....", "X...x.", "X.....", "X..x.x"],
    ["X.....", "X.x...", "X....x", "X...x."],
  ],
  wood: [
    ["..x.X.", "..x.x.", "..x.X.", "..xxX."],
    ["..x.X.", ".xx.x.", "..x.X.", "..x.xx"],
  ],
};
const EIGHTH = BAR_SECONDS / 6;
/** G, auf dem jedes Bruchstück steht. */
const LOW = 43;
/** Holz hat keine Melodie, nur ein helles und ein dunkles Stück. */
const BRIGHT = 79;
const DARK = 74;

function strokesOf(layer: Layer, phrase: number, random: () => number): readonly Tone[] {
  return (PATTERNS[layer][phrase] ?? []).flatMap((bar, index) =>
    [...bar].flatMap((sign, eighth): Tone[] => {
      if (sign === ".") return [];
      const isStrong = sign === "X";
      const pitch = layer === "barrel" ? LOW : isStrong ? BRIGHT : DARK;
      // Eine Hand trifft nie auf die Millisekunde. Der erste Schlag sitzt, sonst holpert der Übergang.
      const early = index === 0 && eighth === 0 ? 0 : (random() - 0.5) * 0.012;
      return [{ at: Math.max(0, index * BAR_SECONDS + eighth * EIGHTH + early), seconds: EIGHTH, hertz: hertzOf(pitch), gain: (isStrong ? 0.9 : 0.5) * (0.93 + 0.14 * random()) }];
    }),
  );
}

export function renderRhythm(layer: Layer, phrase: number): RenderedRhythm {
  const random = createRandom(LAYERS.indexOf(layer) * 10 + phrase + 41);
  const samples: Samples = new Float32Array(Math.ceil((PHRASE_SECONDS + TAIL) * MUSIC_RATE));
  const instrument: Instrument = layer === "barrel" ? barrel : wood;
  instrument({ samples, rate: MUSIC_RATE, random }, strokesOf(layer, phrase, random));
  const part: Part = { samples, gain: 1, pan: layer === "barrel" ? -0.08 : 0.3, room: layer === "barrel" ? 0.12 : 0.2 };
  return { layer, phrase, channels: mixDown([part], MUSIC_RATE, 0.5) };
}

export function* renderRhythms(): Generator<RenderedRhythm> {
  for (const phrase of PHRASES) for (const layer of LAYERS) yield renderRhythm(layer, phrase);
}

/** Leiser als jede Warnung und jeder Treffer. */
export const RHYTHM_LEVELS: Readonly<Record<Layer, number>> = { barrel: 0.62, wood: 0.27 };
/** So viele Sekunden muss einen jemand im Auge haben, bevor es losgeht. Wer nur vorbeigeht, bekommt keine Musik. */
const NOTICE = 0.4;
/** So lange hält der Rhythmus noch durch, wenn niemand mehr da ist. Sonst reißt er bei jeder Deckung ab. */
const LINGER = 3.5;
const FADE = 1.8;
/** So lange bleibt das Holz nach dem letzten Angriff. */
const TENSE = 5;
/** So viel früher ist der nächste Satz schon bestellt. */
const AHEAD = 0.4;
/** Ein neuer Einsatz braucht so viel Vorlauf. */
const LEAD = 0.05;

export interface Threat {
  /** Jemand hat es auf die eigene Figur abgesehen. */
  readonly isThreatened: boolean;
  /** Ein Angriff läuft oder kündigt sich an, oder das Leben ist knapp. */
  readonly isUrgent: boolean;
}

export interface Rhythm {
  add(rhythm: RenderedRhythm): void;
  /** `mayPlay`: Gerade gehört die Stille niemand anderem. `beat`: eine Taktgrenze der Musik, die schon läuft, nach der Uhr der Bühne. */
  update(seconds: number, threat: Threat, mayPlay: boolean, beat: number | null): void;
  readonly isPlaying: boolean;
  /** Verklingt in so vielen Sekunden. */
  stop(seconds: number): void;
}

export function createRhythm(stage: Pick<Stage, "music" | "now">): Rhythm {
  const pieces: RenderedRhythm[] = [];
  let running: { readonly layer: Layer; readonly playing: Playing; readonly until: number }[] = [];
  /** Wann der nächste Satz beginnt, nach der Uhr der Bühne. `null`: Es läuft nichts. */
  let nextAt: number | null = null;
  let phrase = 0;
  let noticed = 0;
  let calm = Infinity;
  let relaxed = Infinity;

  const levelOf = (layer: Layer) => (layer === "wood" && relaxed >= TENSE ? 0 : RHYTHM_LEVELS[layer]);
  const stop = (seconds: number) => {
    for (const { playing } of running) playing.stop(seconds);
    running = [];
    nextAt = null;
    noticed = 0;
  };

  return {
    add: (rhythm) => void pieces.push(rhythm),
    get isPlaying() {
      return nextAt !== null;
    },
    update(seconds, { isThreatened, isUrgent }, mayPlay, beat) {
      noticed = isThreatened ? noticed + seconds : 0;
      calm = isThreatened ? 0 : calm + seconds;
      relaxed = isUrgent ? 0 : relaxed + seconds;
      if (nextAt !== null && (!mayPlay || calm >= LINGER)) stop(mayPlay ? FADE : FADE / 2);
      if (!mayPlay || pieces.length < LAYERS.length * PHRASES.length) return;
      const now = stage.now();
      if (nextAt === null) {
        if (noticed < NOTICE) return;
        const earliest = now + LEAD;
        // Läuft schon Musik, setzt er auf ihrer nächsten Eins ein.
        nextAt = beat === null ? earliest : beat + Math.max(0, Math.ceil((earliest - beat) / BAR_SECONDS)) * BAR_SECONDS;
        phrase = 0;
      } else if (nextAt < now) nextAt = now + LEAD;

      running = running.filter(({ until }) => until > now);
      for (const { layer, playing } of running) playing.move(levelOf(layer), 0);
      if (nextAt - now > AHEAD + (running.length === 0 ? BAR_SECONDS : 0)) return;
      for (const { layer, channels } of pieces.filter((piece) => piece.phrase === phrase)) {
        running.push({ layer, playing: stage.music({ channels }, { gain: levelOf(layer), at: nextAt, muffled: true }), until: nextAt + PHRASE_SECONDS + TAIL });
      }
      nextAt += PHRASE_SECONDS;
      phrase = (phrase + 1) % PHRASES.length;
    },
    stop,
  };
}
