import { describe, expect, it } from "vitest";
import { BOUNCE_SECONDS, bounceAt } from "./bounce";

const FAR = 100;
const NONE = { x: 0, y: 0, turn: 0 };

describe("Harpune, die an der Kruste abprallt", () => {
  const ages = Array.from({ length: 20 }, (_, i) => (i / 20) * BOUNCE_SECONDS);

  it("springt hoch, dreht sich einmal ganz und zeigt danach wieder wie vorher", () => {
    expect(bounceAt(0, 1, FAR)).toEqual(NONE);
    expect(Math.min(...ages.map((age) => bounceAt(age, 1, FAR).y))).toBeLessThan(-10);
    const turns = ages.map((age) => bounceAt(age, 1, FAR).turn);
    expect(turns).toEqual(turns.toSorted((a, b) => a - b));
    expect(turns.at(-1)).toBeGreaterThan(Math.PI * 1.7);
    expect(bounceAt(BOUNCE_SECONDS, 1, FAR)).toMatchObject({ y: 0, turn: 0 });
  });

  it("landet ein gutes Stück vor dem Tier und nicht wieder darin", () => {
    expect(bounceAt(BOUNCE_SECONDS, 1, FAR).x).toBeGreaterThan(20);
    expect(bounceAt(BOUNCE_SECONDS, -1, FAR).x).toBeLessThan(-20);
  });

  it("gibt den Abstand auf dem Rückweg ohne Sprung wieder her", () => {
    const ways = Array.from({ length: 90 }, (_, i) => bounceAt(i / 60, 1, FAR).x);
    expect(ways.at(-1)).toBe(0);
    expect(Math.max(...ways.slice(1).map((x, i) => Math.abs(x - ways[i]!)))).toBeLessThan(4);
    expect(bounceAt(Infinity, 1, FAR)).toEqual(NONE);
  });

  it("springt aus der Nähe nicht an der Figur vorbei", () => {
    for (const age of ages) expect(bounceAt(age, 1, 12).x).toBeLessThanOrEqual(6);
  });

  it("ist auf beiden Seiten gespiegelt und ruckt schon in den ersten zwei Bildern deutlich", () => {
    const [right, left] = [bounceAt(2 / 60, 1, FAR), bounceAt(2 / 60, -1, FAR)];
    expect(left).toEqual({ x: -right.x, y: right.y, turn: -right.turn });
    expect(right.y).toBeLessThan(-3);
    expect(right.turn).toBeGreaterThan(0.6);
  });
});
