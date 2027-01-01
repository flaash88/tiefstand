import { describe, expect, it } from "vitest";
import { art } from "../art";
import { enlargeShader, fitsShader, layerWindow, mappingOf, rowsOf, smallPictureOf, sticksToWorld } from "./enlarge";

const SCREEN = { width: 1920, height: 1080 };

/** Welchen Bildpunkt des kleinen Bilds die Grafikkarte an dieser Stelle des großen liest. Zeilen von oben gezählt. */
function pixelAt(mapping: readonly number[], size: { width: number; height: number }, column: number, row: number) {
  const [scaleX = 0, scaleY = 0, offsetX = 0, offsetY = 0] = mapping.map(Math.fround);
  const u = (column + 0.5) * scaleX + offsetX;
  const v = (SCREEN.height - row - 0.5) * scaleY + offsetY;
  return { x: Math.floor((u - Math.floor(u)) * size.width), y: Math.floor((1 - v) * size.height) };
}

describe("kleines Bild der Welt", () => {
  it("hat die Größe der Welt im Ausschnitt und einen Bildpunkt Reserve", () => {
    expect(smallPictureOf(SCREEN, { x: 32, y: 16 }, 3)).toEqual({ x: 32, y: 16, width: 641, height: 361, shift: { x: 0, y: 0 } });
  });

  it("bleibt beim Heranrücken gleich groß, sonst entstünde es in jedem Bild neu", () => {
    for (const zoom of [3, 3.7, 4.51, 6]) {
      const small = smallPictureOf(SCREEN, { x: 100, y: 50 }, zoom, 3);
      expect([small.width, small.height]).toEqual([641, 361]);
      const mapping = mappingOf(small, small.shift, SCREEN.height, zoom);
      const shown = (at: number) => Math.floor((Math.round(100 * zoom) + at + 0.5) / zoom);
      for (const at of [0, 7, 500, 1079]) expect(small.x + pixelAt(mapping, small, at, 0).x).toBe(shown(at));
      for (const at of [0, 1079]) expect(small.y + pixelAt(mapping, small, 0, at).y).toBe(Math.floor((Math.round(50 * zoom) + at + 0.5) / zoom));
    }
  });

  it("verschiebt sich um Bruchteile, damit die Kamera gleitet", () => {
    expect(smallPictureOf(SCREEN, { x: 32 + 2 / 3, y: 16 + 1 / 3 }, 3)).toMatchObject({ x: 32, y: 16, shift: { x: 2, y: 1 } });
  });

  it.each([1, 2, 3, 4, 5])("vergrößert jeden Bildpunkt auf genau %i × %i, an jeder Stelle der Kamera", (zoom) => {
    for (let step = 0; step < 2 * zoom; step++) {
      const corner = { x: 417 + step / zoom, y: 203 + step / zoom };
      const small = smallPictureOf(SCREEN, corner, zoom);
      const mapping = mappingOf(small, small.shift, SCREEN.height, zoom);
      for (const at of [0, 1, zoom - 1, zoom, 500, 1079]) {
        const { x, y } = pixelAt(mapping, small, at, at);
        const expected = Math.floor((417 * zoom + step + at) / zoom) - 417;
        expect([small.x + x - 417, small.y + y - 203]).toEqual([expected, expected]);
      }
    }
  });
});

