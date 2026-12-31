import { createRandom, type Samples } from "../synth";
import { DRAFTS, renderDraft, secondsOfDraft, type Draft } from "./drafts";
import { MUSIC_RATE } from "./fragments";
import { glass, harmonium, piano, strings, wood, type Instrument, type Tone } from "./instruments";
import { mixDown, type Part } from "./mix";
import { hertzOf, readChords, readMelody, voicing, type Chord, type Step } from "./score";

/**
 * Ganze Stücke, je rund eine Minute. Sie gehören zu einer Tageszeit und hören von selbst wieder auf. Mit der Titelmelodie
 * haben sie nichts gemeinsam, damit sie besonders bleibt. Die Melodie im Riff gibt es zweimal, trocken und nass. Beide Fassungen
 * laufen Ton für Ton gleich, so wechselt sie beim Abtauchen nur das Kleid.
 */
export const PIECES_OF_DAY = ["morning", "jetty", "evening"] as const;
export type DayPiece = (typeof PIECES_OF_DAY)[number];
export const REEF_VERSIONS = ["reef-dry", "reef-wet"] as const;
/** Mittags am Steg erklingt „Lose Planke“, tief unten „Der Pegel sinkt“, beide aus M7. */
const DRAFT_OF = { jetty: "steg", deep: "tiefe" } as const satisfies Readonly<Record<string, Draft["id"]>>;
export const PIECE_IDS = [...PIECES_OF_DAY, ...REEF_VERSIONS, "deep"] as const;
export type PieceId = (typeof PIECE_IDS)[number];

export interface RenderedPiece {
  readonly piece: PieceId;
  /** Links und rechts. */
  readonly channels: readonly [Samples, Samples];
}

interface Score {
  readonly beatsPerBar: number;
  /** Viertel pro Minute. */
  readonly tempo: number;
  /** So viele Halbtöne liegt das Stück neben den Noten hier. */
  readonly shift: number;
  /** Takte vor der Melodie und danach. */
  readonly before: number;
  readonly after: number;
  /** Je Zeile eine Phrase, die Takte trennt ein Strich. */
  readonly melody: readonly string[];
  readonly chords: readonly string[];
  /** Sekunden Nachhall. */
  readonly echo: number;
  /** Zwischen zwei Phrasen holt man Luft, in Vierteln. */
  readonly breath: number;
  readonly play: (desk: Desk) => void;
}

const LEAD_IN = 0.3;
const TAIL = 3.4;
/** Über so viele Viertel wird es am Schluss langsamer. */
const SLOWS_OVER = 6;

const barsOf = (phrases: readonly string[]): readonly string[] => phrases.flatMap((phrase) => phrase.split(" | "));

/** Ein Stück in Arbeit. Rechnet Viertel in Sekunden um, gezählt ab dem ersten Takt der Melodie, und sammelt die Spuren. */
class Desk {
  private readonly parts: Part[] = [];
  private readonly random: () => number;
  private readonly beats: number;
  private readonly phraseBeats: number;
  readonly melody: readonly Step[];
  readonly chords: readonly Chord[];

  constructor(
    private readonly score: Score,
    private readonly rate: number,
    seed: number,
  ) {
    this.random = createRandom(seed);
    this.melody = readMelody(barsOf(score.melody), score.beatsPerBar);
    this.chords = readChords(barsOf(score.chords), score.beatsPerBar);
    this.beats = barsOf(score.melody).length * score.beatsPerBar;
    this.phraseBeats = this.beats / score.melody.length;
  }

  private get end(): number {
    return this.beats + this.score.after * this.score.beatsPerBar;
  }

  time(beat: number): number {
    const breaths = Math.max(0, Math.min(this.score.melody.length - 1, Math.floor(beat / this.phraseBeats + 1e-6))) * this.score.breath;
    const slow = Math.max(0, beat - (this.beats - SLOWS_OVER));
    return LEAD_IN + ((beat + this.score.before * this.score.beatsPerBar + breaths + 0.03 * slow * slow) * 60) / this.score.tempo;
  }

