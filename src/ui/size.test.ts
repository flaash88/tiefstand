import { describe, expect, it } from "vitest";
import { letterSize, wholePixels } from "./lettering";
import { createSizeChoice, zoomFor } from "./size";

const shelf = (saved: string | null = null) => {
  let text = saved;
  return { getItem: () => text, setItem: (_: string, next: string) => void (text = next) };
};

describe("Größe der Anzeige", () => {
  it("beginnt normal und merkt sich die Wahl", () => {
    const storage = shelf();
    const choice = createSizeChoice(() => storage);
    expect(choice.read()).toBe("normal");
    choice.write("large");
    expect(createSizeChoice(() => storage).read()).toBe("large");
  });
  it("bleibt bei Unsinn im Speicher und ohne Speicher normal", () => {
    expect(createSizeChoice(() => shelf("riesig")).read()).toBe("normal");
    const locked = createSizeChoice(() => {
      throw new Error("gesperrt");
    });
    locked.write("small");
    expect(locked.read()).toBe("small");
  });
  it("wächst in den üblichen Fenstern ganz, in kleinen nur so weit, wie Platz ist", () => {
    expect(zoomFor("large", 1920, 1080)).toBe(1.25);
    expect(zoomFor("large", 1366, 768)).toBe(1.25);
    expect(zoomFor("large", 1188, 900)).toBeCloseTo(1.1);
    expect(zoomFor("large", 900, 500)).toBe(1);
    expect(zoomFor("small", 900, 500)).toBe(0.875);
  });
  it("lässt gemalte Punkte und Pixelschrift immer auf ganzen Bildpunkten des Geräts", () => {
    for (const zoom of [0.875, 1, 1.25])
      for (const ratio of [1, 1.25, 1.5, 2]) {
        const density = ratio * zoom;
        for (const dot of [1, 2, 3, 4, 8]) expect((wholePixels(dot, density) * density) % 1).toBeCloseTo(0);
        expect(((letterSize(2, density) / 12) * density) % 1).toBeCloseTo(0);
      }
    expect([2, 3, 8].map((dot) => wholePixels(dot, 1))).toEqual([2, 3, 8]);
  });
});
