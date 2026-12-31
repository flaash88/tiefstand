import { describe, expect, it } from "vitest";
import { DANGER } from "./beast";
import { incoming } from "./incoming";

const VIEW = { x: 100, y: 50, width: 28, height: 16 };

describe("Zeichen am Rand", () => {
  it("leuchtet an der Kante, über die das Geschoss gleich kommt", () => {
    const cases = [
      [{ x: 98, y: 58 }, { x: 9, y: 0 }, 0, 100, 58],
      [{ x: 114, y: 48 }, { x: 0, y: 9 }, 1, 114, 50],
      [{ x: 130, y: 58 }, { x: -9, y: 0 }, 2, 128, 58],
      [{ x: 114, y: 68 }, { x: 0, y: -9 }, 3, 114, 66],
    ] as const;
    for (const [at, velocity, quarter, x, y] of cases) {
      const place = incoming.place({ at, velocity }, VIEW);
      expect(place).toMatchObject({ quarter });
      expect(place?.x).toBeCloseTo(x, 1);
      expect(place?.y).toBeCloseTo(y, 1);
    }
  });

  it("wird stärker, je näher es kommt, und ist weg, sobald man das Geschoss selbst sieht", () => {
    const at = (x: number) => incoming.place({ at: { x, y: 58 }, velocity: { x: 9, y: 0 } }, VIEW);
    const images = [92, 94, 96, 98, 99.8].map((x) => at(x)?.image ?? -1);
    expect(images).toEqual(images.toSorted((a, b) => a - b));
    expect(images[0]).toBeGreaterThanOrEqual(0);
    expect(images.at(-1)).toBe(incoming.draw().length - 1);
    expect(at(100.5)).toBeNull();
  });

  it("warnt nicht vor dem, was vorbeifliegt", () => {
    expect(incoming.place({ at: { x: 98, y: 58 }, velocity: { x: -9, y: 0 } }, VIEW)).toBeNull();
    expect(incoming.place({ at: { x: 98, y: 40 }, velocity: { x: 9, y: 0 } }, VIEW)).toBeNull();
    expect(incoming.place({ at: { x: 60, y: 58 }, velocity: { x: 9, y: 0 } }, VIEW)).toBeNull();
  });

  it("rechnet den Bogen mit: Was oben hinausflog, kommt oben wieder herein", () => {
    const flight = { at: { x: 110, y: 49.5 }, velocity: { x: 3, y: -2 } };
    expect(incoming.place(flight, VIEW)).toBeNull();
    expect(incoming.place({ ...flight, gravity: 8 }, VIEW)).toMatchObject({ quarter: 1 });
  });

  it("bleibt in der Ecke ganz zu sehen", () => {
    expect(incoming.place({ at: { x: 99, y: 50.1 }, velocity: { x: 9, y: 0 } }, VIEW)?.y).toBe(51.5);
  });

  it("ist kaltes Weiß, liegt an der Kante an und wächst von Bild zu Bild", () => {
    const pictures = incoming.draw();
    const covers = pictures.map(({ data }) => data.filter((alpha, i) => i % 4 === 3 && alpha > 0).length);
    expect(covers).toEqual(covers.toSorted((a, b) => a - b));
    for (const { width, height, data } of pictures) {
      expect([width, height]).toEqual([pictures[0]?.width, pictures[0]?.height]);
      const edge = ((height - 1) / 2) * width * 4;
      expect(Array.from(data.subarray(edge, edge + 4))).toEqual([DANGER >> 16, (DANGER >> 8) & 255, DANGER & 255, 255]);
      // Nach innen läuft es aus, sonst sähe man die Kante des Bilds.
      for (let y = 0; y < height; y++) expect(data[(y * width + width - 1) * 4 + 3]).toBeLessThan(60);
    }
  });
});
