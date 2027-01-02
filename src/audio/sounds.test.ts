import { describe, expect, it } from "vitest";
import species from "../../content/gegner.json";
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

  it("Kalkspat klingt gläsern: höher als Fels, und er singt länger nach", () => {
    expect(materialOf("calcite-vein")).toBe("crystal");
    expect(materialOf("cave-stone")).toBe("stone");
    for (const act of ["hit", "break"] as const) {
      const [spar, stone, coral] = (["crystal", "stone", "coral"] as const).map((material) => whole(`${act}-${material}`)) as [Samples, Samples, Samples];
      expect(share(spar, 1600), `${act}-crystal`).toBeGreaterThan(share(stone, 1600) * 1.15);
      expect(share(spar, 400), `${act}-crystal`).toBeLessThan(share(stone, 400) * 0.85);
      const ringing = (samples: Samples) => energy(samples.subarray(Math.round(0.1 * RATE))) / energy(samples);
      expect(ringing(spar), `${act}-crystal`).toBeGreaterThan(Math.max(ringing(stone), ringing(coral)) * 1.25);
    }
  });

  it("Blech scheppert: heller als Holz, aber kürzer als Kalkspat", () => {
    expect(["wood", "metal", "cloth"].map((what) => materialOf(`flotsam-${what}`))).toEqual(["wood", "metal", "plant"]);
    for (const act of ["hit", "break"] as const) {
      const [tin, wood, spar] = (["metal", "wood", "crystal"] as const).map((material) => whole(`${act}-${material}`)) as [Samples, Samples, Samples];
      expect(share(tin, 400), `${act}-metal`).toBeLessThan(share(wood, 400) * 0.85);
      const ringing = (samples: Samples) => energy(samples.subarray(Math.round(0.1 * RATE))) / energy(samples);
      expect(ringing(tin), `${act}-metal`).toBeLessThan(ringing(spar));
    }
  });

  describe("Kampf", () => {
    const loudness = (name: SoundName) => Math.sqrt(energy(whole(name)));
    /** Was zugleich klingt, addiert sich nach Leistung. */
    const together = (...parts: readonly (readonly [SoundName, number])[]) => Math.hypot(...parts.map(([name, gain]) => loudness(name) * levelOf(name) * gain));
    const WARNINGS = [
      ["warn-crab", "salt-crab"],
      ["warn-star", "spitting-star"],
      ["warn-urchin", "lime-urchin"],
    ] as const;
    const announceSeconds = (id: string) => species.species.find((entry) => entry.id === id)?.attack.announceSeconds ?? NaN;

    it.each(WARNINGS)("%s ist fast ganz vorbei, wenn der Angriff kommt, und beginnt sofort", (name, id) => {
      const samples = whole(name);
      const until = Math.round(announceSeconds(id) * RATE);
      expect(energy(samples.subarray(0, until))).toBeGreaterThan(energy(samples) * 0.97);
      // Man hört sie im selben Augenblick, in dem sich die Haltung ändert.
      expect(peakOf(samples.subarray(0, 0.06 * RATE))).toBeGreaterThan(peakOf(samples) * 0.25);
    });

    it("die drei Ankündigungen liegen in verschiedenen Lagen", () => {
      const middle = (name: SoundName) => {
        const bands = [120, 240, 480, 960, 1920, 3840];
        const shares = bands.map((hertz) => share(whole(name), hertz) ** 2);
        return shares.reduce((sum, value, index) => sum + value * index, 0) / shares.reduce((sum, value) => sum + value, 0);
      };
      const [crab, star, urchin] = WARNINGS.map(([name]) => middle(name)) as [number, number, number];
      expect(crab).toBeGreaterThan(star + 1);
      expect(Math.abs(crab - urchin)).toBeGreaterThan(0.4);
      expect(Math.abs(star - urchin)).toBeGreaterThan(0.4);
    });

    it("eine Warnung ist lauter als Beine, Stacheln und jedes Ausholen", () => {
      for (const [warning] of WARNINGS) {
        for (const other of ["scuttle", "roll", "raise-hook", "raise-hammer", "raise-harpoon", "raise-oar", "guard-oar", "strain"] as const) {
          expect(together([warning, 1]), `${warning} gegen ${other}`).toBeGreaterThan(together([other, 1]));
        }
      }
    });

    it("auf der Kruste bleibt vom Treffer hörbar weniger, und er klingt nicht nach", () => {
      for (const bite of ["bite-hook", "bite-hammer", "bite-harpoon", "bite-oar"] as const) {
        expect(together([bite, 0.7], ["blow-crust", 1])).toBeLessThan(together([bite, 1], ["blow-shell", 1]) * 0.85);
      }
      // Anteil, der nach einer Zehntelsekunde noch kommt.
      const late = (name: SoundName) => energy(whole(name).subarray(0.1 * RATE)) / energy(whole(name));
      expect(late("blow-crust")).toBeLessThan(late("blow-shell"));
      expect(late("blow-crust")).toBeLessThan(late("blow-soft"));
    });

    it("Abfangen ist der kräftigste Klang, den eine Waffe macht, und singt länger nach als jeder Treffer", () => {
      for (const bite of ["bite-hook", "bite-hammer", "bite-harpoon", "bite-oar"] as const) {
        expect(together(["caught-oar", 1])).toBeGreaterThan(together([bite, 1]) * 1.2);
        expect(whole("caught-oar").length).toBeGreaterThan(whole(bite).length);
      }
      // Quer stellen und Abfangen verwechselt niemand: Das eine setzt nur auf.
      expect(together(["caught-oar", 1])).toBeGreaterThan(together(["guard-oar", 1]) * 2);
    });

    it("das Ruderblatt ist Holz: tiefer als der Haken, heller als der Hammer", () => {
      const low = (name: SoundName) => share(whole(name), 300) / share(whole(name), 2400);
      expect(low("bite-oar")).toBeGreaterThan(low("bite-hook"));
      expect(share(whole("bite-oar"), 1200)).toBeGreaterThan(share(whole("bite-hammer"), 1200));
    });

    describe("vier Treffer, die man blind auseinanderhält", () => {
      /** So legt `fight.ts` sie übereinander: Klang, Lautstärke, Tonhöhe. */
      type Layer = readonly [SoundName, number, number];
      const mix = (...layers: readonly Layer[]): Samples => {
        const mixed = new Float32Array(1.6 * RATE);
        for (const [name, gain, pitch] of layers) {
          const samples = whole(name);
          for (let i = 0; i < Math.min(mixed.length, samples.length / pitch); i++) mixed[i] = (mixed[i] ?? 0) + (samples[Math.floor(i * pitch)] ?? 0) * levelOf(name) * gain;
        }
        return mixed;
      };
      const crust = mix(["bite-hook", 0.2, 0.6], ["blow-crust", 1.3, 0.75], ["salt-dust", 1, 1]);
      const soft = mix(["bite-hook", 1, 1], ["blow-soft", 1, 1]);
      const shell = mix(["bite-hook", 1, 1], ["blow-shell", 1, 1], ["blow-soft", 0.75, 1]);
      const heavy = mix(["bite-hook", 1.25, 0.84], ["blow-shell", 1.25, 0.84], ["blow-soft", 0.94, 0.84], ["heavy-blow", 1, 1]);
      const broken = mix(["crust-broken", 1, 1], ["crust-burst", 1, 1]);
      /** Anteil der Energie über dieser Tonhöhe. Zweimal gefiltert, sonst mogeln sich die Bässe mit hinein. */
      const above = (samples: Samples, hertz: number) => {
        const step = 1 - Math.exp((-2 * Math.PI * hertz) / RATE);
        const pass = (input: Samples): Samples => {
          let low = 0;
          return input.map((value) => value - (low += step * (value - low)));
        };
        return energy(pass(pass(samples))) / energy(samples);
      };

      it("die Kruste ist dumpf und rieselt nach, das freie Tier ist lauter", () => {
        expect(above(crust, 1000)).toBeLessThan(above(shell, 1000));
        expect(above(crust, 1000) * energy(crust)).toBeLessThan(above(shell, 1000) * energy(shell) * 0.4);
        for (const free of [soft, shell]) expect(energy(free)).toBeGreaterThan(energy(crust) * 2);
        const late = (samples: Samples) => energy(samples.subarray(0.12 * RATE)) / energy(samples);
        expect(late(crust)).toBeGreaterThan(late(shell) * 1.5);
      });

      it("der Bruch ist der hellste und hat viel mehr Wucht als der Schlag davor", () => {
        expect(above(broken, 1000)).toBeGreaterThan(above(crust, 1000) * 2);
        expect(energy(broken)).toBeGreaterThan(energy(crust) * 3);
      });

      it("ein voll ausgeholter Schlag geht in den Bauch, kein leichter kommt so tief", () => {
        const deep = (samples: Samples) => energy(samples.map(((low) => (value: number) => (low += 0.012 * (value - low)))(0)));
        for (const light of [soft, shell, crust]) expect(deep(heavy)).toBeGreaterThan(deep(light) * 6);
        expect(above(heavy, 2000)).toBeLessThan(above(shell, 2000));
      });
    });

    it("der letzte Treffer wirkt doppelt so stark", () => {
      for (const bite of ["bite-hook", "bite-hammer", "bite-harpoon", "bite-oar"] as const) {
        for (const blow of ["blow-soft", "blow-shell"] as const) {
          const normal = together([bite, 1], [blow, 1]);
          expect(together([bite, 1], [blow, 1], ["last", 1]), `${bite} auf ${blow}`).toBeGreaterThan(normal * 1.5);
        }
      }
    });

    it("ein Fehlschlag ist leiser als jeder Treffer, der Hammer wiegt mehr als Haken und Harpune", () => {
      for (const tool of ["hook", "hammer", "harpoon"] as const) {
        expect(together([`miss-${tool}`, 1])).toBeLessThan(together([`bite-${tool}`, 0.7], ["blow-crust", 1]) * 0.7);
      }
      expect(share(whole("bite-hammer"), 120)).toBeGreaterThan(share(whole("bite-hook"), 120) * 2);
      expect(share(whole("bite-hammer"), 120)).toBeGreaterThan(share(whole("bite-harpoon"), 120) * 1.3);
    });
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
    for (const material of ["stone", "coral", "wood", "plant", "crystal", "metal"] as const) {
      const [step, hit] = [`step-${material}`, `hit-${material}`] as const;
      const loudness = (name: SoundName) => Math.sqrt(energy(whole(name))) * levelOf(name);
      expect(loudness(step)).toBeLessThan(loudness(hit) * 0.71);
      const average = (name: SoundName) => [0, 1, 2, 3, 4].reduce((sum, take) => sum + attackSeconds(renderPart(name, 0, take, RATE)), 0) / 5;
      expect(average(step)).toBeGreaterThan(average(hit));
    }
  });

  it("ein brechendes Feld ist lauter als ein Schlag, ein Schlag lauter als ein Schritt", () => {
    for (const material of ["stone", "coral", "wood", "plant", "crystal", "metal"] as const) {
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
