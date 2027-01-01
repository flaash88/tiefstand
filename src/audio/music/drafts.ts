import { createRandom, type Samples } from "../synth";
import { glass, harmonium, piano, strings, whistle, wood, type Instrument, type Tone } from "./instruments";
import { mixDown, type Part, type Stereo } from "./mix";
import { hertzOf, readChords, readMelody, voicing, type Chord, type Step } from "./score";

/**
 * Drei Stücke aus M7. „Gute Nacht da oben“ ist die Titelmelodie, „Lose Planke“ gehört zum Steg und „Der Pegel sinkt“ zur Tiefe. Jeder spielt seine Melodie zweimal: zuerst fast nackt, dann mit Begleitung.
 * `export.mjs` macht Dateien daraus.
 */
export interface Draft {
  readonly id: "abend" | "steg" | "tiefe";
  readonly name: string;
  readonly beatsPerBar: number;
  /** Viertel pro Minute. */
  readonly tempo: number;
  /** So viele Halbtöne liegt der Entwurf neben den Noten hier. Alle drei stehen damit in verschiedenen Tonarten. */
  readonly shift: number;
  /** Atempause zwischen den beiden Durchgängen, in Vierteln. */
  readonly breath: number;
  /** Je Zeile eine Phrase, die Takte trennt ein Strich. */
  readonly melody: readonly string[];
  readonly chords: readonly string[];
}

export const DRAFTS: readonly Draft[] = [
  {
    id: "abend",
    name: "Gute Nacht da oben",
    beatsPerBar: 3,
    tempo: 114,
    shift: 0,
    breath: 0,
    melody: [
      "B4:1.5 C5:0.5 G5:1 | E5:2 r:1 | C5:1.5 D5:0.5 B4:1 | A4:2 r:1",
      "B4:1.5 C5:0.5 G5:1 | E5:2 r:1 | C5:1.5 D5:0.5 A4:1 | G4:2 r:1",
      "E5:2 D5:0.5 E5:0.5 | G5:2 F#5:0.5 G5:0.5 | A5:2 F#5:1 | r:3",
      "B4:1.5 C5:0.5 G5:1 | Eb5:2 r:1 | C5:1.5 D5:0.5 A4:1 | G4:3",
    ],
    chords: [
      "G:3 | C:3 | Am:2 G/B:1 | D:3",
      "G/B:3 | C:3 | Am:2 D7:1 | Em:3",
      "Am:3 | C:3 | D:3 | r:3",
      "G:3 | Cm:3 | Am7:2 D7:1 | G:3",
    ],
  },
  {
    id: "steg",
    name: "Lose Planke",
    beatsPerBar: 2,
    tempo: 92,
    shift: 3,
    breath: 0,
    melody: [
      "G4:0.75 B4:0.25 A4:0.5 E5:0.5 | r:0.5 D5:0.5 B4:0.5 r:0.5 | G4:0.75 B4:0.25 A4:0.5 E5:0.5 | r:0.5 D5:0.5 A4:0.5 r:0.5",
      "G4:0.75 B4:0.25 A4:0.5 E5:0.5 | r:0.5 D5:0.5 B4:0.5 r:0.5 | E5:0.5 D5:0.5 C5:0.5 A4:0.5 | B4:1 r:1",
      "A4:0.75 B4:0.25 C5:0.5 E5:0.5 | D5:1 r:1 | G5:1 F5:0.5 C5:0.5 | r:0.5 D5:0.5 A4:0.5 r:0.5",
      "G4:0.75 B4:0.25 A4:0.5 E5:0.5 | r:0.5 D5:0.5 B4:0.5 r:0.5 | G4:0.75 B4:0.25 A4:0.5 r:0.5 | r:0.5 D5:0.5 G4:1",
    ],
    chords: [
      "G:1 Am:1 | G:2 | G:1 Am:1 | D:2",
      "Em:1 Am:1 | G:2 | Am:1 D7:1 | G:2",
      "Am:2 | Bm:2 | C:1 F:1 | D:2",
      "G:1 Am:1 | Em:2 | G:1 D:1 | D7:1 G:1",
    ],
  },
  {
    id: "tiefe",
    name: "Der Pegel sinkt",
    beatsPerBar: 4,
    tempo: 86,
    shift: -3,
    breath: 2,
    melody: [
      "A4:0.5 F#5:1 E5:1.5 C5:1 | r:1 B4:1 G4:1.5 r:0.5 | A4:0.5 F#5:1 E5:1.5 C5:1 | r:1 B4:1 E5:1.5 r:0.5",
      "A5:3 G5:1 | F#5:2 D5:1 r:1 | A4:0.5 F#5:1 E5:1.5 C5:1 | r:1 D5:1 C#5:2 | B4:1 A4:2 r:1",
    ],
    chords: [
      "Am:0.5 D/A:1 Am:2.5 | G:4 | Am:0.5 D/A:1 Am:2.5 | G:2 C:2",
      "F:3 C/E:1 | D:2 G:2 | Am:0.5 D/A:1 Am:1.5 D:1 | G:2 F#m:2 | E:1 A:3",
    ],
  },
];

