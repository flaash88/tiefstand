import { describe, expect, it } from "vitest";
import { closeUp, createNearCamera, NEAR } from "./nearCamera";

const FRAME = 1 / 60;

/** Anteil in jedem dieser Bilder. */
function watch(frames: readonly boolean[], { isCalm = false, step = FRAME } = {}): number[] {
  const camera = createNearCamera(() => isCalm);
  return frames.map((isBusy, i) => camera.follow(isBusy, i * step));
}
const during = (isBusy: boolean, seconds: number) => Array.from({ length: Math.round(seconds / FRAME) }, () => isBusy);

describe("nahes Bild bei der Arbeit", () => {
  it("rückt weich heran und danach wieder zurück, und steht am Ende genau", () => {
    const shares = watch([...during(false, 1), ...during(true, 3), ...during(false, 3)]);
    expect(shares[59]).toBe(0);
    expect(shares[239]).toBe(1);
    expect(shares.at(-1)).toBe(0);
    const steps = shares.slice(1).map((share, i) => Math.abs(share - (shares[i] ?? 0)));
    expect(Math.max(...steps)).toBeLessThan(0.05);
    expect(shares.every((share) => share >= 0 && share <= 1)).toBe(true);
  });

  it("dreht ohne Ruck um, wenn sie mittendrin aufhört", () => {
    const shares = watch([...during(false, 0.1), ...during(true, 0.3), ...during(false, 3)]);
    const steps = shares.slice(1).map((share, i) => share - (shares[i] ?? 0));
    const turns = steps.slice(1).map((step, i) => Math.abs(step - (steps[i] ?? 0)));
    expect(Math.max(...turns)).toBeLessThan(0.02);
    expect(shares.at(-1)).toBe(0);
  });

  it("ist gleich da, wenn sie schon beim Laden an der Esse steht", () => {
    expect(watch([true])).toEqual([1]);
  });

  it("gleitet nicht, wer weniger Bewegung eingestellt hat", () => {
    expect(watch([false, true, true, false], { isCalm: true })).toEqual([0, 1, 1, 0]);
  });

  it("steht still, solange das Spiel steht", () => {
    const camera = createNearCamera(() => false);
    camera.follow(false, 0);
    const moving = camera.follow(true, 0.2);
    expect(moving).toBeGreaterThan(0);
    expect(camera.follow(true, 0.2)).toBe(moving);
  });
});

describe("Ausschnitt dazu", () => {
  const far = { x: 30, y: 10, width: 40, height: 22.5 };
  const spot = { x: 45, y: 27 };
  /** Wo die Stelle im Bild liegt, als Anteil von links und oben. */
  const placeIn = (share: number) => {
    const view = closeUp(far, spot, share);
    return { x: (spot.x - view.x) / view.width, y: (spot.y - view.y) / view.height, width: view.width };
  };

  it("lässt das gewöhnliche Bild, wie es ist", () => {
    expect(closeUp(far, spot, 0)).toEqual(far);
  });

  it("zeigt ganz nah halb so viel, mit der Arbeit in der Mitte und Platz darüber für den Hammer", () => {
    const { x, y, width } = placeIn(1);
    expect(width).toBe(far.width / NEAR);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.6);
  });

  it("führt die Arbeit am Bildschirm auf geradem Weg dorthin", () => {
    const ways = [0, 0.25, 0.5, 0.75, 1].map(placeIn);
    ways.slice(1).forEach((place, i) => {
      const before = ways[i];
      expect(place.x - (before?.x ?? 0)).toBeCloseTo((0.5 - 15 / 40) / 4);
      expect(place.y).toBeLessThan(before?.y ?? 0);
    });
  });
});
