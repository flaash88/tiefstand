import { describe, expect, it } from "vitest";
import { recoilAt, RECOIL_SECONDS } from "./recoil";

describe("Rückstoß im Bild", () => {
  it("ist im Bild des Treffers schon ganz da, weg von dem, der trifft", () => {
    expect(recoilAt(0, 1)).toBeGreaterThanOrEqual(3);
    expect(recoilAt(0, -1)).toBe(-recoilAt(0, 1));
  });

  it("geht so sanft zurück, dass der Stoß die Figur nie rückwärts rutschen lässt", () => {
    // Der schwächste Stoß im Spielbuch: 4 Felder pro Sekunde, 16 Bildpunkte je Feld.
    const pushed = 4 * 16;
    for (let age = 0; age < RECOIL_SECONDS; age += 0.01) {
      expect(recoilAt(age, 1) - recoilAt(age + 0.01, 1)).toBeLessThan(pushed * 0.01);
    }
    expect(recoilAt(RECOIL_SECONDS, 1)).toBeCloseTo(0);
    expect(recoilAt(Infinity, 1)).toBe(0);
  });
});