  get seconds(): number {
    return this.time(this.end) + TAIL;
  }

  /** Nummer der Phrase, ab 0. */
  phraseOf = ({ at }: { readonly at: number }): number => Math.floor(at / this.phraseBeats + 1e-6);

  /** Niemand spielt auf die Millisekunde und jeden Ton gleich laut. */
  note(at: number, beats: number, pitch: number, gain: number): Tone {
    const start = Math.max(0, this.time(at) + (this.random() - 0.5) * 0.022);
    return { at: start, seconds: Math.max(0.05, this.time(at + beats - 1e-3) - start), hertz: hertzOf(pitch + this.score.shift), gain: gain * (0.92 + 0.16 * this.random()) };
  }

  /** Die Melodie einzelner Phrasen. Zur Mitte hin wird sie etwas kräftiger, am Schluss nimmt sie sich zurück. */
  sing(phrases: readonly number[], gain: number, { octave = 0, hold = 1 }: { readonly octave?: number; readonly hold?: number } = {}): readonly Tone[] {
    return this.melody
      .filter((step) => phrases.includes(this.phraseOf(step)))
      .map(({ at, beats, pitch }) => {
        const share = (at % this.phraseBeats) / this.phraseBeats;
        return this.note(at, beats * hold, pitch + 12 * octave, gain * (0.88 + 0.24 * Math.sin(Math.PI * Math.min(1, share * 1.15))));
      });
  }

  play(instrument: Instrument, tones: readonly Tone[], place: Omit<Part, "samples">): void {
    const samples: Samples = new Float32Array(Math.ceil(this.seconds * this.rate));
    instrument({ samples, rate: this.rate, random: this.random }, tones);
    this.parts.push({ ...place, samples });
  }

  mix = (): readonly [Samples, Samples] => mixDown(this.parts, this.rate, this.score.echo);
}

/** Der Basston eines Akkords, vom tiefen F bis zum E darüber. */
const bassOf = ({ bass }: Chord): number => 41 + ((bass - 41 + 120) % 12);

/**
 * Morgens: Jemand macht den Laden auf. Zuerst atmet nur der Balg, dann sucht ein Klavier drei Töne nach oben und findet mit
 * jeder Zeile etwas weiter hinaus. Die Pause auf der Eins gehört dazu: Es ist noch früh.
 */
function playMorning(desk: Desk): void {
  const { chords } = desk;
  desk.play(piano, desk.sing([0, 1, 2, 3], 0.66, { hold: 1.12 }), { gain: 1, pan: 0.08, room: 0.26 });

  const left: Tone[] = [];
  for (const chord of chords) {
    const phrase = desk.phraseOf(chord);
    const low = bassOf(chord);
    left.push(desk.note(chord.at, chord.beats * 0.95, low, 0.36));
    if (phrase === 0) continue;
    // Ab der zweiten Zeile geht die linke Hand mit, aber nie auf die Eins der rechten.
    const [first = low, second = low, third = low] = voicing(chord, 53);
    for (const [beat, pitch] of [first, third, second].entries()) if (beat + 1 < chord.beats) left.push(desk.note(chord.at + beat + 1, 1.4, pitch, phrase === 2 ? 0.2 : 0.15));
  }
  desk.play(piano, left, { gain: 0.85, pan: -0.16, room: 0.26 });

  // Der Balg: am Anfang eine leere Quinte, in der dritten Zeile volle Akkorde, zum Schluss ist er schon wieder still.
  desk.play(
    harmonium,
    [
      ...[53, 60].map((pitch) => desk.note(-8, 11.5, pitch, 0.15)),
      ...chords.filter((chord) => [1, 2].includes(desk.phraseOf(chord))).flatMap((chord) => voicing(chord, 53).map((pitch) => desk.note(chord.at, chord.beats * 0.98, pitch, desk.phraseOf(chord) === 1 ? 0.085 : 0.12))),
    ],
    { gain: 0.8, pan: -0.32, room: 0.34 },
  );
  // Zwei Tropfen vorweg, und wo die Melodie auf einem langen Ton stehen bleibt, einer hinterher.
  const long = desk.melody.filter((step) => step.beats >= 3 && desk.phraseOf(step) !== 1);
  desk.play(glass, [desk.note(-5, 2, 84, 0.24), desk.note(-2, 2, 79, 0.2), ...long.map(({ at, pitch }) => desk.note(at + 2, 1.5, pitch + 12, 0.24))], { gain: 0.5, pan: 0.46, room: 0.6 });
}

