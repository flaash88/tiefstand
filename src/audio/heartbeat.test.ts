import { describe, expect, it } from "vitest";
import { beatsAt, dangerOf, pulseAt } from "./heartbeat";

const WARNING = 8;
/** Restluft bei jedem Schlag, vom ersten bis zum letzten. */
const beats = () => {
  const at: number[] = [];
  let count = 0;
  for (let air = WARNING + 1; air >= 0; air -= 1 / 60) {
    const now = Math.ceil(beatsAt(air, WARNING));
    if (now > count) at.push(air);
    count = now;
  }
  return at;
};

describe("Herzschlag", () => {
  it("schweigt, solange genug Luft da ist", () => {
    expect(dangerOf(30, WARNING)).toBe(0);
    expect(beatsAt(WARNING, WARNING)).toBe(0);
    expect(pulseAt(WARNING, WARNING)).toBe(0);
  });

  it("setzt gleich an der Schwelle ein und wird mit jedem Schlag schneller", () => {
    const at = beats();
    expect(at[0]).toBeGreaterThan(WARNING - 0.05);
    const gaps = at.slice(1).map((air, index) => (at[index] ?? 0) - air);
    expect(gaps[0]).toBeGreaterThan(0.75);
    expect(gaps.at(-1)).toBeLessThan(0.45);
    for (const [index, gap] of gaps.slice(1).entries()) expect(gap).toBeLessThanOrEqual((gaps[index] ?? 0) + 0.02);
  });

  it("ist beim Schlag am stärksten zu sehen und verklingt bis zum nächsten", () => {
    const [first = 0, second = 0] = beats();
    expect(pulseAt(first - 0.001, WARNING)).toBeGreaterThan(0.85);
    expect(pulseAt(second + 0.05, WARNING)).toBeLessThan(0.05);
  });
});
