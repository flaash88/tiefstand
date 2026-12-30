import { describe, expect, it } from "vitest";
import tiles from "../../content/kacheln.json";
import spielwerte from "../../content/spielwerte.json";
import { CUES } from "./lowering";
import { levelOf, materialOf, partsOf, renderPart, SOUND_NAMES, takesOf, type SoundName } from "./sounds";
import { createBand, noiseLoop, staticLoop, toLoop, type Samples } from "./synth";

const RATE = 44_100;

const rms = (samples: Samples, from = 0, to = samples.length) =>
  Math.sqrt(samples.subarray(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));

/** Anteil der Lautstärke in einem Band um diese Tonhöhe. */
function share(samples: Samples, frequency: number): number {
  const band = createBand(RATE, 1);
  return rms(samples.map((value) => band(value, frequency))) / rms(samples);
}

/** Alle Teile zu ihrer Zeit übereinander, wie im Spiel, nur ohne Abweichung. */
function whole(name: SoundName, take = 0): Samples {
  const parts = partsOf(name).map(({ at = 0, level }, part) => ({ from: Math.round(at * RATE), level, samples: renderPart(name, part, take, RATE) }));
  const mixed = new Float32Array(Math.max(...parts.map(({ from, samples }) => from + samples.length)));
  for (const { from, level, samples } of parts) for (const [index, value] of samples.entries()) mixed[from + index] = (mixed[from + index] ?? 0) + value * level;
  return mixed;
}
const energy = (samples: Samples) => samples.reduce((sum, value) => sum + value * value, 0);
const peakOf = (samples: Samples) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

describe("Klänge", () => {
  it.each(SOUND_NAMES)("%s ist ausgesteuert, sauber und klingt aus", (name) => {
    for (const [part, { level }] of partsOf(name).entries()) {
      expect(level).toBeGreaterThan(0);
      expect(level).toBeLessThanOrEqual(1);
      for (let take = 0; take < takesOf(name); take++) {
        const samples = renderPart(name, part, take, RATE);
        expect(samples.every(Number.isFinite)).toBe(true);
        expect(peakOf(samples)).toBeCloseTo(1, 5);
        // Weder am Anfang noch am Ende ein Sprung, den man als Knacken hört.
        expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.05);
        expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.002);
        // Zieht sich nicht hin und bricht nicht ab: Am Schluss ist fast nichts mehr da.
        expect(rms(samples, Math.floor(samples.length * 0.92))).toBeLessThan(rms(samples) * 0.25);
      }
    }
    expect(levelOf(name)).toBeGreaterThan(0);
    expect(levelOf(name)).toBeLessThanOrEqual(1);
  });

  it("wiederholt sich nicht, ist aber jedes Mal gleich gerechnet", () => {
    expect(renderPart("step-stone", 0, 0, RATE)).toEqual(renderPart("step-stone", 0, 0, RATE));
    for (const name of SOUND_NAMES.filter((sound) => takesOf(sound) > 1)) {
      for (const part of partsOf(name).keys()) expect(renderPart(name, part, 0, RATE), `${name}, Teil ${part}`).not.toEqual(renderPart(name, part, 1, RATE));
    }
    expect(() => renderPart("step-stone", 9, 0, RATE)).toThrow("keinen Teil 9");
  });

  it("Schritte, Schläge und Brechen haben Anschlag, Körper und Nachklang", () => {
    for (const name of SOUND_NAMES.filter((sound) => /^(step|hit|break)-/.test(sound))) {
      const parts = partsOf(name);
      expect(parts).toHaveLength(3);
      // Der Nachklang kommt zuletzt und ist der leiseste.
      const [strike, body, tail] = parts;
      expect(tail?.at ?? 0).toBeGreaterThan(Math.max(strike?.at ?? 0, body?.at ?? 0));
      expect(tail?.level ?? 1).toBeLessThan(Math.min(strike?.level ?? 0, body?.level ?? 0));
    }
  });

  it("jeder kurze Ton hat drei Teile", () => {
    /** Mit Absicht aus einem Guss: der Klick, nach dem Ruhe ist, das Herz, das nie aus dem Takt gerät, und Atem und Stimmen. */
    const single = new Set<SoundName>(["radio-off", "heart", "gasp", "faint", "wake", "gull", "gurgle", "slosh"]);
    const short = SOUND_NAMES.filter((name) => !single.has(name) && Math.max(...partsOf(name).map(({ at = 0, seconds }) => at + seconds)) < 1.5);
    expect(short).toContain("found");
    expect(short.filter((name) => partsOf(name).length !== 3)).toEqual([]);
  });

  it("nach dem einen Schlag ist fast nichts, bis der Fels ächzt", () => {
    const [gate, boom] = (["gate", "boom"] as const).map((name) => whole(name).map((value) => value * levelOf(name)));
    const at = (from: number, to: number) => Math.hypot(...[gate, boom].map((samples) => (samples && samples.length > from * RATE ? rms(samples, Math.floor(from * RATE), Math.min(samples.length, Math.floor(to * RATE))) : 0)));
    const strike = Math.max(at(0, 0.2), at(0.6, 0.8));
    const groan = CUES.flatMap(({ at: when }) => ("share" in when ? [when.share * spielwerte.water.loweringSeconds] : []))[0] ?? 0;
    for (let time = groan - 1.7; time < groan; time += 0.1) expect(at(time, time + 0.1)).toBeLessThan(strike * 0.1);
  });

  it("ein Schritt klingt nie wie Abbauen: leiser und weicher angesetzt", () => {
    /** Wie viel der lauteste Augenblick aus dem übrigen Klang herausragt. */
    const attackSeconds = (samples: Samples) => {
      const peak = peakOf(samples);
      return samples.findIndex((value) => Math.abs(value) > peak * 0.5) / RATE;
    };
    for (const material of ["stone", "coral", "wood", "plant"] as const) {
      const [step, hit] = [`step-${material}`, `hit-${material}`] as const;
      const loudness = (name: SoundName) => Math.sqrt(energy(whole(name))) * levelOf(name);
      expect(loudness(step)).toBeLessThan(loudness(hit) * 0.71);
      const average = (name: SoundName) => [0, 1, 2, 3, 4].reduce((sum, take) => sum + attackSeconds(renderPart(name, 0, take, RATE)), 0) / 5;
      expect(average(step)).toBeGreaterThan(average(hit));
    }
  });

  it("ein brechendes Feld ist lauter als ein Schlag, ein Schlag lauter als ein Schritt", () => {
    for (const material of ["stone", "coral", "wood", "plant"] as const) {
      expect(levelOf(`break-${material}`)).toBeGreaterThan(levelOf(`hit-${material}`));
      expect(levelOf(`hit-${material}`)).toBeGreaterThan(levelOf(`step-${material}`));
    }
  });

  it("mürber Kalk bricht satter als gewöhnlicher Stein: lauter, tiefer und mit langem Nachrieseln", () => {
    const [brittle, stone] = [whole("crumble"), whole("break-stone")];
    expect(peakOf(brittle) * levelOf("crumble")).toBeGreaterThan(peakOf(stone) * levelOf("break-stone"));
    expect(share(brittle, 60)).toBeGreaterThan(share(stone, 60) * 1.2);
    expect(brittle.length).toBeGreaterThan(1.5 * RATE);
  });

  it("Holz klingt dumpfer als Koralle", () => {
    expect(share(whole("hit-wood"), 400)).toBeGreaterThan(share(whole("hit-coral"), 400));
    expect(share(whole("hit-coral"), 3500)).toBeGreaterThan(share(whole("hit-wood"), 3500));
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