/**
 * Abends, wenn der Pegeldienst getan ist: Jemand zupft, das Harmonium singt, und alles geht nach unten. In der dritten Zeile
 * antwortet das Klavier von drinnen.
 */
function playEvening(desk: Desk): void {
  const { chords } = desk;
  desk.play(harmonium, desk.sing([0, 1, 3], 0.5, { hold: 0.97 }), { gain: 0.95, pan: 0.1, room: 0.28 });
  desk.play(piano, desk.sing([2], 0.8, { hold: 1.15 }), { gain: 0.95, pan: -0.24, room: 0.34 });
  desk.play(piano, desk.sing([3], 0.26, { octave: -1, hold: 1.1 }), { gain: 0.8, pan: -0.24, room: 0.34 });

  const plucked: Tone[] = [];
  const pattern = (chord: Chord, at: number, beats: number, gain: number) => {
    const low = bassOf(chord);
    const [first = low, second = low, third = low] = voicing(chord, 55);
    // Bass, dann die Finger aufwärts und wieder zurück, in Achteln.
    for (const [eighth, pitch] of [low, first, second, third, low + (low > 47 ? -5 : 7), second, third, second].slice(0, beats * 2).entries()) {
      plucked.push(desk.note(at + eighth / 2, eighth % 4 === 0 ? 1.6 : 0.9, pitch, gain * (eighth === 0 ? 1.3 : eighth === 4 ? 1.1 : 0.8)));
    }
  };
  const [home] = chords;
  const last = chords.at(-1);
  if (!home || !last) return;
  for (const bar of [-8, -4]) pattern(home, bar, 4, 0.46);
  for (const chord of chords) if (chord !== last) pattern(chord, chord.at, chord.beats, desk.phraseOf(chord) === 2 ? 0.38 : 0.48);
  // Der letzte Akkord, langsam von unten durchgestrichen.
  for (const [string, pitch] of [bassOf(last), ...voicing(last, 55), 72].entries()) plucked.push(desk.note(last.at + string * 0.14, 7, pitch, 0.42));
  desk.play(strings, plucked, { gain: 0.72, pan: -0.06, room: 0.16 });

  // Unter dem Klavier atmet der Balg nur noch.
  desk.play(harmonium, chords.filter((chord) => desk.phraseOf(chord) === 2).flatMap((chord) => voicing(chord, 52).map((pitch) => desk.note(chord.at, chord.beats * 0.98, pitch, 0.1))), { gain: 0.7, pan: 0.1, room: 0.34 });
  desk.play(glass, desk.melody.filter((step) => step.beats >= 3 && [1, 3].includes(desk.phraseOf(step))).map(({ at, pitch }) => desk.note(at + 2, 2, pitch + 12, 0.26)), { gain: 0.5, pan: 0.5, room: 0.6 });
}

/**
 * Trocken: gezupft und geklopft, jeder Ton gleich wieder weg. In den Pausen der Melodie antwortet nur ein Stück Holz.
 */
