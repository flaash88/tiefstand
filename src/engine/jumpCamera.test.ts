import { describe, expect, it } from "vitest";
import type { PlayerPose } from "../contracts";
import { createJumpCamera, keepInView } from "./jumpCamera";

const FRAME = 1 / 60;
type Frame = readonly [y: number, pose: PlayerPose];
const jump = (from: number, to: number, height = 2.4, frames = 40): Frame[] =>
  Array.from({ length: frames }, (_, i) => {
    const share = (i + 1) / (frames + 1);
    return [from + (to - from) * share - height * 4 * share * (1 - share), share < 0.5 ? "jump" : "fall"] as const;
  });
const still = (y: number, pose: PlayerPose = "idle", frames = 60): Frame[] => Array.from({ length: frames }, () => [y, pose] as const);

/** Höhe, der das Bild in jedem dieser Bilder folgt. */
function follow(frames: readonly Frame[], step = FRAME): number[] {
  const camera = createJumpCamera();
  return frames.map(([y, pose], i) => camera.follow({ x: 5, y }, pose, i * step));
}
const strides = (ways: readonly number[]) => ways.slice(1).map((y, i) => Math.abs(y - ways[i]!));

describe("Kamera beim Sprung", () => {
  it("bleibt bei einem Sprung auf der Stelle ganz ruhig", () => {
    expect(new Set(follow([...still(10), ...jump(10, 10), ...still(10)]))).toEqual(new Set([10]));
  });

  it("bleibt auch ruhig, wenn das Bild der Figur erst nach der Landung ganz unten ankommt", () => {
    expect(new Set(follow([...still(10), ...jump(10, 10), [9.8, "idle"], [9.9, "idle"], ...still(10)]))).toEqual(new Set([10]));
  });

  it("geht erst mit, wenn sie dem oberen Bildrand nahe kommt", () => {
    expect(keepInView(4, 10, 16)).toBe(4);
    expect(keepInView(4, 5, 16)).toBeCloseTo(5 - 0.16 * 16);
  });

  it("geht nach der Landung auf einer höheren Stufe weich hinterher", () => {
    const ways = follow([...still(10), ...jump(10, 8), ...still(8, "idle", 150)]);
    expect(ways.slice(0, 100).every((y) => y === 10)).toBe(true);
    expect(ways.at(-1)).toBeCloseTo(8, 1);
    expect(Math.max(...strides(ways))).toBeLessThan(6 * FRAME);
  });

  it("folgt sofort, sobald sie tiefer fällt als der Absprung", () => {
    const frames = [...still(10), ...jump(10, 10), ...Array.from({ length: 30 }, (_, i) => [10 + i * 0.25, "fall"] as const)];
    expect(follow(frames).slice(-30)).toEqual(frames.slice(-30).map(([y]) => y));
  });

  it("macht einen Sturz ohne Sprung, Klettern und Schwimmen Bild für Bild mit", () => {
    const fall = Array.from({ length: 40 }, (_, i) => [10 + i * 0.2, "fall"] as const);
    expect(follow([...still(10), ...fall])).toEqual([...still(10), ...fall].map(([y]) => y));
    for (const pose of ["climb", "swim"] as const) {
      const up = Array.from({ length: 60 }, (_, i) => [10 - i * 0.1, pose] as const);
      expect(follow(up)).toEqual(up.map(([y]) => y));
      // Auch der Sprung von der Leiter oder aus dem Wasser bleibt, wie er war.
      expect(follow([...still(10, pose), ...jump(10, 10)])).toEqual([...still(10, pose), ...jump(10, 10)].map(([y]) => y));
    }
  });

  it("holt auch dann ohne Ruck auf, wenn sie gleich weiterspringt oder nach einer Leiter greift", () => {
    const stairs = [...still(10), ...jump(10, 8), ...still(8, "run", 6), ...jump(8, 6), ...still(6, "run", 6), ...jump(6, 4), ...still(4, "idle", 200)];
    expect(Math.max(...strides(follow(stairs)))).toBeLessThan(6 * FRAME);
    const ladder = [...still(10), ...jump(10, 10).slice(0, 20), ...still(7.6, "climb", 200)];
    expect(Math.max(...strides(follow(ladder)))).toBeLessThan(6 * FRAME);
    expect(follow(ladder).at(-1)).toBeCloseTo(7.6, 1);
  });

  it("ist nach dem Versetzen sofort am Platz, und steht die Zeit, steht auch das Bild", () => {
    expect(follow([...still(10), ...jump(10, 10).slice(0, 10), ...still(40)]).at(-60)).toBe(40);
    const camera = createJumpCamera();
    for (const [i, [y, pose]] of [...still(10), ...jump(10, 8), ...still(8, "idle", 3)].entries()) camera.follow({ x: 5, y }, pose, i * FRAME);
    const held = camera.follow({ x: 5, y: 8 }, "idle", 1.72);
    expect(camera.follow({ x: 5, y: 8 }, "idle", 1.72)).toBe(held);
  });
});
