import { describe, expect, it } from "vitest";
import { BOUNCE_SECONDS, bounceAt, bouncesOff, headingOf, poseOf } from "./bounce";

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

describe("Wo die Harpune dabei liegt", () => {
  const ARM = 15;
  const poseAt = (age: number, angle = 0) => poseOf(bounceAt(age, -1, FAR), angle, ARM);

  it("ruckt weder am Anfang noch am Ende des Überschlags", () => {
    for (const angle of [0, 0.6, Math.PI]) {
      const poses = Array.from({ length: 90 }, (_, i) => poseAt((i - 5) / 60, angle));
      const jumps = poses.slice(1).map(({ middle }, i) => Math.hypot(middle.x - poses[i]!.middle.x, middle.y - poses[i]!.middle.y));
      expect(Math.max(...jumps)).toBeLessThan(5);
      expect(poses.at(-1)).toEqual(poses[0]);
    }
  });

  it("dreht sich um ihre Mitte und hält Spitze und Mitte immer gleich weit auseinander", () => {
    const { tip, middle, rotation } = poseOf({ x: 4, y: -6, turn: Math.PI }, 0, ARM);
    expect(middle).toEqual({ x: 4 - ARM, y: -6 });
    expect(tip.x).toBeCloseTo(4 - 2 * ARM);
    expect(tip.y).toBeCloseTo(-6);
    expect(rotation).toBeCloseTo(Math.PI);
  });

  it("liegt ohne Überschlag mit der Spitze genau auf ihrem Weg", () => {
    const { tip, rotation } = poseOf(NONE, 0.7, ARM);
    expect(tip.x).toBeCloseTo(0);
    expect(tip.y).toBeCloseTo(0);
    expect(rotation).toBe(0.7);
  });
});

describe("Wer sie abprallen lässt", () => {
  const out = { weapon: "harpoon", caught: null };

  it("nur die Harpune selbst, kein Hieb mit dem Haken, während sie noch unterwegs ist", () => {
    expect(bouncesOff(out, "harpoon", true)).toBe(true);
    expect(bouncesOff(out, "boat-hook", true)).toBe(false);
    expect(bouncesOff(undefined, "boat-hook", true)).toBe(false);
    expect(bouncesOff(out, "harpoon", false)).toBe(false);
  });

  it("nicht, wenn sie jemanden an der Leine hält", () => {
    expect(bouncesOff({ ...out, caught: "crab-1" }, "harpoon", true)).toBe(false);
  });
});

describe("Wohin sie zeigt", () => {
  it("folgt ihrem Flug und zeigt auf dem Rückweg weiter nach vorn", () => {
    expect(headingOf({ velocity: { x: 0, y: 20 }, isReturning: false }, 0)).toBeCloseTo(Math.PI / 2);
    expect(Math.cos(headingOf({ velocity: { x: -9, y: 0 }, isReturning: true }, 0))).toBeCloseTo(1);
  });

  it("merkt es sich, solange sie fast steht, damit sie auch aus nächster Nähe den Überschlag zeigt", () => {
    expect(headingOf({ velocity: { x: 0, y: 0 }, isReturning: true }, 0.4)).toBe(0.4);
    expect(headingOf({ velocity: { x: -0.3, y: 0 }, isReturning: true }, Math.PI)).toBe(Math.PI);
  });
});
