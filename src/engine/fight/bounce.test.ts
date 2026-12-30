import { describe, expect, it } from "vitest";
import { BOUNCE_SECONDS, bounceAt, bouncesOff, clearOf, headingOf, poseOf } from "./bounce";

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
  const FRAME = 1 / 60;
  const back = (x: number, y: number) => ({ velocity: { x, y }, isReturning: true });

  it("zeigt im Flug sofort dorthin, wohin sie fliegt", () => {
    expect(headingOf({ velocity: { x: 0, y: 20 }, isReturning: false }, 0, FRAME)).toBeCloseTo(Math.PI / 2);
  });

  it("zeigt auf dem Rückweg weiter nach vorn", () => {
    expect(headingOf(back(-9, 0), 0, FRAME)).toBeCloseTo(0);
    expect(Math.cos(headingOf(back(9, 0), Math.PI, FRAME))).toBeCloseTo(-1);
  });

  it("merkt es sich, solange sie fast steht, damit sie auch aus nächster Nähe den Überschlag zeigt", () => {
    expect(headingOf({ velocity: { x: 0, y: 0 }, isReturning: true }, 0.4, FRAME)).toBe(0.4);
    expect(headingOf(back(-0.3, 0), Math.PI, FRAME)).toBe(Math.PI);
  });

  it("schwenkt nahe der Hand ohne Sprung herum, wenn die Figur an ihr vorbeiläuft und sie dabei schneller wird", () => {
    const way = [0, 0.2, 0.45, 0.55, 1, 3, 6, ...Array.from({ length: 60 }, () => 8)];
    const headings = [2.4];
    for (const speed of way) headings.push(headingOf(back(-speed, 0.1 * speed), headings.at(-1)!, FRAME));
    const turns = headings.slice(1).map((heading, i) => Math.abs(heading - headings[i]!));
    expect(Math.max(...turns)).toBeLessThan(0.16);
    expect(Math.cos(headings.at(-1)! - Math.atan2(-0.1, 1))).toBeCloseTo(1);
  });

  it("nimmt beim Schwenken den kürzeren Weg", () => {
    // 3,1 und das Ziel bei −3,04 liegen über den halben Kreis nur 0,14 auseinander.
    expect(headingOf(back(9, 0.9), 3.1, FRAME)).toBeGreaterThan(3.1);
  });

  it("schwenkt nicht, solange das Bild stillsteht", () => {
    expect(headingOf(back(9, 0), 1, 0)).toBe(1);
  });
});

describe("Wo die Leine hängt", () => {
  it("immer auf dem Schaft, in jedem Bild des Überschlags", () => {
    for (let age = 0; age < 1.2; age += 1 / 60) {
      const { leash, middle, rotation } = poseOf(bounceAt(age, -1, FAR), 0.6, 15);
      const across = (leash.x - middle.x) * -Math.sin(rotation) + (leash.y - middle.y) * Math.cos(rotation);
      expect(across).toBeCloseTo(0);
    }
  });

  it("beim Überschlag an ihrer Mitte, sonst an der Spitze", () => {
    const flying = poseOf(bounceAt(0.1, -1, FAR), 0, 15);
    const straight = poseOf(NONE, 0, 15);
    expect(flying.leash).toEqual(flying.middle);
    expect(straight.leash).toEqual(straight.tip);
  });
});

describe("Schaft, der im Tier steckt", () => {
  const LONG = 32;
  /** Der Boden liegt bei 0, darüber ist alles frei. */
  const isFree = ({ y }: { readonly y: number }) => y <= 0;
  const lowest = (heading: number, tip: number) => tip - Math.sin(heading) * LONG;

  it("bleibt, wie er steckt, solange er Platz hat", () => {
    expect(clearOf(-1, { x: 0, y: -60 }, LONG, isFree)).toBe(-1);
    expect(clearOf(0.4, { x: 0, y: -5 }, LONG, isFree)).toBe(0.4);
  });

  it("legt sich auf den Boden, statt darin zu stecken, nach beiden Seiten", () => {
    for (const heading of [-0.8, -1.4, -Math.PI + 0.8]) {
      const lying = clearOf(heading, { x: 0, y: -5 }, LONG, isFree);
      expect(lowest(lying, -5)).toBeLessThanOrEqual(0.01);
      expect(lowest(lying, -5)).toBeGreaterThan(-2);
      expect(Math.sign(Math.cos(lying))).toBe(Math.sign(Math.cos(heading)));
    }
  });

  it("dreht sich dabei ohne Sprung, während das Tier fällt", () => {
    const headings = Array.from({ length: 41 }, (_, i) => clearOf(-0.8, { x: 0, y: -45 + i }, LONG, isFree));
    expect(Math.max(...headings.slice(1).map((heading, i) => Math.abs(heading - headings[i]!)))).toBeLessThan(0.1);
  });

  it("hebt sich auch über eine Stufe", () => {
    const step = ({ x, y }: { readonly x: number; readonly y: number }) => y <= (x < -20 ? -16 : 0);
    const lying = clearOf(0, { x: 0, y: -5 }, LONG, step);
    expect(-5 - Math.sin(lying) * LONG).toBeLessThan(-16);
  });
});