const barsOf = (phrases: readonly string[]): readonly string[] => phrases.flatMap((phrase) => phrase.split(" | "));
export const melodyOf = ({ melody, beatsPerBar }: Draft): readonly Step[] => readMelody(barsOf(melody), beatsPerBar);
export const chordsOf = ({ chords, beatsPerBar }: Draft): readonly Chord[] => readChords(barsOf(chords), beatsPerBar);

const LEAD_IN = 0.25;
const TAIL = 3.6;

/** Ein Stück in Arbeit: rechnet Viertel in Sekunden um und legt je Instrument eine Spur an. */
class Session {
  private readonly parts: Part[] = [];
  private readonly random: () => number;
  readonly once: number;
  readonly beats: number;

  constructor(
    private readonly draft: Draft,
    private readonly rate: number,
    seed: number,
  ) {
    this.random = createRandom(seed);
    this.once = barsOf(draft.melody).length * draft.beatsPerBar;
    this.beats = this.once * 2 + draft.breath;
  }

  /** Die letzten vier Viertel werden langsamer, damit man das Ende kommen hört. */
  time(beat: number): number {
    const slow = Math.max(0, beat - (this.beats - 4));
    return LEAD_IN + ((beat + 0.035 * slow * slow) * 60) / this.draft.tempo;
  }

  /** Beginn des ersten oder zweiten Durchgangs, in Vierteln. */
  start = (pass: 0 | 1): number => pass * (this.once + this.draft.breath);

  /** Niemand spielt auf die Millisekunde und jeden Ton gleich laut. */
  note(at: number, beats: number, pitch: number, gain: number): Tone {
    const start = Math.max(0, this.time(at) + (this.random() - 0.5) * 0.014);
    return { at: start, seconds: Math.max(0.05, this.time(at + beats) - start), hertz: hertzOf(pitch + this.draft.shift), gain: gain * (0.94 + 0.12 * this.random()) };
  }

  /** Die Melodie in einem Durchgang. Höhere Töne und der Taktanfang bekommen etwas mehr, kurze Auftakte nicht. */
  sing(pass: 0 | 1, gain: number, { octave = 0, hold = 1 }: { octave?: number; hold?: number } = {}): readonly Tone[] {
    const steps = melodyOf(this.draft);
    const middle = steps.reduce((sum, { pitch }) => sum + pitch, 0) / steps.length;
    return steps.map((step) => {
      const accent = step.at % this.draft.beatsPerBar === 0 && step.beats >= 0.75 ? 0.06 : 0;
      return this.note(this.start(pass) + step.at, step.beats * hold, step.pitch + 12 * octave, gain * (1 + accent + (step.pitch - middle) * 0.012));
    });
  }

  play(instrument: Instrument, tones: readonly Tone[], place: Omit<Part, "samples">): void {
    const samples: Samples = new Float32Array(Math.ceil((this.time(this.beats) + TAIL) * this.rate));
    instrument({ samples, rate: this.rate, random: this.random }, tones);
    this.parts.push({ ...place, samples });
  }

  mix = (echoSeconds: number): Stereo => mixDown(this.parts, this.rate, echoSeconds);
}

/** Der Basston eines Akkords, vom tiefen G bis zum Fis darüber. */
const bassOf = (chord: Chord): number => 43 + ((chord.bass - 43 + 120) % 12);