describe("Ebenen dahinter", () => {
  const image = { width: 1024, height: 484 };
  const view = { x: 300 + 1 / 3, y: 100, width: 640, height: 360 };
  const place = { x: view.x, y: 120, width: 640, height: 200, tileX: 45 + 2 / 3, tileY: 7 };

  it("belegen genau ihre Zeilen", () => {
    expect(layerWindow(place, image, view, SCREEN.height, 3).rows).toEqual([1080 - 220 * 3, 1080 - 20 * 3]);
  });

  it("beginnen an ihrer eigenen Stelle, unabhängig vom Bruchteil der Kamera", () => {
    const { mapping } = layerWindow(place, image, view, SCREEN.height, 3);
    expect(pixelAt(mapping, image, 0, 60)).toEqual({ x: 45, y: 7 });
    expect(pixelAt(mapping, image, 1, 62)).toEqual({ x: 46, y: 7 });
    expect(pixelAt(mapping, image, 4, 63)).toEqual({ x: 47, y: 8 });
  });

  it.each([-3000, 1023, 5000])("wiederholen sich ohne Naht, auch bei %i", (tileX) => {
    const { mapping } = layerWindow({ ...place, tileX }, image, view, SCREEN.height, 3);
    for (const column of [0, 3, 1500, 1919]) {
      expect(pixelAt(mapping, image, column, 100).x).toBe((((tileX + Math.floor(column / 3)) % 1024) + 1024) % 1024);
    }
  });

  it("werden nur dort gelesen, wo man sie sehen kann", () => {
    const [above = "", below = ""] = enlargeShader(["aboveSea", "belowSea", "everywhere"]).split("} else {");
    expect(["uLayer0,", "uLayer1,", "uLayer2,"].map((name) => above.includes(name))).toEqual([true, false, true]);
    expect(["uLayer0,", "uLayer1,", "uLayer2,"].map((name) => below.includes(name))).toEqual([false, true, true]);
    // Von vorn nach hinten, sonst verdeckt die Ferne die Nähe.
    expect(above.indexOf("uLayer2,")).toBeLessThan(above.indexOf("uLayer0,"));
  });

  it("nehmen den Shader nur, solange jede Grafikkarte so viele Bilder lesen kann", () => {
    const fits = (count: number) => fitsShader(Array.from({ length: count }));
    expect([fits(0), fits(7), fits(8)]).toEqual([true, true, false]);
  });
});

describe("Schleier vor der Welt", () => {
  it("braucht für die Wasserkante nur ein paar Zeilen und trifft trotzdem dieselben Bildpunkte", () => {
    const small = smallPictureOf(SCREEN, { x: 32 + 2 / 3, y: 16 + 1 / 3 }, 3);
    const strip = rowsOf(small, 3, { top: 126.4, bottom: 141.2 });
    expect(strip).toMatchObject({ x: 32, y: 126, width: 641, height: 16 });
    const [whole, part] = [mappingOf(small, small.shift, SCREEN.height, 3), mappingOf(strip, strip.shift, SCREEN.height, 3)];
    for (const row of [331, 350, 374]) {
      const [a, b] = [pixelAt(whole, small, 700, row), pixelAt(part, strip, 700, row)];
      expect([strip.x + b.x, strip.y + b.y]).toEqual([small.x + a.x, small.y + a.y]);
    }
  });

  it("lässt eine Wasserkante außerhalb des Bilds weg", () => {
    const small = smallPictureOf(SCREEN, { x: 0, y: 200 }, 3);
    expect(rowsOf(small, 3, { top: 126, bottom: 141 }).height).toBe(0);
    expect(rowsOf(small, 3, { top: 195, bottom: 210 })).toMatchObject({ y: 200, height: 10 });
  });

  const layer = { id: "nacht", inFront: true, visible: "everywhere", offsetY: 0, followX: 1, followY: 1 } as const;

  it("fasst nur zusammen, was fest an der Welt klebt, sonst würde es beim Laufen ruckeln", () => {
    expect(sticksToWorld(layer)).toBe(true);
    expect([{ followX: 0.6 }, { followY: 0.9 }, { driftX: 2 }].map((change) => sticksToWorld({ ...layer, ...change }))).toEqual([false, false, false]);
  });

  it("reicht für alles, was die Grafik vor die Welt legt", () => {
    const front = art.landscape?.layers.filter(({ inFront }) => inFront) ?? [];
    expect(front.length).toBeGreaterThan(0);
    expect(front.filter((def) => !sticksToWorld(def)).map(({ id }) => id)).toEqual([]);
  });
});
