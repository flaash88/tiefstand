import { describe, expect, it } from "vitest";
import { createRandom } from "../synth";
import { glass, harmonium, piano, strings, whistle, wood, type Instrument } from "./instruments";
import { amount } from "./listen";
import { mixDown } from "./mix";

const RATE = 44_100;
const INSTRUMENTS: Readonly<Record<string, Instrument>> = { piano, strings, harmonium, glass, wood, whistle };

const play = (instrument: Instrument, hertz: number, seconds = 0.8, gain = 0.8) => {
  const samples = new Float32Array(Math.round((seconds + 0.6) * RATE));
  instrument({ samples, rate: RATE, random: createRandom(4) }, [{ at: 0, seconds, hertz, gain }]);
  return samples;
};

/** Um wie viele Hundertstel eines Halbtons liegt der Ton daneben? */
function offBy(samples: Float32Array, hertz: number, from: number, to: number): number {
  let [best, most] = [0, 0];
  for (let cents = -60; cents <= 60; cents += 2) {
    const found = amount(samples, RATE, hertz * 2 ** (cents / 1200), from, to);
    if (found > most) [best, most] = [cents, found];
  }
  return best;
}

describe.each(Object.entries(INSTRUMENTS))("%s", (name, instrument) => {
  it.each([220, 440, 880])("trifft %i Hertz", (hertz) => {
    const isShort = name === "wood";
    const off = offBy(play(instrument, hertz), hertz, isShort ? 0 : 0.1, isShort ? 0.35 : 0.75);
    // Verstimmt darf es sein, falsch nicht.
    expect(Math.abs(off)).toBeLessThanOrEqual(12);
  });

  it("knackt nicht und verklingt", () => {
    const samples = play(instrument, 523);
    expect(samples.every(Number.isFinite)).toBe(true);
    const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    // Kein Anschlag springt von einem Wert zum nächsten aus der Stille.
    expect(samples.subarray(0, 12).reduce((most, value) => Math.max(most, Math.abs(value)), 0)).toBeLessThan(peak * 0.2);
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThan(2);
    const rest = name === "glass" ? 0.03 : 0.05;
    expect(samples.subarray(-400).reduce((most, value) => Math.max(most, Math.abs(value)), 0)).toBeLessThan(peak * rest);
  });

  it("spielt leiser, wenn man leiser spielt", () => {
    const loud = play(instrument, 440, 0.8, 0.9).reduce((sum, value) => sum + value * value, 0);
    const soft = play(instrument, 440, 0.8, 0.3).reduce((sum, value) => sum + value * value, 0);
    expect(soft).toBeLessThan(loud * 0.4);
  });
});

describe("Klavier", () => {
  it("verstummt, sobald der Filz zurückfällt", () => {
    const samples = play(piano, 262);
    const loudest = (from: number, to: number) => samples.subarray(from * RATE, to * RATE).reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    expect(loudest(0.95, 1)).toBeLessThan(loudest(0.74, 0.79) * 0.1);
  });
});

describe("Pfeifen", () => {
  it("bindet Töne ohne Knacks, auch wenn sie zwischen zwei Werten beginnen", () => {
    const samples = new Float32Array(RATE * 5);
    const starts = Array.from({ length: 24 }, (_, index) => 0.1 + index * 0.18137);
    whistle({ samples, rate: RATE, random: createRandom(2) }, starts.map((at, index) => ({ at, seconds: 0.18137, hertz: index % 2 === 0 ? 990 : 1320, gain: 0.7 })));
    // Ein Loch oder ein doppelter Wert an der Naht steht als Zacke heraus.
    const bend = samples.subarray(1, -1).reduce((most, value, index) => Math.max(most, Math.abs((samples[index] ?? 0) - 2 * value + (samples[index + 2] ?? 0))), 0);
    expect(bend).toBeLessThan(0.12);
  });
});

describe("Mischung", () => {
  const tone = () => {
    const samples = new Float32Array(RATE * 3);
    wood({ samples, rate: RATE, random: createRandom(1) }, [{ at: 0.1, seconds: 0.2, hertz: 440, gain: 0.8 }]);
    return samples;
  };
  const energy = (samples: Float32Array, from = 0) => samples.subarray(from * RATE).reduce((sum, value) => sum + value * value, 0);

  it("stellt eine Spur dorthin, wo sie hingehört", () => {
    const [left, right] = mixDown([{ samples: tone(), gain: 1, pan: 0.6, room: 0 }], RATE, 1);
    expect(energy(right)).toBeGreaterThan(energy(left) * 4);
  });

  it("lässt nur nachklingen, was im Raum steht", () => {
    const [near] = mixDown([{ samples: tone(), gain: 1, pan: 0, room: 0 }], RATE, 2);
    const [far] = mixDown([{ samples: tone(), gain: 1, pan: 0, room: 0.6 }], RATE, 2);
    expect(energy(near, 1)).toBeLessThan(energy(near) * 1e-6);
    expect(energy(far, 1)).toBeGreaterThan(energy(far) * 1e-4);
  });

  it("füllt den Raum auf beiden Seiten, übersteuert nicht und endet still", () => {
    const samples = new Float32Array(RATE * 4);
    glass({ samples, rate: RATE, random: createRandom(1) }, [{ at: 0.1, seconds: 0.5, hertz: 660, gain: 0.8 }]);
    for (const side of mixDown([{ samples, gain: 1, pan: -0.3, room: 0.6 }], RATE, 2)) {
      expect(side.every((value) => Number.isFinite(value) && Math.abs(value) <= 0.9)).toBe(true);
      expect(side.some((value) => Math.abs(value) > 0.3)).toBe(true);
      expect(Math.abs(side.at(-1) ?? 1)).toBeLessThan(0.001);
    }
  });
});
