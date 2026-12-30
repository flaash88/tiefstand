import { describe, expect, it } from "vitest";
import type { Stage } from "../stage";
import { BAR_SECONDS, MUSIC_RATE } from "./fragments";
import { createRhythm, LAYERS, PHRASE_SECONDS, PHRASES, renderRhythm, RHYTHM_LEVELS, type Layer } from "./rhythm";

const FAR = { isThreatened: false, isUrgent: false };
const NEAR = { isThreatened: true, isUrgent: false };
const CLOSE = { isThreatened: true, isUrgent: true };

function setup() {
  let clock = 10;
  const played: { readonly layer: Layer; readonly phrase: number; readonly at: number; gain: number; stoppedAt: number | null }[] = [];
  const names = new Map<unknown, { readonly layer: Layer; readonly phrase: number }>();
  const stage = {
    now: () => clock,
    music({ channels }, { gain, at = 0 }) {
      const entry = { ...(names.get(channels) ?? { layer: "wood", phrase: -1 }), at, gain, stoppedAt: null as number | null };
      played.push(entry);
      return { move: (next) => void (entry.gain = next), stop: () => void (entry.stoppedAt = clock) };
    },
  } as Pick<Stage, "music" | "now">;
  const rhythm = createRhythm(stage);
  for (const phrase of PHRASES) {
    for (const layer of LAYERS) {
      const channels = [new Float32Array(1)];
      names.set(channels, { layer, phrase });
      rhythm.add({ layer, phrase, channels });
    }
  }
  const pass = (seconds: number, threat = NEAR, mayPlay = true, beat: number | null = null) => {
    for (let time = 0; time < seconds - 0.001; time += 0.1) {
      clock += 0.1;
      rhythm.update(0.1, threat, mayPlay, beat);
    }
  };
  return { rhythm, played, pass, now: () => clock };
}

describe("Rhythmus im Kampf", () => {
  it.each(LAYERS.flatMap((layer) => PHRASES.map((phrase) => [layer, phrase] as const)))("%s, Satz %i: sauber ausgesteuert, und am Ende ist es still", (layer, phrase) => {
    const { channels } = renderRhythm(layer, phrase);
    expect(channels).toHaveLength(2);
    for (const samples of channels) {
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0)).toBeLessThanOrEqual(0.9);
      expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.002);
    }
  });

  it("das Fass schlägt auf die Eins, das Holz lässt sie ihm", () => {
    const loudness = (layer: Layer, from: number, to: number) => Math.sqrt((renderRhythm(layer, 0).channels[0]?.subarray(from * MUSIC_RATE, to * MUSIC_RATE) ?? new Float32Array(1)).reduce((sum, value) => sum + value * value, 0));
    expect(loudness("barrel", 0, 0.1)).toBeGreaterThan(loudness("barrel", BAR_SECONDS - 0.15, BAR_SECONDS - 0.05) * 3);
    expect(loudness("wood", 0, 0.2)).toBeLessThan(loudness("wood", BAR_SECONDS / 3, BAR_SECONDS / 3 + 0.2) * 0.05);
  });

  it("schweigt, solange niemand da ist, und meldet sich nicht bei jedem, der nur kurz herschaut", () => {
    const { played, pass } = setup();
    pass(20, FAR);
    pass(0.3);
    pass(5, FAR);
    expect(played).toHaveLength(0);
  });

  it("Satz reiht sich ohne Lücke an Satz, abwechselnd", () => {
    const { played, pass } = setup();
    pass(PHRASE_SECONDS * 3.5);
    const barrels = played.filter(({ layer }) => layer === "barrel");
    expect(barrels.map(({ phrase }) => phrase)).toEqual([0, 1, 0, 1]);
    for (const [index, { at }] of barrels.slice(1).entries()) expect(at - (barrels[index]?.at ?? 0)).toBeCloseTo(PHRASE_SECONDS, 9);
    // Beide Hände schlagen im selben Augenblick los, und keiner zu spät.
    for (const { at, phrase } of barrels) expect(played.some((other) => other.layer === "wood" && other.phrase === phrase && other.at === at)).toBe(true);
  });

  it("das Holz kommt erst, wenn es ernst wird, und geht wieder", () => {
    const { played, pass } = setup();
    const wood = () => played.findLast(({ layer }) => layer === "wood")?.gain;
    pass(2);
    expect(wood()).toBe(0);
    pass(0.5, CLOSE);
    expect(wood()).toBe(RHYTHM_LEVELS.wood);
    pass(3);
    expect(wood()).toBe(RHYTHM_LEVELS.wood);
    pass(3);
    expect(wood()).toBe(0);
  });

  it("überdauert kurze Deckung und verklingt danach", () => {
    const { rhythm, played, pass } = setup();
    pass(3);
    pass(2, FAR);
    pass(1);
    expect(played.every(({ stoppedAt }) => stoppedAt === null)).toBe(true);
    pass(5, FAR);
    expect(rhythm.isPlaying).toBe(false);
    // Der erste Satz war da schon von selbst zu Ende.
    expect(played.slice(LAYERS.length).every(({ stoppedAt }) => stoppedAt !== null)).toBe(true);
  });

  it("macht der Stille Platz und setzt danach neu ein", () => {
    const { played, pass } = setup();
    pass(3);
    const count = played.length;
    pass(10, NEAR, false);
    expect(played).toHaveLength(count);
    expect(played.every(({ stoppedAt }) => stoppedAt !== null)).toBe(true);
    pass(1);
    expect(played.length).toBeGreaterThan(count);
  });

  it("läuft schon Musik, trifft er ihre Eins", () => {
    const { played, pass, now } = setup();
    const beat = now() + 0.37;
    pass(2.5, NEAR, true, beat);
    const bars = ((played[0]?.at ?? NaN) - beat) / BAR_SECONDS;
    expect(bars).toBeCloseTo(Math.round(bars), 6);
  });
});
