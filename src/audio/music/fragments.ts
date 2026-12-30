import { createBand, createRandom, type Samples } from "../synth";
import { DRAFTS, melodyOf } from "./drafts";
import { glass, harmonium, piano, strings, whistle, wood, type Instrument, type Tone } from "./instruments";
import { mixDown, type Part } from "./mix";
import { hertzOf, type Step } from "./score";

/**
 * Bruchstücke der Titelmelodie, wie man sie im Riff hört. Aus der ersten Hälfte, nie mehr: Der Höhepunkt und
 * der fremde Ton danach bleiben für später. Jede Stelle spielt dieselben Noten anders.
 */
export const PLACES = ["radio", "wind", "veit", "land", "water"] as const;
export type MusicPlace = (typeof PLACES)[number];

/** Erster Takt und Anzahl der Takte, gezählt ab 0. */
export const PIECES = { call: [0, 2], answer: [2, 2], home: [6, 2] } as const satisfies Readonly<Record<string, readonly [number, number]>>;
export type MusicPiece = keyof typeof PIECES;
export const PIECE_NAMES = Object.keys(PIECES) as readonly MusicPiece[];
/** Am Startbildschirm darf es etwas mehr sein. */
export const TITLE_BARS = [0, 8] as const;

/** Musik braucht hier keine feinen Höhen. Mit halber Rate ist sie halb so groß und halb so schnell gerechnet. */
export const MUSIC_RATE = 24_000;

/** Ein fertiges Stück, links und rechts oder nur eine Spur. */
export interface RenderedMusic {
  readonly place: MusicPlace | "title";
  readonly piece: MusicPiece | "title";
  readonly channels: readonly Samples[];
}

const [TITLE] = DRAFTS;
if (!TITLE) throw new Error("Die Titelmelodie fehlt");
const { beatsPerBar } = TITLE;

export function stepsOf([first, count]: readonly [number, number]): readonly Step[] {
  const [from, to] = [first * beatsPerBar, (first + count) * beatsPerBar];
  return melodyOf(TITLE as (typeof DRAFTS)[number])
    .filter(({ at }) => at >= from && at < to)
    .map((step) => ({ ...step, at: step.at - from }));
}

interface Manner {
  /** Viertel pro Minute. */
  readonly tempo: number;
  /** Wie viel vom Notenwert klingt. */
  readonly hold: number;
  readonly octave?: number;
  readonly gain?: number;
  /** Sekunden vor dem ersten Ton. */
  readonly lead?: number;
}

/** Noten werden Töne. Kein Mensch und kein Wind spielt auf die Millisekunde. */
function tonesOf(steps: readonly Step[], { tempo, hold, octave = 0, gain = 0.7, lead = 0.1 }: Manner, random: () => number): readonly Tone[] {
  const second = 60 / tempo;
  return steps.map(({ at, beats, pitch }) => {
    // Bindet der Atem die Töne, muss der eine enden, wo der nächste beginnt.
    const start = lead + at * second + (hold === 1 ? 0 : (random() - 0.5) * 0.02);
    return { at: start, seconds: beats * hold * second, hertz: hertzOf(pitch + 12 * octave), gain: gain * (0.92 + 0.16 * random()) };
  });
}

