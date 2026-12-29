import { describe, expect, it } from "vitest";
import { dotsAlong } from "./trajectory";

describe("Flugbahn", () => {
  it("setzt gleichmäßige Punkte über Knicke hinweg und endet am Ziel", () => {
    const dots = dotsAlong([{ x: 0, y: 0 }, { x: 1.5, y: 0 }, { x: 1.5, y: 2 }], 1, 0.5);
    expect(dots).toEqual([{ x: 0.5, y: 0 }, { x: 1.5, y: 0 }, { x: 1.5, y: 1 }, { x: 1.5, y: 2 }]);
  });

  it("zeigt bei einer Bahn ohne Länge oder ohne Ziel nichts Falsches", () => {
    expect(dotsAlong([])).toEqual([]);
    expect(dotsAlong([{ x: 1, y: 1 }])).toEqual([]);
    expect(dotsAlong([{ x: 1, y: 1 }, { x: 1, y: 1 }])).toEqual([{ x: 1, y: 1 }]);
  });

  it("bleibt auch bei einer sehr langen Bahn überschaubar", () => {
    expect(dotsAlong([{ x: 0, y: 0 }, { x: 5000, y: 0 }]).length).toBeLessThan(70);
  });
});
