import { describe, expect, it } from "vitest";
import { partsOf, SOUND_NAMES } from "./sounds";
import { createRandom } from "./synth";
import { createVariation } from "./variation";

const FULL = partsOf("hit-stone").map(() => 5);

describe("Abwechslung", () => {
  it("kein Schlag gleicht einem anderen, und nie kommt dieselbe Fassung zweimal hintereinander", () => {
    const variation = createVariation(createRandom(1));
    const heard = Array.from({ length: 300 }, () => variation.plan("hit-stone", FULL));
    expect(new Set(heard.map((plans) => JSON.stringify(plans))).size).toBe(heard.length);
    const takes = heard.map((plans) => plans.map(({ take }) => take));
    expect(takes.slice(1).filter((now, index) => now.some((take, part) => take === takes[index]?.[part]))).toEqual([]);
  });

  it("Lautstärke, Höhe und Abstand weichen ab, aber nur ein wenig", () => {
    const variation = createVariation(createRandom(2));
    const [, , tail] = partsOf("hit-stone");
    const heard = Array.from({ length: 200 }, () => variation.plan("hit-stone", FULL)[2]);
    for (const key of ["gain", "pitch", "delay"] as const) {
      const usual = { gain: tail?.level ?? 0, pitch: 1, delay: tail?.at ?? 0 }[key];
      const values = heard.map((plan) => (plan?.[key] ?? 0) / usual);
      expect(Math.min(...values)).toBeLessThan(0.98);
      expect(Math.max(...values)).toBeGreaterThan(1.02);
      expect(Math.min(...values)).toBeGreaterThan(0.75);
      expect(Math.max(...values)).toBeLessThan(1.25);
    }
  });

  it("die Teile behalten ihre Reihenfolge, auch bei langen Klängen", () => {
    const variation = createVariation(createRandom(4));
    for (const name of SOUND_NAMES) {
      const parts = partsOf(name);
      const usual = [...parts.keys()].toSorted((a, b) => (parts[a]?.at ?? 0) - (parts[b]?.at ?? 0));
      for (let time = 0; time < 200; time++) {
        const delays = variation.plan(name, parts.map(() => 5)).map(({ delay }) => delay);
        // Was fast zugleich beginnt, darf auch einmal andersherum kommen.
        for (const [index, part] of usual.slice(1).entries()) expect(delays[part] ?? 0).toBeGreaterThan((delays[usual[index] ?? 0] ?? 0) - 0.02);
      }
    }
  });

  it("Funde bleiben gestimmt, sonst klettern sie keine Tonleiter hinauf", () => {
    const variation = createVariation(createRandom(5));
    const cents = Array.from({ length: 500 }, () => variation.plan("found", partsOf("found").map(() => 5))).flatMap((plans) => plans.map(({ pitch }) => Math.abs(1200 * Math.log2(pitch))));
    expect(Math.max(...cents)).toBeLessThan(10);
  });

  it("bleibt still, solange ein Teil fehlt, und kommt mit einer Fassung aus", () => {
    const variation = createVariation(createRandom(3));
    expect(variation.plan("hit-stone", [])).toEqual([]);
    expect(variation.plan("hit-stone", [1, 0, 1])).toEqual([]);
    expect(variation.plan("hit-stone", [1, 1, 1]).map(({ take }) => take)).toEqual([0, 0, 0]);
    expect(variation.plan("hit-stone", [1, 1, 1]).map(({ take }) => take)).toEqual([0, 0, 0]);
  });
});