function playDry(desk: Desk): void {
  desk.play(strings, desk.sing([0, 1, 2, 3, 4, 5], 0.78, { hold: 0.42 }), { gain: 1, pan: 0.12, room: 0.12 });
  const bass: Tone[] = [];
  const knocks: Tone[] = [];
  const brushed: Tone[] = [];
  for (const [bar, chord] of desk.chords.entries()) {
    const phrase = desk.phraseOf(chord);
    if (phrase > 0) bass.push(desk.note(chord.at, 0.6, bassOf(chord), 0.55));
    // Der Dreier steht auf der Zwei und der Drei, ab der Mitte.
    if (phrase >= 2 && phrase < 5) for (const beat of [1, 2]) for (const [string, pitch] of voicing(chord, 57).entries()) brushed.push(desk.note(chord.at + beat + string * 0.02, 0.18, pitch, beat === 1 ? 0.22 : 0.16));
    if (bar % 2 === 1) knocks.push(desk.note(chord.at + 2, 0.3, bar % 4 === 1 ? 64 : 59, 0.62));
    if (bar % 4 === 3 && phrase % 2 === 1 && phrase < 5) knocks.push(desk.note(chord.at + 2.5, 0.2, 67, 0.4));
  }
  for (const at of [-6, -4, -3, -1]) knocks.push(desk.note(at, 0.3, at % 3 === 0 ? 59 : 64, at % 3 === 0 ? 0.62 : 0.45));
  // Am Ende bleibt das Holz übrig.
  const last = desk.chords.at(-1);
  if (last) knocks.push(desk.note(last.at + 3, 0.3, 59, 0.5));
  desk.play(strings, bass, { gain: 0.9, pan: -0.14, room: 0.1 });
  desk.play(strings, brushed, { gain: 0.6, pan: -0.42, room: 0.14 });
  desk.play(wood, knocks, { gain: 0.6, pan: 0.42, room: 0.2 });
}

/**
 * Nass: dieselben Töne aus Glas, eine Oktave höher, die ineinanderklingen. Darunter ein Balg, der kaum noch Luft holt, und was
 * vom Bass übrig ist.
 */
function playWet(desk: Desk): void {
  const { chords } = desk;
  desk.play(glass, desk.sing([0, 1, 2, 3, 4, 5], 0.66, { octave: 1, hold: 2.2 }), { gain: 1, pan: 0.16, room: 0.5 });
  // Ein Echo von der anderen Seite, nur auf den langen Tönen.
  desk.play(glass, desk.melody.filter(({ beats }) => beats >= 2).map(({ at, pitch }) => desk.note(at + 1.5, 2, pitch + 24, 0.3)), { gain: 0.45, pan: -0.55, room: 0.7 });
  const low: Tone[] = [desk.note(-6, 7, 50, 0.12)];
  const steps: Tone[] = [];
  for (const chord of chords) {
    const phrase = desk.phraseOf(chord);
    const [bass, ...upper] = [bassOf(chord), ...voicing(chord, 54)];
    low.push(desk.note(chord.at, 3, bass, 0.12));
    if (phrase >= 2) for (const pitch of upper) low.push(desk.note(chord.at, 3, pitch, 0.06));
    if (phrase > 0 && Math.round(chord.at / 3) % 2 === 0) steps.push(desk.note(chord.at, 5.5, bass, 0.34));
  }
  desk.play(harmonium, low, { gain: 1, pan: -0.12, room: 0.5 });
  desk.play(piano, steps, { gain: 0.5, pan: -0.2, room: 0.5 });
}

/** Ein Dreier in Schritten, der immer wieder beim selben Ton anfängt und jedes Mal anders heimkommt. */
const REEF = {
  beatsPerBar: 3,
  tempo: 88,
  shift: 0,
  before: 2,
  after: 1,
  breath: 0,
  melody: [
    "D4:1 A4:1 G4:1 | A4:2 r:1 | C5:1 B4:1 G4:1 | A4:2 r:1",
    "D4:1 A4:1 G4:1 | A4:2 r:1 | G4:1 F4:1 E4:1 | D4:2 r:1",
    "r:1 D5:1 C5:1 | B4:2 G4:1 | r:1 C5:1 B4:1 | A4:2 r:1",
    "r:1 D5:1 C5:1 | B4:1 C5:1 D5:1 | E5:2 D5:1 | A4:2 r:1",
    "D4:1 A4:1 G4:1 | A4:2 r:1 | C5:1 B4:1 G4:1 | A4:2 r:1",
    "D4:1 A4:1 G4:1 | F4:2 r:1 | E4:1 G4:1 E4:1 | D4:3",
  ],
  chords: [
    "Dm:3 | F:3 | G:3 | Dm:3",
    "Dm:3 | F:3 | C:3 | Dm:3",
    "G:3 | G:3 | Am:3 | F:3",
    "G:3 | G:3 | C:3 | Dm:3",
    "Dm:3 | F:3 | G:3 | Dm:3",
    "Dm:3 | Dm:3 | C:3 | Dm:3",
  ],
} as const;

