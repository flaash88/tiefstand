import { describe, expect, it } from "vitest";
import { randomAt } from "./random";

const many = (count: number, draw: (index: number) => number) => Array.from({ length: count }, (_, index) => draw(index));

describe("Zufall", () => {
  it("ist aus Startwert, Schritt und Zweck berechnet und sonst aus nichts", () => {
    expect(randomAt({ seed: 7, tick: 100 }, "beute")).toBe(randomAt({ seed: 7, tick: 100 }, "beute"));
    const others = [randomAt({ seed: 8, tick: 100 }, "beute"), randomAt({ seed: 7, tick: 101 }, "beute"), randomAt({ seed: 7, tick: 100 }, "wetter")];
    expect(others).not.toContain(randomAt({ seed: 7, tick: 100 }, "beute"));
    expect(new Set(others).size).toBe(3);
  });

  it("bleibt für immer derselbe, sonst sähe eine geladene Welt plötzlich anders aus", () => {
    const drawn = [randomAt({ seed: 1, tick: 0 }, "a"), randomAt({ seed: 123456789012, tick: 5000000000 }, "beute:krabbe-3")];
    expect(drawn.map((value) => value.toFixed(6))).toEqual(["0.457255", "0.672638"]);
  });

  it("liegt gleichmäßig zwischen 0 und 1, über Schritte, Startwerte und Zwecke hinweg", () => {
    for (const values of [
      many(20000, (tick) => randomAt({ seed: 1, tick }, "a")),
      many(20000, (seed) => randomAt({ seed: seed - 10000, tick: 0 }, "a")),
      many(20000, (index) => randomAt({ seed: 1, tick: 1 }, `krabbe-${index}`)),
    ]) {
      expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...values)).toBeLessThan(1);
      const tenths = many(10, (tenth) => values.filter((value) => Math.floor(value * 10) === tenth).length);
      expect(Math.min(...tenths)).toBeGreaterThan(1800);
      expect(Math.max(...tenths)).toBeLessThan(2200);
    }
  });

  it("hängt von einem Schritt zum nächsten nicht zusammen", () => {
    const values = many(20000, (tick) => randomAt({ seed: 3, tick }, "a"));
    const rising = values.filter((value, index) => index > 0 && value > (values[index - 1] ?? 0)).length;
    expect(Math.abs(rising / values.length - 0.5)).toBeLessThan(0.02);
    const products = values.map((value, index) => (value - 0.5) * ((values[index + 1] ?? 0.5) - 0.5));
    expect(Math.abs(products.reduce((sum, value) => sum + value, 0) / values.length)).toBeLessThan(0.002);
  });
});
