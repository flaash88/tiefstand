import { describe, expect, it } from "vitest";
import { STICK_RADIUS, followThumb, stickDirection } from "./stick";

describe("Daumenstick", () => {
  it("ruht, solange der Daumen kaum wandert", () => {
    expect(stickDirection(0, 0)).toEqual({ x: 0, y: 0 });
    expect(stickDirection(6, -5)).toEqual({ x: 0, y: 0 });
  });

  it("wird stärker, je weiter der Daumen geht, und erreicht vor dem Rand vollen Ausschlag", () => {
    const slow = stickDirection(STICK_RADIUS * 0.4, 0).x;
    expect(slow).toBeGreaterThan(0.2);
    expect(slow).toBeLessThan(0.6);
    expect(stickDirection(STICK_RADIUS * 0.85, 0)).toEqual({ x: 1, y: 0 });
    expect(stickDirection(-STICK_RADIUS * 9, 0)).toEqual({ x: -1, y: 0 });
  });

  it("verzeiht schräge Daumen beim Laufen und Klettern", () => {
    expect(stickDirection(50, 15)).toEqual({ x: 1, y: 0 });
    expect(stickDirection(-12, -50)).toEqual({ x: 0, y: -1 });
  });

  it("lässt beim Tauchen Diagonalen zu, nie schneller als geradeaus", () => {
    const { x, y } = stickDirection(50, 50);
    expect(x).toBeCloseTo(Math.SQRT1_2);
    expect(y).toBeCloseTo(Math.SQRT1_2);
  });

  it("zieht die Mitte mit, damit Umdrehen sofort wirkt", () => {
    const center = followThumb({ x: 100, y: 100 }, { x: 300, y: 100 });
    expect(center).toEqual({ x: 300 - STICK_RADIUS, y: 100 });
    expect(stickDirection(230 - center.x, 0).x).toBeLessThan(0);
    expect(followThumb(center, { x: 280, y: 100 })).toBe(center);
  });
});
