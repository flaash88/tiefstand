import { describe, expect, it } from "vitest";
import { createFrameRate } from "./frameRate";

describe("Bildrate", () => {
  it("nennt Bilder pro Sekunde und das längste Bild der letzten Sekunde", () => {
    const rate = createFrameRate();
    let now = 0;
    for (let i = 0; i <= 120; i++) rate.add((now = (i * 1000) / 60));
    expect(rate.read()).toEqual({ perSecond: 60, longestMs: 17 });
    rate.add((now += 80));
    expect(rate.read().longestMs).toBe(80);
    expect(rate.read().perSecond).toBeLessThan(60);
    for (let i = 0; i < 70; i++) rate.add((now += 1000 / 60));
    expect(rate.read()).toEqual({ perSecond: 60, longestMs: 17 });
  });

  it("zählt eine Pause im Hintergrund nicht als Ruckler", () => {
    const rate = createFrameRate();
    rate.add(0);
    rate.add(60_000);
    rate.add(60_016);
    expect(rate.read().longestMs).toBe(16);
  });
});
