/**
 * Noten als Text. Eine Melodie ist eine Liste von Takten, ein Takt etwa "D5:1 F5:0.5 r:0.5": Ton, Doppelpunkt, Dauer in
 * Vierteln, `r` ist eine Pause. Akkorde genauso: "Dm:2 C/E:1".
 */

export interface Step {
  /** Beginn und Dauer in Vierteln. */
  readonly at: number;
  readonly beats: number;
  /** Tonhöhe als MIDI-Nummer, 69 ist das a mit 440 Hertz. */
  readonly pitch: number;
}

export interface Chord {
  readonly at: number;
  readonly beats: number;
  /** Tonklasse von 0 (C) bis 11 (H). */
  readonly bass: number;
  readonly tones: readonly number[];
}

const LETTERS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHIFTS: Readonly<Record<string, number>> = { "": 0, "#": 1, b: -1 };
const CHORDS: Readonly<Record<string, readonly number[]>> = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10] };

const toneClass = (name: string): number => {
  const [, letter = "", shift = ""] = /^([A-G])([#b]?)$/.exec(name) ?? [];
  const base = LETTERS[letter];
  if (base === undefined) throw new Error(`Unbekannter Ton: ${name}`);
  return (base + (SHIFTS[shift] ?? 0) + 12) % 12;
};

/** "D5" wird 74. */
export function pitchOf(name: string): number {
  const [, letter = "", shift = "", octave = ""] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? [];
  const base = LETTERS[letter];
  if (base === undefined) throw new Error(`Unbekannter Ton: ${name}`);
  return 12 * (Number(octave) + 1) + base + (SHIFTS[shift] ?? 0);
}

export const hertzOf = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

/** Zerlegt Takte in Stücke mit Beginn und Dauer und achtet darauf, dass jeder Takt voll ist. */
function* pieces(bars: readonly string[], beatsPerBar: number): Generator<{ readonly name: string; readonly at: number; readonly beats: number }> {
  for (const [index, bar] of bars.entries()) {
    let at = 0;
    for (const piece of bar.split(" ")) {
      const [name = "", length = ""] = piece.split(":");
      const beats = Number(length);
      if (!(beats > 0)) throw new Error(`Takt ${index + 1}: Dauer fehlt bei „${piece}“`);
      yield { name, at: index * beatsPerBar + at, beats };
      at += beats;
    }
    if (Math.abs(at - beatsPerBar) > 1e-6) throw new Error(`Takt ${index + 1} hat ${at} statt ${beatsPerBar} Viertel`);
  }
}

export const readMelody = (bars: readonly string[], beatsPerBar: number): readonly Step[] =>
  [...pieces(bars, beatsPerBar)].filter(({ name }) => name !== "r").map(({ name, at, beats }) => ({ at, beats, pitch: pitchOf(name) }));

export const readChords = (bars: readonly string[], beatsPerBar: number): readonly Chord[] =>
  [...pieces(bars, beatsPerBar)]
    .filter(({ name }) => name !== "r")
    .map(({ name, at, beats }) => {
      const [upper = "", under] = name.split("/");
      const [, root = "", kind = ""] = /^([A-G][#b]?)(.*)$/.exec(upper) ?? [];
      const shape = CHORDS[kind];
      if (!shape) throw new Error(`Unbekannter Akkord: ${name}`);
      const base = toneClass(root);
      return { at, beats, bass: under === undefined ? base : toneClass(under), tones: shape.map((step) => (base + step) % 12) };
    });

/** Legt einen Akkord eng in eine Lage ab `lowest`, jeder Ton einmal. */
export const voicing = ({ tones }: Chord, lowest: number): readonly number[] =>
  tones.map((tone) => lowest + ((((tone - lowest) % 12) + 12) % 12)).toSorted((a, b) => a - b);
