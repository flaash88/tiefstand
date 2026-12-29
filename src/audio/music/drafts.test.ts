import { describe, expect, it, vi } from "vitest";
import { chordsOf, DRAFTS, melodyOf, renderDraft, timeline } from "./drafts";
import { amount } from "./listen";
import { hertzOf, pitchOf, readChords, readMelody, voicing } from "./score";

// Ein ganzes Stück zu rechnen dauert ein paar Sekunden.
vi.setConfig({ testTimeout: 30_000 });

const RATE = 16_000;

describe("Noten", () => {
  it("liest Töne, Pausen und Akkorde", () => {
    expect(pitchOf("A4")).toBe(69);
    expect(pitchOf("Eb5")).toBe(75);
    expect(hertzOf(81)).toBeCloseTo(880);
    expect(readMelody(["C5:1 r:0.5 F#5:0.5", "D5:2"], 2)).toEqual([
      { at: 0, beats: 1, pitch: 72 },
      { at: 1.5, beats: 0.5, pitch: 78 },
      { at: 2, beats: 2, pitch: 74 },
    ]);
    const chords = readChords(["Am/E:2"], 2);
    expect(chords).toEqual([{ at: 0, beats: 2, bass: 4, tones: [9, 0, 4] }]);
    expect(chords.map((chord) => voicing(chord, 60))).toEqual([[60, 64, 69]]);
  });

  it("merkt, wenn ein Takt nicht aufgeht oder ein Ton nicht stimmt", () => {
    expect(() => readMelody(["C5:1.5"], 2)).toThrow("Takt 1");
    expect(() => readMelody(["H5:2"], 2)).toThrow("Unbekannter Ton");
    expect(() => readMelody(["C5"], 2)).toThrow("Dauer fehlt");
    expect(() => readChords(["Cx:2"], 2)).toThrow("Unbekannter Akkord");
  });
});

describe("Lose Planke", () => {
  it("lässt im vorletzten Takt nur das Holz antworten, beide Male", () => {
    const draft = DRAFTS.find(({ id }) => id === "steg");
    if (!draft) throw new Error("Der Entwurf fehlt");
    const [left, right] = renderDraft(draft, RATE);
    const heard = left.map((value, index) => value + (right[index] ?? 0));
    const notes = timeline(draft);
    for (const last of [notes.length / 2 - 3, notes.length - 3]) {
      // Der letzte Pfiff vor der Lücke. Danach klopft es, und kein Ton des Akkords mischt sich ein.
      const gap = notes[last]?.until ?? 0;
      const [knock = 0, ...others] = [64, 57, 62, 66, 74, 76].map((pitch) => amount(heard, RATE, hertzOf(pitch + draft.shift), gap, gap + 0.3));
      expect(knock).toBeGreaterThan(Math.max(...others) * 3.7);
    }
  });
});

describe("Drei Entwürfe", () => {
  it("sind deutlich verschieden: Takt, Tonart und wie dicht die Töne kommen", () => {
    expect(DRAFTS).toHaveLength(3);
    expect(new Set(DRAFTS.map(({ beatsPerBar }) => beatsPerBar)).size).toBe(3);
    const lasts = DRAFTS.map((draft) => ((melodyOf(draft).at(-1)?.pitch ?? 0) + draft.shift) % 12);
    expect(new Set(lasts).size).toBe(3);
    const density = DRAFTS.map((draft) => (melodyOf(draft).length * draft.tempo) / (melodyOf(draft).at(-1)?.at ?? 1)).toSorted((a, b) => a - b);
    for (const [index, value] of density.slice(1).entries()) expect(value).toBeGreaterThan((density[index] ?? value) * 1.2);
  });

  it.each(DRAFTS)("$name lässt sich pfeifen: wenig Umfang, keine wilden Sprünge, Luft zum Atmen", (draft) => {
    const steps = melodyOf(draft);
    const pitches = steps.map(({ pitch }) => pitch);
    expect(Math.max(...pitches) - Math.min(...pitches)).toBeLessThanOrEqual(14);
    for (const [index, pitch] of pitches.slice(1).entries()) expect(Math.abs(pitch - (pitches[index] ?? pitch))).toBeLessThanOrEqual(9);
    let began = 0;
    for (const [index, step] of steps.entries()) {
      const next = steps[index + 1];
      if (next && next.at - (step.at + step.beats) < 0.01) continue;
      expect(((step.at + step.beats - began) * 60) / draft.tempo).toBeLessThan(6.5);
      began = next?.at ?? began;
    }
  });

  it.each(DRAFTS)("$name hat genau einen höchsten Ton und kommt mit seinem Anfang wieder", (draft) => {
    const pitches = melodyOf(draft).map(({ pitch }) => pitch);
    const top = Math.max(...pitches);
    expect(pitches.filter((pitch) => pitch === top)).toHaveLength(1);
    const text = `,${pitches.join(",")},`;
    expect(text.split(`,${pitches.slice(0, 3).join(",")},`).length - 1).toBeGreaterThanOrEqual(3);
  });

  it.each(DRAFTS)("$name hat unter jedem Melodieton einen Akkord", (draft) => {
    const chords = chordsOf(draft);
    for (const step of melodyOf(draft)) expect(chords.some(({ at, beats }) => at <= step.at && step.at < at + beats)).toBe(true);
  });

  it.each(DRAFTS)("$name dauert 30 bis 60 Sekunden, klingt aus und lässt die Melodie überall heraushören", (draft) => {
    const sides = renderDraft(draft, RATE);
    const seconds = sides[0].length / RATE;
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(60);
    expect(timeline(draft).at(-1)?.until).toBeLessThan(seconds - 2);
    for (const side of sides) {
      expect(side.subarray(-RATE * 0.2).every((value) => Math.abs(value) < 0.002)).toBe(true);
    }
    // Wer nur auf den stärksten Ton hört, soll in beiden Durchgängen die Melodie mitschreiben können.
    const heard = sides[0].map((value, index) => value + (sides[1][index] ?? 0));
    const notes = timeline(draft);
    const half = notes.length / 2;
    const isRight = notes.map(({ at, until, pitch }) => {
      const pitches = Array.from({ length: 36 }, (_, index) => 62 + index);
      const strength = pitches.map((step) => amount(heard, RATE, hertzOf(step), at, Math.max(until, at + 0.12)));
      const strongest = pitches[strength.indexOf(Math.max(...strength))] ?? 0;
      return (strongest - pitch) % 12 === 0;
    });
    // Am Ende steht der Bass auf dem Grundton. Seine Oktave zählt mit, kleine Lautsprecher schaffen nur die.
    const end = notes.at(-1);
    const home = (chordsOf(draft).at(-1)?.bass ?? 0) + draft.shift;
    const bass = [-1, 0, 1].map((step) => amount(heard, RATE, hertzOf(48 + ((home + step + 12) % 12)), end?.at ?? 0, end?.until ?? 1));
    expect(bass[1]).toBeGreaterThan(Math.max(bass[0] ?? 0, bass[2] ?? 0) * 2);
    for (const pass of [isRight.slice(0, half), isRight.slice(half)]) expect(pass.filter(Boolean).length / half).toBeGreaterThan(0.85);
  });
});