/** Der Wind findet eine Öffnung und trifft darin fast die Töne. Er rutscht von einem zum anderen und schwillt dabei an und ab. */
const breeze: Instrument = ({ samples, rate, random }, tones) => {
  const [first] = tones;
  const last = tones.at(-1);
  if (!first || !last) return;
  const narrow = createBand(rate, 55);
  const second = createBand(rate, 40);
  const broad = createBand(rate, 1.4);
  const [from, to] = [Math.max(0, first.at - 1), last.at + last.seconds + 1.6];
  let [hertz, level, index] = [first.hertz * 0.94, 0, 0];
  for (let place = Math.round(from * rate); place < Math.min(samples.length, to * rate); place++) {
    const time = place / rate;
    while ((tones[index + 1]?.at ?? Infinity) <= time) index++;
    const tone = tones[index] ?? first;
    hertz += (tone.hertz - hertz) * (1 - Math.exp(-1 / (0.07 * rate)));
    const isBlowing = time >= first.at - 0.35 && time < tone.at + tone.seconds;
    level += ((isBlowing ? tone.gain : 0) - level) * (1 - Math.exp(-1 / ((isBlowing ? 0.16 : 0.45) * rate)));
    const white = random() * 2 - 1;
    // Schmales Rauschen flackert von selbst. Ein Hauch reiner Ton darunter hält die Höhe fest.
    const edge = Math.min(1, (time - from) / 0.8, (to - time) / 1.4);
    samples[place] = (samples[place] ?? 0) + (narrow(white, hertz) * 5 + second(white, hertz * 2.01) * 0.8) * level + broad(white, hertz) * 0.05 * edge;
  }
};

/** Vom Bruchstück an Land übernimmt der Rhythmus im Kampf den Takt. */
export const LAND = { tempo: 108, lead: 0.1 } as const;
export const BAR_SECONDS = (beatsPerBar * 60) / LAND.tempo;

type Player = (steps: readonly Step[], play: (instrument: Instrument, tones: readonly Tone[], place?: Partial<Omit<Part, "samples">>) => void, random: () => number) => void;

const PLAYERS: Readonly<Record<MusicPlace | "title", { readonly tempo: number; readonly echo: number; readonly tail: number; readonly isWide?: true; readonly perform: Player }>> = {
  /** Ein Sender, den es eigentlich nicht gibt: Klavier, das im Rauschen auftaucht und wieder versinkt. */
  radio: {
    tempo: 100,
    echo: 0.5,
    tail: 2.6,
    perform(steps, play, random) {
      play(piano, tonesOf(steps, { tempo: 100, hold: 1.1, lead: 1 }, random), { room: 0.2 });
      const end = 1 + ((steps.at(-1)?.at ?? 0) + (steps.at(-1)?.beats ?? 0)) * 0.6;
      play(({ samples, rate, random: noise }) => {
        const band = createBand(rate, 0.8);
        for (let index = 0; index < samples.length; index++) {
          const time = index / rate;
          samples[index] = band(noise() * 2 - 1, 1500 + 500 * Math.sin(time * 1.7)) * 0.1 * Math.min(1, time / 0.9, Math.max(0, (end + 1.4 - time) / 1.4));
        }
      }, [], {});
    },
  },
  wind: {
    tempo: 76,
    echo: 1.2,
    tail: 2.8,
    perform: (steps, play, random) => play(breeze, tonesOf(steps, { tempo: 76, hold: 1, lead: 1.1 }, random), { room: 0.25 }),
  },
  /** Er pfeift, ohne es zu merken. Hinter ihm hallt der Fels. */
  veit: {
    tempo: 104,
    echo: 1,
    tail: 2,
    perform: (steps, play, random) => play(whistle, tonesOf(steps, { tempo: 104, hold: 1, octave: 1, gain: 0.6 }, random), { room: 0.3 }),
  },
  /** Trocken: kurz, hölzern, mit Lücken. */
  land: {
    tempo: LAND.tempo,
    echo: 0.4,
    tail: 1.6,
    isWide: true,
    perform(steps, play, random) {
      play(strings, tonesOf(steps, { ...LAND, hold: 0.42, gain: 0.75 }, random), { pan: 0.15, room: 0.1 });
      // Das Holz schlägt nur an, wo ein langer Ton steht. Dazwischen bleibt Luft.
      play(wood, tonesOf(steps.filter(({ beats }) => beats >= 1), { ...LAND, hold: 0.3, gain: 0.5 }, random), { pan: -0.3, room: 0.14, gain: 0.7 });
    },
  },
  /** Nass: schwebend, mit viel Raum. */
  water: {
    tempo: 78,
    echo: 2.6,
    tail: 4.5,
    isWide: true,
    perform(steps, play, random) {
      play(glass, tonesOf(steps, { tempo: 78, hold: 1.7, gain: 0.7, lead: 0.4 }, random), { pan: 0.2, room: 0.45 });
      play(glass, tonesOf(steps.filter(({ beats }) => beats >= 1), { tempo: 78, hold: 1.7, octave: 1, gain: 0.3, lead: 1 }, random), { pan: -0.5, room: 0.6, gain: 0.5 });
      const [first] = steps;
      const last = steps.at(-1);
      // Darunter ein einziger langer Atem auf dem tiefen G. Jedes Bruchstück verträgt ihn.
      if (first && last) play(harmonium, [{ at: 0.3, seconds: ((last.at + last.beats) * 60) / 78 + 0.6, hertz: hertzOf(55), gain: 0.16 }], { pan: -0.1, room: 0.5 });
    },
  },
  /** Ein Klavier in einem Zimmer, in dem lange niemand war. Erst allein, dann kommt der Atem des Harmoniums dazu. */
  title: {
    tempo: 98,
    echo: 1.8,
    tail: 4,
    isWide: true,
    perform(steps, play, random) {
      play(piano, tonesOf(steps, { tempo: 98, hold: 1.2, gain: 0.62, lead: 0.2 }, random), { pan: 0.08, room: 0.32 });
      const low = [43, 48, 45, 50, 47, 48, 45, 52].map((pitch, bar) => ({ at: bar * beatsPerBar, beats: beatsPerBar, pitch }));
      play(piano, tonesOf(low, { tempo: 98, hold: 0.95, gain: 0.3, lead: 0.2 }, random), { pan: -0.2, room: 0.32 });
      const chords = [[55, 59, 62], [55, 60, 64], [57, 60, 64], [55, 59, 64]].flatMap((tones, index) => tones.map((pitch) => ({ at: (4 + index) * beatsPerBar, beats: beatsPerBar, pitch })));
      play(harmonium, tonesOf(chords, { tempo: 98, hold: 0.98, gain: 0.16, lead: 0.2 }, random), { pan: -0.3, room: 0.35, gain: 0.7 });
    },
  },
};

