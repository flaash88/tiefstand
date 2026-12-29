import { describe, expect, it, vi } from "vitest";
import { DRAFTS, melodyOf } from "./drafts";
import { MUSIC_RATE, PIECE_NAMES, PIECES, PLACES, renderMusic, stepsOf, TITLE_BARS, type RenderedMusic } from "./fragments";
import { amount } from "./listen";
import { hertzOf } from "./score";

vi.setConfig({ testTimeout: 30_000 });

const mono = ({ channels: [left, right] }: RenderedMusic) => (left && right ? left.map((value, index) => (value + (right[index] ?? 0)) / 2) : (left ?? new Float32Array()));
const loudest = (samples: Float32Array) => samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);

describe("Bruchstücke", () => {
  const whole = DRAFTS[0] ? melodyOf(DRAFTS[0]) : [];

  it("verraten nie die ganze Melodie, auch nicht alle zusammen und nicht am Startbildschirm", () => {
    const bars = new Set([...PIECE_NAMES.map((name) => PIECES[name]), TITLE_BARS].flatMap(([first, count]) => Array.from({ length: count }, (_, index) => first + index)));
    expect(Math.max(...bars)).toBeLessThan(8);
    expect(stepsOf(TITLE_BARS).length).toBeLessThanOrEqual(whole.length / 2);
    // Der höchste Ton und der eine fremde bleiben für später.
    const heard = stepsOf(TITLE_BARS).map(({ pitch }) => pitch);
    expect(Math.max(...heard)).toBeLessThan(Math.max(...whole.map(({ pitch }) => pitch)));
    expect(heard).not.toContain(75);
  });

  it.each(PIECE_NAMES)("„%s“ hat vier Töne", (piece) => {
    expect(stepsOf(PIECES[piece])).toHaveLength(4);
  });

  it.each(PLACES)("%s: die Töne sind herauszuhören, nichts knackt, und es klingt aus", (place) => {
    const music = renderMusic(place, "call");
    const samples = mono(music);
    expect(samples.length / MUSIC_RATE).toBeLessThan(11);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(loudest(samples.subarray(0, 40))).toBeLessThan(0.05);
    expect(loudest(samples.subarray(-MUSIC_RATE * 0.1))).toBeLessThan(0.01);
    // Der Reihe nach: Jeder Ton ist einmal der stärkste, und zwar in der richtigen Reihenfolge.
    const wanted = stepsOf(PIECES.call).map(({ pitch }) => pitch % 12);
    const heard: number[] = [];
    for (let at = 0; at + 0.16 < samples.length / MUSIC_RATE; at += 0.08) {
      const strength = Array.from({ length: 34 }, (_, index) => amount(samples, MUSIC_RATE, hertzOf(66 + index), at, at + 0.16));
      const most = Math.max(...strength);
      if (most > 0.004) heard.push((66 + strength.indexOf(most)) % 12);
    }
    let found = 0;
    for (const tone of heard) if (tone === wanted[found]) found++;
    expect(found).toBe(wanted.length);
  });

  it.each(PLACES)("%s: jedes Stück bleibt kurz", (place) => {
    for (const piece of ["answer", "home"] as const) {
      const samples = mono(renderMusic(place, piece));
      expect(samples.length / MUSIC_RATE).toBeLessThan(11);
      expect(loudest(samples)).toBeGreaterThan(0.3);
    }
  });

  it("am Startbildschirm endet es nach der Hälfte und klingt aus", () => {
    const samples = mono(renderMusic("title", "title"));
    expect(samples.length / MUSIC_RATE).toBeLessThan(21);
    expect(loudest(samples)).toBeGreaterThan(0.3);
    expect(loudest(samples.subarray(-MUSIC_RATE * 0.1))).toBeLessThan(0.01);
  });

  it("nass schwebt, trocken hat Lücken", () => {
    // Anteil der Zeit, in der etwas klingt.
    const sounding = (music: RenderedMusic) => {
      const samples = mono(music);
      const peak = loudest(samples);
      const size = MUSIC_RATE / 20;
      const windows = Array.from({ length: Math.floor(samples.length / size) }, (_, index) => loudest(samples.subarray(index * size, (index + 1) * size)) > peak * 0.06);
      return windows.filter(Boolean).length / 20;
    };
    expect(sounding(renderMusic("water", "answer"))).toBeGreaterThan(2 * sounding(renderMusic("land", "answer")));
  });
});
