import { describe, expect, it } from "vitest";
import { createSleepShade } from "./sleepShade";

const FRAME = 1 / 60;

describe("Dunkel beim Schlafen", () => {
  it("wird mit dem Einschlafen dunkel und beim Aufstehen gleich wieder hell", () => {
    const shade = createSleepShade();
    shade.update(FRAME, 0, true);
    expect(shade.alpha).toBe(0);
    shade.update(FRAME, 0.5, true);
    const half = shade.alpha;
    expect(half).toBeGreaterThan(0.1);
    shade.update(FRAME, 1, true);
    expect(shade.alpha).toBe(1);
    shade.update(FRAME, 0, true);
    expect(shade.alpha).toBeLessThan(1);
    for (let i = 0; i < 60; i++) shade.update(FRAME, 0, true);
    expect(shade.alpha).toBe(0);
  });

  it("bleibt nach dem Sprung dunkel, bis der Morgen gemalt ist, und geht dann langsam auf", () => {
    const shade = createSleepShade();
    shade.wake();
    for (let i = 0; i < 40; i++) shade.update(FRAME, 0, false);
    expect(shade.alpha).toBe(1);
    shade.update(FRAME, 0, true);
    expect(shade.alpha).toBeGreaterThan(0.9);
    for (let i = 0; i < 120; i++) shade.update(FRAME, 0, true);
    expect(shade.alpha).toBe(0);
  });

  it("wartet nicht ewig auf das Bild", () => {
    const shade = createSleepShade();
    shade.wake();
    for (let i = 0; i < 60 * 5; i++) shade.update(FRAME, 0, false);
    expect(shade.alpha).toBe(0);
  });
});
