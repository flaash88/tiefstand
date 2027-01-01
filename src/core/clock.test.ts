import { describe, expect, it } from "vitest";
import type { GameContent } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

/** Ein Tag dauert im Test 600 Sekunden, eine Stunde also 25. Es beginnt um 17 Uhr. */
const game = (extra: Partial<GameContent> = {}) => testGame(testContent(testMap(["...", "###"], { x: 1, y: 0 }), extra));

describe("Am ersten Abend", () => {
  /** Eine Stunde dauert sonst 25 Sekunden. Hier braucht die Uhr von 17 bis 18:30 Uhr 200 statt 37,5. */
  const slowly = () => {
    const base = testContent(testMap(["...", "###"], { x: 1, y: 0 }));
    return testGame({ ...base, tuning: { ...base.tuning, time: { ...base.tuning.time, firstEvening: { until: 1110, seconds: 200 } } } });
  };
  const minuteAfter = (g: ReturnType<typeof slowly>, seconds: number) => {
    g.run(seconds);
    return g.state().clock.minuteOfDay;
  };

  it("läuft die Uhr langsamer und danach wie an jedem Tag", () => {
    const g = slowly();
    expect(minuteAfter(g, 100)).toBeCloseTo(1065);
    expect(minuteAfter(g, 100)).toBeCloseTo(1110);
    expect(minuteAfter(g, 12.6)).toBeCloseTo(1140, 0);
    expect(g.heard("hourStruck").map(({ hour }) => hour)).toEqual([18, 19]);
  });

  it("am zweiten Tag merkt man nichts mehr davon, auch nicht in einem alten Spielstand", () => {
    const g = slowly();
    g.patch({ clock: { day: 2, minuteOfDay: 1020 } });
    expect(minuteAfter(g, 25)).toBeCloseTo(1080);
  });
});

describe("Tageszeit", () => {
  it("läuft mit der Simulation und meldet jede volle Stunde einmal", () => {
    const g = game();
    g.run(24.9);
    expect(g.heard("hourStruck")).toEqual([]);
    g.run(25.2);
    expect(g.heard("hourStruck")).toEqual([{ day: 1, hour: 18 }, { day: 1, hour: 19 }]);
    expect(g.state().clock.minuteOfDay).toBeCloseTo(17 * 60 + (50.1 / 25) * 60);
  });

  it("beginnt um Mitternacht einen neuen Tag", () => {
    const g = game();
    g.patch({ clock: { day: 3, minuteOfDay: 1439 } });
    g.run(1);
    expect(g.heard("hourStruck")).toEqual([{ day: 4, hour: 0 }]);
    expect(g.state().clock).toMatchObject({ day: 4, minuteOfDay: expect.closeTo(1.4) });
  });

  it("schlägt jeden Tag genau 24-mal", () => {
    const g = game();
    g.run(1201);
    const hours = g.heard("hourStruck").map(({ day, hour }) => day * 24 + hour);
    expect(hours).toEqual(Array.from({ length: 48 }, (_, i) => 24 + 18 + i));
  });

  it("weckt um 19 Uhr den Pegeldienst, jeden Tag aufs Neue", () => {
    const g = game({
      texts: {
        items: {}, quests: {}, voices: [], dialogs: [],
        messages: [{ id: "dienst", voice: "v", start: { on: { on: "hour", hour: 19 } }, repeats: true, delaySeconds: 0, noise: 0, lines: ["…"] }],
      },
    });
    g.run(49);
    expect(g.heard("radioMessageReceived")).toEqual([]);
    g.run(2);
    expect(g.heard("radioMessageReceived")).toHaveLength(1);
    g.run(600);
    expect(g.heard("radioMessageReceived")).toHaveLength(2);
  });
});
