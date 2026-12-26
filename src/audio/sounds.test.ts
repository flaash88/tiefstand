import { describe, expect, it } from "vitest";
import tiles from "../../content/kacheln.json";
import { levelOf, materialOf, renderSound, SOUND_NAMES, takesOf } from "./sounds";
import { createBand, noiseLoop, staticLoop, toLoop, type Samples } from "./synth";

const RATE = 44_100;

const rms = (samples: Samples, from = 0, to = samples.length) =>
  Math.sqrt(samples.subarray(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));

/** Anteil der Lautstärke in einem Band um diese Tonhöhe. */
function share(samples: Samples, frequency: number): number {
  const band = createBand(RATE, 1);
  return rms(samples.map((value) => band(value, frequency))) / rms(samples);
}

describe("Klänge", () => {
  it.each(SOUND_NAMES)("%s ist ausgesteuert, sauber und klingt aus", (name) => {
    for (let take = 0; take < takesOf(name); take++) {
      const samples = renderSound(name, take, RATE);
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0)).toBeCloseTo(1, 5);
      // Weder am Anfang noch am Ende ein Sprung, den man als Knacken hört.
      expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.02);
      expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.002);
      // Zieht sich nicht hin und bricht nicht ab: Am Schluss ist fast nichts mehr da.
      expect(rms(samples, Math.floor(samples.length * 0.92))).toBeLessThan(rms(samples) * 0.25);
    }
    expect(levelOf(name)).toBeGreaterThan(0);
    expect(levelOf(name)).toBeLessThanOrEqual(1);
  });

  it("wiederholt sich nicht, ist aber jedes Mal gleich gerechnet", () => {
    expect(renderSound("step-stone", 0, RATE)).toEqual(renderSound("step-stone", 0, RATE));
    expect(renderSound("step-stone", 0, RATE)).not.toEqual(renderSound("step-stone", 1, RATE));
  });

  it("ein brechendes Feld ist lauter als ein Schlag, ein Schlag lauter als ein Schritt", () => {
    for (const material of ["stone", "coral", "wood", "plant"] as const) {
      expect(levelOf(`break-${material}`)).toBeGreaterThan(levelOf(`hit-${material}`));
      expect(levelOf(`hit-${material}`)).toBeGreaterThan(levelOf(`step-${material}`));
    }
  });

  it("Holz klingt dumpfer als Koralle", () => {
    expect(share(renderSound("hit-wood", 0, RATE), 400)).toBeGreaterThan(share(renderSound("hit-coral", 0, RATE), 400));
    expect(share(renderSound("hit-coral", 0, RATE), 3500)).toBeGreaterThan(share(renderSound("hit-wood", 0, RATE), 3500));
  });

  it("jede Kachel, die nicht nach Stein klingen soll, ist zugeordnet", () => {
    const soft = tiles.tiles.filter(({ solid, climbable }) => !solid || climbable).map(({ id }) => materialOf(id));
    expect(soft).not.toContain("stone");
    expect(materialOf("harbor-deck")).toBe("wood");
    expect(materialOf("rock")).toBe("stone");
    expect(materialOf("noch-nie-gesehen")).toBe("stone");
  });
});

describe("Dauerklänge", () => {
  const loops = {
    soft: noiseLoop("soft", 2, RATE, 1),
    deep: noiseLoop("deep", 2, RATE, 1),
    funk: staticLoop(2, RATE, 1),
  };

  it.each(Object.entries(loops))("%s bleibt an der Naht gleich laut", (_name, samples) => {
    let largest = 0;
    for (let index = 1; index < samples.length; index++) largest = Math.max(largest, Math.abs((samples[index] ?? 0) - (samples[index - 1] ?? 0)));
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(Math.abs((samples[0] ?? 0) - (samples.at(-1) ?? 0))).toBeLessThanOrEqual(largest);
    // Auch die Lautstärke springt an der Naht nicht.
    const tenth = RATE / 10;
    expect(rms(samples, 0, tenth) / rms(samples)).toBeGreaterThan(0.4);
    expect(rms(samples, 0, tenth) / rms(samples)).toBeLessThan(2.2);
  });

  it("der Anfang blendet in das über, was nach dem Ende käme", () => {
    let count = 0;
    const samples = toLoop(1000, 100, () => count++);
    expect((samples[0] ?? 0) / (samples[999] ?? 1)).toBeCloseTo(1000 / 999, 5);
  });

  it("Funk hat keine Tiefen, Brandung fast nur", () => {
    expect(share(loops.funk, 100)).toBeLessThan(0.15);
    expect(share(loops.deep, 100)).toBeGreaterThan(0.3);
  });
});