export const SCORES: Readonly<Record<Exclude<PieceId, keyof typeof DRAFT_OF>, Score>> = {
  morning: {
    beatsPerBar: 4,
    tempo: 78,
    shift: 0,
    before: 2,
    after: 0,
    melody: [
      "r:1 F4:1 G4:1 A4:1 | C5:3 A4:1 | D5:1.5 C5:0.5 A4:2 | G4:3 r:1",
      "r:1 F4:1 G4:1 A4:1 | C5:2 F5:1 E5:1 | D5:1.5 C5:0.5 A4:1 G4:1 | F4:3 r:1",
      "r:1 D5:1 E5:1 F5:1 | E5:2 C5:2 | r:1 Bb4:1 C5:1 D5:1 | C5:3 r:1",
      "r:1 F4:1 G4:1 A4:1 | C5:3 A4:1 | Bb4:1.5 A4:0.5 G4:1 E4:1 | F4:3 r:1",
    ],
    chords: [
      "F:4 | Dm7:4 | Bb:2 F/A:2 | Gm7:2 C:2",
      "F/A:4 | Dm7:2 Bb:2 | Gm7:2 C:2 | F:4",
      "Bb:4 | Am:4 | Gm7:4 | C:4",
      "F:4 | Dm7:4 | Gm7:2 C7:2 | F:4",
    ],
    echo: 1.5,
    breath: 0.35,
    play: playMorning,
  },
  evening: {
    beatsPerBar: 4,
    tempo: 72,
    shift: -4,
    before: 2,
    after: 0,
    melody: [
      "E5:1.5 D5:0.5 C5:1 G4:1 | A4:3 r:1 | D5:1.5 C5:0.5 A4:1 F4:1 | G4:3 r:1",
      "E5:1.5 D5:0.5 C5:1 G4:1 | A4:2 C5:1 D5:1 | E5:1 D5:1 B4:1 D5:1 | C5:3 r:1",
      "F5:2 E5:1 C5:1 | D5:3 r:1 | E5:2 D5:1 A4:1 | B4:3 r:1",
      "E5:1.5 D5:0.5 C5:1 G4:1 | A4:3 r:1 | F4:1.5 G4:0.5 A4:1 B4:1 | C5:4",
    ],
    chords: [
      "C:4 | Am7:4 | Dm7:2 F:2 | G:4",
      "C/E:4 | F:2 Dm:2 | C/G:2 G7:2 | C:4",
      "F:4 | G:4 | Am:2 F:2 | Em:2 G:2",
      "C:4 | Am7:4 | Dm7:2 G7:2 | C:4",
    ],
    echo: 1.3,
    breath: 0.35,
    play: playEvening,
  },
  "reef-dry": { ...REEF, echo: 0.5, play: playDry },
  "reef-wet": { ...REEF, echo: 2.8, play: playWet },
};

function draftOf(piece: keyof typeof DRAFT_OF): Draft {
  const draft = DRAFTS.find(({ id }) => id === DRAFT_OF[piece]);
  if (!draft) throw new Error(`Noten fehlen: ${piece}`);
  return draft;
}

/** So lange klingt ein Stück samt Nachhall. */
export function secondsOf(piece: PieceId): number {
  return piece === "jetty" || piece === "deep" ? secondsOfDraft(draftOf(piece)) : new Desk(SCORES[piece], MUSIC_RATE, 1).seconds;
}

/** Gleiche Stücke klingen immer gleich. */
export function renderPiece(piece: PieceId): RenderedPiece {
  if (piece === "jetty" || piece === "deep") return { piece, channels: renderDraft(draftOf(piece), MUSIC_RATE) };
  const score = SCORES[piece];
  const desk = new Desk(score, MUSIC_RATE, score.tempo);
  score.play(desk);
  return { piece, channels: desk.mix() };
}
