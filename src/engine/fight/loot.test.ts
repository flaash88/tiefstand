import { describe, expect, it } from "vitest";
import type { Vec2 } from "../../contracts";
import { advanceLoot, springLoot, type LootPiece } from "./loot";

const FRAME = 1 / 60;
const isGround = (_: number, y: number) => y >= 10;
const isOpen = () => false;

/** Lässt alle Stücke laufen und merkt sich, wann was geschah. */
function play(pieces: readonly LootPiece[], target: (seconds: number) => Vec2, isSolid = isGround) {
  const ways = pieces.map(() => [] as LootPiece[]);
  let alive = pieces.map((piece, i) => ({ piece, i }));
  let seconds = 0;
  const arrivals: number[] = [];
  while (alive.length > 0 && seconds < 10) {
    seconds += FRAME;
    alive = alive.flatMap(({ piece, i }) => {
      const next = advanceLoot(piece, FRAME, target(seconds), isSolid);
      if (!next) arrivals.push(seconds);
      else ways[i]?.push(next);
      return next ? [{ piece: next, i }] : [];
    });
  }
  return { ways, arrivals };
}

describe("Beute, die man sieht", () => {
  const crab = { x: 20, y: 9.6 };
  const chest = { x: 18, y: 9 };

  it("springt aus dem Tier hoch, liegt kurz am Boden und fliegt dann zur Figur", () => {
    const { ways, arrivals } = play(springLoot(crab, 1), () => chest);
    const [way = []] = ways;
    expect(Math.min(...way.filter(({ phase }) => phase === "spring").map(({ position }) => position.y))).toBeLessThan(crab.y - 0.7);
    const resting = way.filter(({ phase }) => phase === "rest");
    expect(resting.length * FRAME).toBeGreaterThan(0.3);
    expect(resting.length * FRAME).toBeLessThan(0.8);
    expect(new Set(resting.map(({ position }) => position.y))).toEqual(new Set([10]));
    expect(way.at(-1)?.phase).toBe("fly");
    expect(Math.hypot(way.at(-1)!.position.x - chest.x, way.at(-1)!.position.y - chest.y)).toBeLessThan(0.6);
    expect(arrivals[0]).toBeLessThan(2);
  });

  it("mehrere fallen nach beiden Seiten und kommen nacheinander an", () => {
    const { ways, arrivals } = play(springLoot(crab, 4), () => chest);
    const places = ways.map((way) => way.find(({ phase }) => phase === "rest")!.position.x);
    expect(Math.min(...places)).toBeLessThan(crab.x - 0.4);
    expect(Math.max(...places)).toBeGreaterThan(crab.x + 0.4);
    expect(new Set(places.map((x) => x.toFixed(1))).size).toBe(4);
    expect(new Set(arrivals.map((at) => at.toFixed(2))).size).toBe(4);
    expect(Math.max(...arrivals)).toBeLessThan(2.2);
  });

  it("findet die Figur auch, wenn sie weiterläuft", () => {
    const running = (seconds: number) => ({ x: 18 - seconds * 7, y: 9 });
    const { ways, arrivals } = play(springLoot(crab, 1), running);
    const last = ways[0]!.at(-1)!.position;
    expect(arrivals).toHaveLength(1);
    expect(Math.abs(last.x - running(arrivals[0]!).x)).toBeLessThan(1.5);
  });

  it("steckt nie in einer Wand, und ohne Boden fliegt sie aus der Luft", () => {
    const inShaft = (x: number, y: number) => y >= 10 || x < 19.6 || x > 20.4;
    const falling = play(springLoot(crab, 4), () => crab, inShaft).ways.flat().filter(({ phase }) => phase !== "fly");
    expect(falling.length).toBeGreaterThan(40);
    expect(falling.filter(({ position: { x, y } }) => inShaft(x, y - 0.01))).toEqual([]);
    expect(play(springLoot(crab, 2), () => chest, isOpen).arrivals).toHaveLength(2);
  });
});
