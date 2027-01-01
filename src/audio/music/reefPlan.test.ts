import { describe, expect, it } from "vitest";
import { createRandom } from "../synth";
import { createReefPlan } from "./reefPlan";

const DAY = 720;
const LENGTH = 60;
const at = (minuteOfDay: number) => ({ day: 1, minuteOfDay, dayLengthSeconds: DAY });

/** Tage draußen im Riff: wann in Minuten des Tages etwas begann. */
function roam(days: number, seed: number, silence: (minute: number) => number = () => 0) {
  const plan = createReefPlan(createRandom(seed), LENGTH);
  const started: number[] = [];
  for (let second = 0; second < days * DAY; second += 0.5) {
    const minuteOfDay = ((second % DAY) / DAY) * 1440;
    if (!plan.advance(0.5, silence(minuteOfDay), at(minuteOfDay), true)) continue;
    started.push(minuteOfDay);
    second += LENGTH;
  }
  return started;
}

describe("Ein Stück unterwegs", () => {
  it.each([1, 2, 3])("für sich allein zwei- bis viermal am Tag, nie abends oder nachts, und vor 19 Uhr ist es vorbei (%i)", (seed) => {
    const started = roam(6, seed);
    expect(started.length / 6).toBeGreaterThanOrEqual(1.5);
    expect(started.length / 6).toBeLessThanOrEqual(4);
    expect(Math.min(...started)).toBeGreaterThanOrEqual(5 * 60);
    expect(Math.max(...started) + (LENGTH / DAY) * 1440).toBeLessThan(19 * 60 - 24);
  });

  it("am ersten Nachmittag reicht die Zeit bis zum Funk nicht mehr", () => {
    const plan = createReefPlan(createRandom(1), LENGTH);
    const heard = Array.from({ length: 75 }, (_, second) => plan.advance(1, 0, at(16.5 * 60 + second * 2), true));
    expect(heard).not.toContain(true);
  });

  it("platzt nicht in eine Stille und wartet, bis es gerechnet ist", () => {
    expect(Math.min(...roam(1, 1, (minute) => (minute < 9 * 60 ? 18 : 0)))).toBeGreaterThanOrEqual(9 * 60 + 34);
    const plan = createReefPlan(createRandom(1), LENGTH);
    for (let second = 0; second < 100; second++) expect(plan.advance(1, 0, at(600), false)).toBe(false);
    expect(plan.wants(at(600))).toBe(true);
    expect(plan.advance(1, 0, at(600), true)).toBe(true);
    expect(plan.wants(at(600))).toBe(false);
  });
});
