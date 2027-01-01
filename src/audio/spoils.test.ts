import { describe, expect, it } from "vitest";
import { spoils as pictures } from "../art/boss/spoils";
import { TICKS_PER_SECOND, type GameEvent, type GameEventMap, type GameState } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { spoilsGame } from "../core/testSpoils";
import { TILT_FRAME } from "../engine/fight/spoilsLook";
import { rankOf } from "./crowd";
import { MOTIF } from "./music/boss";
import { DRAFTS, melodyOf } from "./music/drafts";
import { levelOf, partsOf, renderPart, takesOf, type SoundName } from "./sounds";
import { hertzOf } from "./music/score";
import { createSpoilEars } from "./spoils";
import { FLAT_AT, LATCH_AT, LESSON_SECONDS, LESSON_TONES, MEMENTO_TONES } from "./spoilSounds";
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
  let things: GameState["placed"] = [];
  const heard: { readonly name: string; readonly x: number; readonly y: number; readonly gain: number }[] = [];
  const everywhere: [string, unknown][] = [];
  const ears = createSpoilEars(
    { events, get state() { return { tick, placed: things } as GameState; } },
    (name, { x, y }, how) => heard.push({ name, x, y, gain: how?.gain ?? 1 }),
    (name, how) => everywhere.push([name, how?.direct]),
  );
  return {
    heard,
    everywhere,
    ears,
    emit: <K extends keyof GameEventMap>(name: K, payload: GameEventMap[K]) => events.emit({ name, payload } as GameEvent),
    lie: (placed: GameState["placed"]) => void (things = placed),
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

describe("Der Wanderstein", () => {
  const ROWS = [...Array.from({ length: 5 }, () => ".".repeat(30)), `${"#".repeat(16)}${".".repeat(14)}`, `${"#".repeat(16)}${".".repeat(14)}`, "#".repeat(30)];

  it("schlägt laut und hohl auf: lauter als ein Schlag auf Fels, aber nie lauter als eine Warnung", () => {
    for (let take = 0; take < takesOf("lure-strike"); take++) {
      const samples = whole("lure-strike", take);
      expect(loudest(samples)).toBeGreaterThan(loudest(whole("hit-stone")));
      expect(loudest(samples)).toBeLessThan(loudest(whole("warn-crab")) * 1.05);
      // Man taucht, und oben schlägt er auf: Auch das hört man.
      expect(loudest(wet(samples))).toBeGreaterThan(loudest(samples) * 0.55);
    }
  });

  it("mit der echten Simulation: Jeder Aufschlag klingt, wo er war, der Sturz lauter als der letzte Hüpfer", () => {
    const g = spoilsGame(ROWS, { x: 13, y: 4 });
    g.patch({ placed: [{ id: "s", kind: "lureStone", item: "stone", x: 15, y: 4, position: { x: 15.5, y: 5 }, velocity: { x: 0, y: 0 } }] });
    const { heard, emit, lie } = shelf();
    let count = 0;
    for (let i = 0; i < 5 * TICKS_PER_SECOND; i++) {
      g.step({ a: { moveX: 1 } });
      lie(g.state().placed);
      for (const struck of g.heard("lureStoneStruck").slice(count)) emit("lureStoneStruck", struck);
      count = g.heard("lureStoneStruck").length;
    }
    expect(heard.length).toBeGreaterThan(1);
    expect(heard).toHaveLength(count);
    expect(heard[0]?.y).toBeCloseTo(7, 3);
    expect(heard[0]?.gain).toBeGreaterThan(0.8);
    expect(heard[1]?.gain).toBeLessThan(heard[0]?.gain ?? 0);
    for (const { name, gain } of heard) {
      expect(name).toBe("lure-strike");
      expect(gain).toBeGreaterThanOrEqual(0.65);
      expect(gain).toBeLessThanOrEqual(1);
    }
  });
});

describe("Der Kipptritt", () => {
  it("der Schlag kommt mit dem Bild, in dem er einrastet, und hinauf ist Ruhe, wenn er flach liegt", () => {
    for (const fields of [1, 2, 3] as const) {
      const { latch, raise } = pictures.drawTiltStep(fields, fields * 0.7);
      expect(LATCH_AT).toBeCloseTo(latch * TILT_FRAME, 6);
      expect(FLAT_AT).toBeCloseTo((raise.length - 1) * TILT_FRAME, 6);
    }
    const start = (name: SoundName, part: number) => partsOf(name)[part]?.at ?? 0;
    expect(start("tilt-tip", 1)).toBe(LATCH_AT);
    expect(start("tilt-raise", 2)).toBe(FLAT_AT);
  });

  it("klemmt er, klingt es kürzer und dumpfer, als wenn er einrastet", () => {
    const [caught, stuck] = [whole("tilt-tip"), whole("tilt-stuck")];
    expect(stuck.length).toBeLessThan(caught.length * 0.6);
    expect(loudest(stuck)).toBeLessThan(loudest(caught));
    expect(strengthAt(stuck, 890)).toBeLessThan(strengthAt(caught, 890) * 0.3);
  });

  it("jedes Ereignis hat seinen Ton, dort wo der Steg hängt", () => {
    const { heard, emit } = shelf();
    const step = { player: "a", x: 6, y: 3, placed: "t" };
    emit("tiltStepTipped", step);
    emit("tiltStepStuck", step);
    emit("tiltStepRaised", step);
    expect(heard).toEqual(["tilt-tip", "tilt-stuck", "tilt-raise"].map((name) => ({ name, x: 6.5, y: 3.5, gain: 1 })));
  });
});

describe("Etwas gelernt", () => {
  it("klingt mit dem Anfang der Titelmelodie", () => {
    const title = DRAFTS.find(({ id }) => id === "abend");
    const notes = title ? melodyOf(title).slice(0, LESSON_TONES.length) : [];
    expect(notes).toHaveLength(4);
    for (const [i, { pitch, at }] of notes.entries()) {
      expect(LESSON_TONES[i]?.[0]).toBeCloseTo(hertzOf(pitch), 1);
      // Derselbe Rhythmus, nur rascher.
      expect((LESSON_TONES[i]?.[1] ?? 0) / LESSON_TONES[3][1]).toBeCloseTo((at - (notes[0]?.at ?? 0)) / ((notes[3]?.at ?? 1) - (notes[0]?.at ?? 0)), 2);
    }
  });

  it("alle hören es gleich, denn es gilt für alle", () => {
    const { heard, everywhere, emit } = shelf();
    emit("lessonLearned", { player: "b", boss: "shellback", option: "released" });
    expect(everywhere).toEqual([["lesson", "world"]]);
    expect(heard).toEqual([]);
  });

  it("das Stück dazu klingt erst nach der Melodie, ein Geschenk sonst sofort", () => {
    const { ears, emit, wait } = shelf();
    expect(ears.giftDelay()).toBe(0);
    emit("lessonLearned", { player: "b", boss: "shellback", option: "released" });
    expect(ears.giftDelay()).toBe(LESSON_SECONDS);
    expect(LESSON_SECONDS).toBeGreaterThan(LESSON_TONES[3][1] + 0.5);
    wait(0.1);
    expect(ears.giftDelay()).toBe(0);
  });
});