/** Abends im Pegelhaus: ein verstimmtes Klavier, dann pfeift jemand mit, und das Harmonium atmet darunter. */
function playEvening(session: Session, draft: Draft): void {
  const chords = chordsOf(draft);
  const last = chords.at(-1);
  const second = session.start(1);
  session.play(piano, session.sing(0, 0.78, { hold: 1.15 }), { gain: 1, pan: 0.05, room: 0.22 });
  session.play(whistle, session.sing(1, 0.62, { octave: 1 }), { gain: 0.6, pan: 0.12, room: 0.34 });

  const left: Tone[] = [];
  for (const chord of chords) {
    // Beim ersten Mal nur der Bass auf der Eins, damit man den Dreier spürt, und das D7, das zum Schluss führt. Die Oktave
    // darüber ist für kleine Lautsprecher, die den Grundton nicht schaffen.
    if (chord.beats >= 2 || chord.tones.length > 3) {
      for (const [octave, gain] of [0.32, 0.2].entries()) left.push(session.note(chord.at, Math.min(chord.beats, 2.6), bassOf(chord) + 12 * octave, gain));
    }
    left.push(session.note(second + chord.at, Math.min(chord.beats, 2.4), bassOf(chord), 0.32));
    if (chord === last) continue;
    for (let beat = 1; beat < chord.beats; beat++) for (const pitch of voicing(chord, 55)) left.push(session.note(second + chord.at + beat, 0.6, pitch, 0.15));
  }
  session.play(piano, left, { gain: 0.9, pan: -0.18, room: 0.22 });
  session.play(
    harmonium,
    chords.flatMap((chord) => voicing(chord, 55).map((pitch) => session.note(second + chord.at, chord.beats * 0.97, pitch, 0.18))),
    { gain: 0.65, pan: -0.3, room: 0.3 },
  );
  // Wo die Melodie Luft holt, antwortet Glas mit ihrem letzten Ton. Nur der leere Takt nach dem höchsten Ton bleibt leer.
  const steps = melodyOf(draft);
  const rests = steps.filter(({ at, beats }, index) => beats === 2 && (steps[index + 1]?.at ?? 0) > at + beats);
  session.play(glass, rests.map(({ at, pitch }) => session.note(second + at + 2, 1, pitch + 12, 0.3)), { gain: 0.5, pan: 0.45, room: 0.55 });
}

/** Am Steg: jemand pfeift, zupft und klopft auf das Holz, das gerade da ist. */
function playJetty(session: Session, draft: Draft): void {
  const chords = chordsOf(draft);
  const second = session.start(1);
  session.play(whistle, [...session.sing(0, 0.66, { octave: 1, hold: 0.82 }), ...session.sing(1, 0.6, { octave: 1, hold: 0.82 })], { gain: 0.72, pan: 0.08, room: 0.14 });
  // Beim zweiten Mal zupft einer die Melodie mit, eine Oktave darunter.
  session.play(strings, session.sing(1, 0.72, { hold: 0.9 }), { gain: 0.85, pan: 0.32, room: 0.14 });

  const bass: Tone[] = [];
  const strum: Tone[] = [];
  const knocks: Tone[] = [];
  const bars = barsOf(draft.melody).length;
  for (let bar = 0; bar < bars; bar++) {
    for (const pass of [0, 1] as const) {
      const at = session.start(pass) + bar * 2;
      const isLast = bar === bars - 1;
      const chordAt = (beat: number) => chords.findLast((chord) => chord.at <= bar * 2 + beat) ?? chords[0];
      for (const beat of [0, 1]) {
        const chord = chordAt(beat);
        if (!chord) continue;
        const isFirst = chord.at === bar * 2 + beat;
        bass.push(session.note(at + beat, 0.7, isFirst ? bassOf(chord) : bassOf(chord) + (bassOf(chord) > 47 ? -5 : 7), pass === 0 ? 0.42 : 0.55));
        if (pass === 1 && !(bar >= bars - 2 && beat === 1)) for (const [string, pitch] of voicing(chord, 57).entries()) strum.push(session.note(at + beat + 0.5 + string * 0.022, 0.22, pitch, 0.32));
      }
      // Ein Klopfen auf die Lücke. Wo am Schluss der Ton fehlt, gibt nur noch das Brett Antwort.
      const isGap = bar === bars - 2;
      if (isGap) knocks.push(session.note(at + 1.5, 0.3, 64, 0.95));
      else if (bar % 2 === 1 && !isLast) knocks.push(session.note(at, 0.3, 57, 0.5), session.note(at + 1.5, 0.3, 64, 0.62));
      if (pass === 1 && bar % 4 === 3 && !isLast) knocks.push(session.note(at + 1.75, 0.2, 69, 0.4));
    }
  }
  knocks.push(session.note(second + session.once - 0.02, 0.3, 55, 0.7));
  session.play(strings, bass, { gain: 1, pan: -0.12, room: 0.08 });
  session.play(strings, strum, { gain: 0.62, pan: -0.42, room: 0.14 });
  session.play(wood, knocks, { gain: 0.6, pan: 0.5, room: 0.2 });
}

