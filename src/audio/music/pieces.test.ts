import { describe, expect, it } from "vitest";
import { DRAFTS, melodyOf } from "./drafts";
import { MUSIC_RATE } from "./fragments";
import { amount } from "./listen";
import { PIECE_IDS, renderPiece, SCORES, secondsOf } from "./pieces";
import { hertzOf, readChords, readMelody } from "./score";

const bars = (phrases: readonly string[]) => phrases.flatMap((phrase) => phrase.split(" | "));

const OWN = Object.keys(SCORES) as readonly (keyof typeof SCORES)[];

describe.each(OWN)("Das Stück %s", (name) => {
  const { melody, chords, beatsPerBar, tempo, shift, before } = SCORES[name];
  const steps = readMelody(bars(melody), beatsPerBar);
  const { channels } = renderPiece(name);
  const loudness = (from: number, to: number) => {
    const part = channels[0].subarray(Math.round(from * MUSIC_RATE), Math.round(to * MUSIC_RATE));
    return Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / part.length);
  };
  const seconds = secondsOf(name);

  it("dauert rund eine Minute, setzt leise ein und klingt ganz aus", () => {
    expect(seconds).toBeGreaterThan(50);
    expect(seconds).toBeLessThan(75);
    expect(channels.map(({ length }) => length)).toEqual([Math.ceil(seconds * MUSIC_RATE), Math.ceil(seconds * MUSIC_RATE)]);
    expect(loudness(0, 0.25)).toBeLessThan(0.02);
    expect(loudness(seconds - 0.3, seconds)).toBeLessThan(0.001);
  });

  it("übersteuert nicht und reißt nirgends ab", () => {
    for (const side of channels) {
      expect(side.every((value) => Math.abs(value) <= 0.9)).toBe(true);
      for (let second = 1; second < seconds - 8; second++) expect(loudness(second, second + 1), `${second} s`).toBeGreaterThan(0.005);
    }
  });

  it("Melodie und Akkorde sind gleich lang, und lange Töne passen zum Akkord", () => {
    expect(bars(chords)).toHaveLength(bars(melody).length);
    const harmony = readChords(bars(chords), beatsPerBar);
    for (const { at, beats, pitch } of steps) {
      if (beats < 2) continue;
      const chord = harmony.findLast((option) => option.at <= at);
      expect(chord?.tones, `Viertel ${at}`).toContain(pitch % 12);
    }
  });

  it("die ersten Töne sind wirklich zu hören", () => {
    const [first] = steps;
    if (!first) throw new Error("Melodie fehlt");
    const start = 0.3 + ((first.at + before * beatsPerBar) * 60) / tempo;
    const heard = (halftones: number) => amount(channels[0], MUSIC_RATE, hertzOf(first.pitch + shift + (name === "reef-wet" ? 12 : 0) + halftones), start, start + 0.6);
    expect(heard(0)).toBeGreaterThan(4 * Math.max(heard(-1), heard(1)));
  });

  it("borgt sich nichts von den drei Entwürfen", () => {
    const shape = (notes: readonly { readonly pitch: number }[]) => notes.slice(1).map(({ pitch }, index) => pitch - (notes[index]?.pitch ?? 0));
    const own = shape(steps).join(" ");
    for (const draft of DRAFTS) expect(own).not.toContain(shape(melodyOf(draft)).slice(0, 5).join(" "));
  });
});

describe("Trocken und nass", () => {
  const [dry, wet] = [renderPiece("reef-dry"), renderPiece("reef-wet")];
  const { melody, beatsPerBar, tempo, before } = SCORES["reef-dry"];

  it("laufen gleich lang und Ton für Ton im selben Takt", () => {
    expect(dry.channels[0]).toHaveLength(wet.channels[0].length);
    // Ein langer Ton mitten im Stück: In beiden Fassungen steht er an derselben Stelle.
    const [note] = readMelody(bars(melody), beatsPerBar).filter(({ at, beats }) => at > 36 && beats >= 2);
    if (!note) throw new Error("Langer Ton fehlt");
    const start = 0.3 + ((note.at + before * beatsPerBar) * 60) / tempo;
    const rises = ({ channels }: typeof dry, octave: number) => {
      const heard = (from: number) => amount(channels[0], MUSIC_RATE, hertzOf(note.pitch + 12 * octave), from, from + 0.35);
      return heard(start) / heard(start - 0.4);
    };
    expect(rises(dry, 0)).toBeGreaterThan(2);
    expect(rises(wet, 1)).toBeGreaterThan(2);
  });

  it("trocken hat Lücken, nass klingt ineinander", () => {
    const quietest = ({ channels }: typeof dry) => {
      const levels = Array.from({ length: 160 }, (_, index) => {
        const from = Math.round((10 + index * 0.25) * MUSIC_RATE);
        const part = channels[0].subarray(from, from + MUSIC_RATE / 4);
        return Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / part.length);
      }).toSorted((a, b) => a - b);
      return (levels[40] ?? 0) / (levels[150] ?? 1);
    };
    expect(quietest(dry)).toBeLessThan(quietest(wet) * 0.6);
  });
});

describe("Die beiden Stücke aus M7", () => {
  it.each(["jetty", "deep"] as const)("%s ist so lang wie angekündigt und klingt ganz aus", (piece) => {
    const { channels } = renderPiece(piece);
    expect(channels[0].length / MUSIC_RATE).toBeCloseTo(secondsOf(piece), 1);
    expect(secondsOf(piece)).toBeGreaterThan(40);
    expect(Math.abs(channels[0].at(-1) ?? 1)).toBeLessThan(0.001);
  });

  it("kein Stück dauert länger als gut eine Minute", () => {
    for (const piece of PIECE_IDS) expect(secondsOf(piece)).toBeLessThan(70);
  });
});
