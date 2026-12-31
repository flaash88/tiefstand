import { describe, expect, it } from "vitest";
import { createRandom } from "../synth";
import { createDayPlan, distanceTo, isAtHome, OUT_OF_EARSHOT, shareAt } from "./dayPlan";
import { PIECES_OF_DAY, secondsOf } from "./pieces";

const DAY = 720;
const ready = () => true;

/** Lässt ganze Tage vergehen und schreibt mit, wann was beginnt. */
function live(days: number, silence: (minute: number) => number = () => 0, seed = 1) {
  const plan = createDayPlan(createRandom(seed));
  const heard: { readonly piece: string; readonly day: number; readonly minute: number }[] = [];
  for (let second = 0; second < days * DAY; second += 0.5) {
    const [day, minuteOfDay] = [Math.floor(second / DAY), ((second % DAY) / DAY) * 1440];
    const piece = plan.advance(0.5, silence(minuteOfDay), { day, minuteOfDay, dayLengthSeconds: DAY }, ready);
    if (piece) heard.push({ piece, day, minute: minuteOfDay });
  }
  return heard;
}

describe("Der Tagesplan im Hafen", () => {
  it("jeden Tag einmal morgens, einmal mittags und einmal abends, nie auf die Minute gleich", () => {
    const heard = live(4);
    expect(heard.map(({ piece, day }) => `${piece} ${day}`)).toEqual([0, 1, 2, 3].flatMap((day) => [`morning ${day}`, `jetty ${day}`, `evening ${day}`]));
    expect(new Set(heard.map(({ minute }) => minute)).size).toBeGreaterThan(9);
  });

  it("was beginnt, ist lange vor dem nächsten 19 Uhr vorbei", () => {
    const longest = (Math.max(...PIECES_OF_DAY.map(secondsOf)) / DAY) * 1440;
    const starts = (name: string) => live(3).flatMap(({ piece, minute }) => (piece === name ? [minute] : []));
    expect(Math.max(...starts("morning")) + longest).toBeLessThan(12 * 60);
    expect(Math.max(...starts("jetty"), 15.5 * 60) + longest).toBeLessThan(18 * 60);
    expect(Math.min(...starts("evening"))).toBeGreaterThanOrEqual(19 * 60);
  });

  it("wartet eine Stille ab, holt aber nichts nach", () => {
    const [first] = live(1, (minute) => (minute < 7 * 60 ? 18 : 0));
    expect(first?.minute).toBeGreaterThanOrEqual(7 * 60 + 34);
    expect(live(1, (minute) => (minute < 16 * 60 ? 18 : 0)).map(({ piece }) => piece)).toEqual(["evening"]);
  });

  it("sagt vorher Bescheid, was gerechnet werden soll, und danach nicht mehr", () => {
    const plan = createDayPlan(createRandom(1));
    const at = (minuteOfDay: number) => ({ day: 1, minuteOfDay, dayLengthSeconds: DAY });
    expect([4 * 60, 5 * 60, 8 * 60, 12 * 60, 18 * 60, 23 * 60].map((minute) => plan.wants(at(minute)))).toEqual([null, "morning", "morning", "jetty", "evening", null]);
    for (let second = 0; second < 20; second++) plan.advance(1, 0, at(6 * 60), ready);
    expect(plan.wants(at(7 * 60))).toBeNull();
    expect(plan.wants({ ...at(7 * 60), day: 2 })).toBe("morning");
  });

  it("beginnt nicht, bevor es gerechnet ist", () => {
    const plan = createDayPlan(createRandom(1));
    for (let second = 0; second < 60; second++) expect(plan.advance(1, 0, { day: 1, minuteOfDay: 400, dayLengthSeconds: DAY }, () => false)).toBeNull();
  });
});

describe("Der Hafen im Ohr", () => {
  const harbour = [{ x: 50, y: 4, width: 10, height: 4 }];
  it("misst bis zum Rand", () => {
    expect(distanceTo(harbour, { x: 55, y: 7 })).toBe(0);
    expect(distanceTo(harbour, { x: 63, y: 12 })).toBe(5);
    expect(distanceTo([], { x: 55, y: 7 })).toBe(Infinity);
  });
  it("wird nach draußen leiser, ohne Sprung", () => {
    expect([0, 7].map(shareAt)).toEqual([1, 1]);
    expect([isAtHome(5), isAtHome(9)]).toEqual([true, false]);
    for (let distance = 7; distance < OUT_OF_EARSHOT; distance++) expect(shareAt(distance) - shareAt(distance + 1)).toBeLessThan(0.07);
    expect(shareAt(OUT_OF_EARSHOT)).toBeLessThan(0.25);
  });
});