/** In der Tiefe: Glas in einem großen, leeren Raum, darunter Luft durch Zungen. Das Klavier gibt zuerst nur den Puls, dann nimmt es die Melodie. */
function playDeep(session: Session, draft: Draft): void {
  const chords = chordsOf(draft);
  const second = session.start(1);
  session.play(glass, [...session.sing(0, 0.74), ...session.sing(1, 0.6, { octave: 1 })], { gain: 1, pan: 0.1, room: 0.33 });
  session.play(piano, [...session.sing(1, 0.8, { hold: 1.2 }), ...session.sing(1, 0.34, { octave: -1, hold: 1.2 })], { gain: 0.95, pan: -0.05, room: 0.26 });

  const reeds: Tone[] = [];
  const steps: Tone[] = [];
  for (const chord of chords) {
    // Zuerst nur der Basston, das Tongeschlecht verrät die Melodie.
    reeds.push(session.note(chord.at, chord.beats * 0.98, bassOf(chord), 0.17));
    for (const pitch of [bassOf(chord), ...voicing(chord, 54)]) reeds.push(session.note(second + chord.at, chord.beats * 0.98, pitch, 0.13));
  }
  // Ein ruhiger Puls: So weiß man, wo im Takt die Melodie zu spät kommt.
  for (const pass of [0, 1] as const) {
    for (let beat = 0; beat < session.once; beat += 2) {
      // Der letzte Schlag wartet, bis die Melodie zu Hause ist.
      const chord = beat < session.once - 2 ? chords.findLast(({ at }) => at <= beat + 0.01) : chords.at(-1);
      if (!chord) continue;
      const at = beat < session.once - 2 ? beat : chord.at;
      const change = chords.find((next) => next.at > at + 0.01 && next.bass !== chord.bass)?.at ?? session.once;
      const low = bassOf(chord) - (bassOf(chord) > 50 ? 12 : 0);
      for (const [octave, gain] of [0.4, 0.34].entries()) steps.push(session.note(session.start(pass) + at, Math.min(1.9, change - at), low + 12 * octave, gain));
    }
  }
  session.play(harmonium, reeds, { gain: 1, pan: -0.25, room: 0.3 });
  session.play(piano, steps, { gain: 0.95, pan: -0.2, room: 0.26 });
}

const PLAYED: Readonly<Record<Draft["id"], { readonly play: (session: Session, draft: Draft) => void; readonly echo: number }>> = {
  abend: { play: playEvening, echo: 1.5 },
  steg: { play: playJetty, echo: 0.7 },
  tiefe: { play: playDeep, echo: 2.4 },
};

/** Rechnet einen Entwurf fertig. Gleiche Entwürfe klingen immer gleich. */
export function renderDraft(draft: Draft, rate: number): Stereo {
  const { play, echo } = PLAYED[draft.id];
  const session = new Session(draft, rate, draft.tempo);
  play(session, draft);
  return session.mix(echo);
}

/** So lange klingt ein Entwurf samt Nachhall. */
export function secondsOfDraft(draft: Draft): number {
  const session = new Session(draft, 1, 0);
  return session.time(session.beats) + TAIL;
}

/** Wann welcher Melodieton klingt, für das Bild zum Mitlesen. */
export function timeline(draft: Draft): readonly { readonly at: number; readonly until: number; readonly pitch: number }[] {
  const session = new Session(draft, 1, 0);
  return ([0, 1] as const).flatMap((pass) =>
    melodyOf(draft).map(({ at, beats, pitch }) => ({ at: session.time(session.start(pass) + at), until: session.time(session.start(pass) + at + beats), pitch: pitch + draft.shift })),
  );
}
