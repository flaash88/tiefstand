import { describe, expect, it } from "vitest";
import { dropUnder, liftOver } from "./place";

const box = (left: number, right: number, top: number, bottom: number) => ({ left, right, top, bottom });

describe("Hinweise weichen nach oben aus", () => {
  const hint = box(0, 100, 80, 100);
  it("bleiben, wo sie sind, solange nichts im Weg ist", () => {
    expect(liftOver(hint, [])).toBe(0);
    expect(liftOver(hint, [null, box(100, 200, 0, 200), box(0, 100, 100, 200)])).toBe(0);
  });
  it("steigen über das, was sie verdecken würden", () => {
    expect(liftOver(hint, [box(50, 90, 60, 160)])).toBe(40);
  });
  it("steigen auch über das Nächste, das dort schon steht", () => {
    expect(liftOver(hint, [box(0, 50, 30, 55), box(50, 90, 60, 160)])).toBe(70);
  });
  it("kümmern sich nicht um das, was erst weiter oben steht", () => {
    expect(liftOver(hint, [box(50, 90, 60, 160), box(0, 50, 0, 35)])).toBe(40);
  });
  it("weichen unter der Figur nach unten aus", () => {
    expect(dropUnder(hint, [null, box(0, 100, 100, 200)])).toBe(0);
    expect(dropUnder(hint, [box(50, 90, 60, 130), box(0, 50, 135, 160)])).toBe(80);
  });
});
