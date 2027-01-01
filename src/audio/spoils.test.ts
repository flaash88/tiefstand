import { describe, expect, it } from "vitest";
import { TICKS_PER_SECOND, type GameEvent, type GameState } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { spoilsGame } from "../core/testSpoils";
import { rankOf } from "./crowd";
import { MOTIF } from "./music/boss";
import { levelOf, partsOf, renderPart, takesOf, type SoundName } from "./sounds";
import { createSpoilEars } from "./spoils";
import { MEMENTO_TONES } from "./spoilSounds";
import { createBand, type Samples } from "./synth";

const RATE = 44_100;
/** Ab hier verschluckt das Wasser alles, siehe `MUFFLED` in stage.ts. */
const MUFFLED = 620;

/** Der ganze Klang, so laut wie im Spiel. */
function whole(name: SoundName, take = 0): Samples {
  const parts = partsOf(name).map(({ at = 0, level }, part) => ({ from: Math.round(at * RATE), level, samples: renderPart(name, part, take, RATE) }));
  const mixed = new Float32Array(Math.max(...parts.map(({ from, samples }) => from + samples.length)));
  for (const { from, level, samples } of parts) for (const [i, value] of samples.entries()) mixed[from + i] = (mixed[from + i] ?? 0) + value * level * levelOf(name);
  return mixed;
}
/** Zweimal sanft abgeschnitten, ungefähr wie unter Wasser. */
function wet(samples: Samples): Samples {
  const step = 1 - Math.exp((-2 * Math.PI * MUFFLED) / RATE);
  let [once, twice] = [0, 0];
  return samples.map((value) => (twice += step * ((once += step * (value - once)) - twice)));
}
/** Die lauteste Zehntelsekunde. */
function loudest(samples: Samples): number {
  const size = RATE / 10;
  let most = 0;
  for (let from = 0; from + size <= samples.length; from += size / 4) most = Math.max(most, Math.sqrt(samples.subarray(from, from + size).reduce((sum, value) => sum + value * value, 0) / size));
  return most;
}
const strengthAt = (samples: Samples, hertz: number) => {
  const band = createBand(RATE, 30);
  return Math.sqrt(samples.reduce((sum, value) => sum + band(value, hertz) ** 2, 0));
};

function shelf() {
  const events = createEventBus();
  let tick = 500;
  const heard: { readonly name: string; readonly x: number; readonly y: number; readonly gain: number }[] = [];
  const ears = createSpoilEars({ events, get state() { return { tick } as GameState; } }, (name, { x, y }, how) => heard.push({ name, x, y, gain: how?.gain ?? 1 }));
  return {
    heard,
    ears,
    ring: (placed = "m", x = 8) => events.emit({ name: "mementoRung", payload: { player: "a", x, y: 4, placed, from: 1 } } as GameEvent),
    wait: (seconds: number) => void (tick += Math.round(seconds * TICKS_PER_SECOND)),
  };
}

describe("Ein Andenken klingt", () => {
  it("drei Platten spielen den Anfang seines Motivs, der letzte Ton bleibt offen", () => {
    const steps = MEMENTO_TONES.map((hertz) => Math.round(12 * Math.log2(hertz / MEMENTO_TONES[0])));
    expect(steps).toEqual(MOTIF.home.slice(0, 3));
    expect(steps).toEqual(MOTIF.fight.slice(0, 3));
    for (let take = 0; take < takesOf("memento-ring"); take++) {
      for (const [part, hertz] of MEMENTO_TONES.entries()) {
        const samples = renderPart("memento-ring", part, take, RATE);
        for (const other of MEMENTO_TONES.filter((tone) => tone !== hertz)) expect(strengthAt(samples, hertz)).toBeGreaterThan(strengthAt(samples, other) * 2);
      }
    }
  });

  it("keine Fassung ist nur ein Klacken: Jede Platte hat jedes Mal ihren Ton", () => {
    for (const [part, hertz] of MEMENTO_TONES.entries()) {
      const tones = Array.from({ length: takesOf("memento-ring") }, (_, take) => strengthAt(renderPart("memento-ring", part, take, RATE), hertz));
      expect(Math.min(...tones)).toBeGreaterThan(Math.max(...tones) * 0.7);
    }
  });

  it("ist kurz und leise: nicht lauter als ein Schritt auf Holz, und jede Warnung geht vor", () => {
    for (let take = 0; take < takesOf("memento-ring"); take++) {
      const samples = whole("memento-ring", take);
      expect(samples.length / RATE).toBeLessThan(1.3);
      expect(loudest(samples)).toBeLessThan(loudest(whole("step-wood")));
      expect(loudest(samples)).toBeLessThan(loudest(whole("warn-crab")) * 0.6);
    }
    expect(rankOf("memento-ring")).toBe("world");
  });

  it("geht im Wasser kaum unter", () => {
    for (let take = 0; take < takesOf("memento-ring"); take++) {
      const samples = whole("memento-ring", take);
      expect(loudest(wet(samples))).toBeGreaterThan(loudest(samples) * 0.55);
    }
    // Zum Vergleich ein Tropfen, von dem nichts übrig bleibt.
    expect(loudest(wet(whole("drip")))).toBeLessThan(loudest(whole("drip")) * 0.4);
  });

  it("klingt, wo es steht, und wer gleich wiederkommt, hört es jedes Mal leiser", () => {
    const { heard, ring, wait } = shelf();
    for (let i = 0; i < 6; i++) {
      ring();
      wait(1.5);
    }
    expect(heard[0]).toEqual({ name: "memento-ring", x: 8.5, y: 4.5, gain: 1 });
    const gains = heard.map(({ gain }) => gain);
    expect(gains).toHaveLength(6);
    for (const [i, gain] of gains.slice(0, 3).entries()) expect(gains[i + 1]).toBeLessThan(gain);
    // Ein Hauch bleibt immer, sonst sähe man die Platten schwingen und hörte nichts.
    expect(Math.min(...gains)).toBe(0.3);
    wait(20);
    ring();
    expect(heard.at(-1)?.gain).toBe(1);
  });

  it("solange es noch klingt, kommt kein zweiter Anschlag darüber, ein anderes daneben darf", () => {
    const { heard, ring, wait } = shelf();
    ring();
    wait(0.3);
    ring();
    ring("n", 12);
    expect(heard.map(({ x, gain }) => [x, gain])).toEqual([[8.5, 1], [12.5, 1]]);
    wait(0.7);
    ring();
    expect(heard).toHaveLength(3);
  });

  it("mit der echten Simulation: einmal beim Vorbeigehen, und wer stehen bleibt, hört nichts weiter", () => {
    const g = spoilsGame([...Array.from({ length: 5 }, () => ".".repeat(30)), "#".repeat(30)], { x: 5, y: 4 });
    g.patch({ placed: [{ id: "m", kind: "memento", item: "keepsake", x: 8, y: 4 }] });
    const { heard, ring } = shelf();
    g.runUntil(() => g.player().position.x > 8, { a: { moveX: 1 } });
    g.run(3);
    for (const { placed, x } of g.heard("mementoRung")) ring(placed, x);
    expect(heard).toEqual([{ name: "memento-ring", x: 8.5, y: 4.5, gain: 1 }]);
  });

  it("hört auf, wenn das Spiel endet", () => {
    const { heard, ears, ring } = shelf();
    ears.destroy();
    ring();
    expect(heard).toEqual([]);
  });
});