export function renderMusic(place: MusicPlace, piece: MusicPiece): RenderedMusic;
export function renderMusic(place: "title", piece: "title"): RenderedMusic;
export function renderMusic(place: MusicPlace | "title", piece: MusicPiece | "title"): RenderedMusic {
  const { tempo, echo, tail, isWide, perform } = PLAYERS[place];
  const bars = piece === "title" ? TITLE_BARS : PIECES[piece];
  const seconds = (bars[1] * beatsPerBar * 60) / tempo + 1 + tail;
  const random = createRandom(place.length * 31 + piece.length);
  const parts: Part[] = [];
  perform(
    stepsOf(bars),
    (instrument, tones, { gain = 1, pan = 0, room = 0 } = {}) => {
      const samples: Samples = new Float32Array(Math.ceil(seconds * MUSIC_RATE));
      instrument({ samples, rate: MUSIC_RATE, random }, tones);
      parts.push({ samples, gain, pan, room });
    },
    random,
  );
  const [left, right] = mixDown(parts, MUSIC_RATE, echo);
  if (isWide) return { place, piece, channels: [left, right] };
  // Was an einer Stelle der Welt steht, bekommt seine Seite erst dort.
  return { place, piece, channels: [left.map((value, index) => (value + (right[index] ?? 0)) / 2)] };
}

/** Zuerst von jeder Stelle ein Stück, damit bald überall eines da ist. */
export function* renderFragments(): Generator<RenderedMusic> {
  for (const piece of PIECE_NAMES) for (const place of PLACES) yield renderMusic(place, piece);
}
