import { describe, expect, it } from "vitest";
import { bobAt, hingeOrigin, rollFrame, tiltFrame, TILT_FRAME } from "./spoilsLook";

const FRAMES = { tip: 8, raise: 5 };

describe("Bilder der Geräte nach dem Boss", () => {
  it("kippt einmal durch und bleibt liegen, beim Zurückstellen ebenso", () => {
    expect(tiltFrame({ kind: "tip", age: 0 }, FRAMES)).toBe(0);
    expect(tiltFrame({ kind: "tip", age: TILT_FRAME * 2.5 }, FRAMES)).toBe(2);
    expect(tiltFrame({ kind: "tip", age: Infinity }, FRAMES)).toBe(7);
    expect(tiltFrame({ kind: "raise", age: 0 }, FRAMES)).toBe(0);
    expect(tiltFrame({ kind: "raise", age: Infinity }, FRAMES)).toBe(4);
  });

  it("hängt an derselben Stelle, auch gespiegelt", () => {
    expect(hingeOrigin({ width: 40, height: 20 }, { x: 10, y: 5 }, 1)).toEqual({ x: 0.25, y: 0.25 });
    expect(hingeOrigin({ width: 40, height: 20 }, { x: 10, y: 5 }, -1)).toEqual({ x: 0.75, y: 0.25 });
  });

  it("rollt ohne zu rutschen: gut drei Felder je Umdrehung, nach links rückwärts", () => {
    const turn = Math.PI;
    expect(rollFrame(5, 16)).toBe(rollFrame(5 + turn, 16));
    expect(rollFrame(turn / 16 + 0.01, 16)).toBe(1);
    expect(rollFrame(-0.01, 16)).toBe(15);
  });

  it("schaukelt nur ein wenig", () => {
    const heights = Array.from({ length: 50 }, (_, i) => bobAt(i / 10));
    expect(Math.max(...heights)).toBeLessThanOrEqual(1);
    expect(Math.min(...heights)).toBeLessThan(-0.5);
  });
});
