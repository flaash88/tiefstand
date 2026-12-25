import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "../contracts";
import { viewOf } from "./view";

/** Fenstergröße in CSS-Bildpunkten und Pixeldichte des Geräts. */
const seen = (width: number, height: number, density = 1) => {
  const { zoom, ...canvas } = viewOf(width, height, density);
  const tile = zoom * TILE_SIZE;
  return { columns: canvas.width / tile, rows: canvas.height / tile, cssTile: tile * canvas.cssPixel, devicePixel: canvas.cssPixel * density };
};

const PC: [string, number, number, number][] = [
  ["Full HD", 1920, 1080, 1],
  ["Full HD im Browserfenster", 1920, 950, 1],
  ["Laptop", 1366, 768, 1],
  ["Laptop mit 125 % Skalierung", 1536, 864, 1.25],
  ["Laptop mit 150 % Skalierung", 1280, 720, 1.5],
  ["WQHD", 2560, 1440, 1],
  ["4K mit 150 % Skalierung", 2560, 1440, 1.5],
];
const WIDE: [string, number, number, number][] = [
  ["Ultrawide", 3440, 1440, 1],
  ["doppelt breit", 5120, 1440, 1],
];
const PHONES: [string, number, number, number][] = [
  ["kleines Handy", 667, 330, 2],
  ["iPhone", 844, 390, 3],
  ["Pixel", 915, 412, 2.625],
];

describe("Bildausschnitt", () => {
  it.each(PC)("zeigt am PC mehr Welt als am Handy: %s", (_, width, height, density) => {
    const { rows } = seen(width, height, density);
    expect(rows).toBeGreaterThan(16);
  });

  it.each([...PC, ...WIDE, ...PHONES])("verrät nie zu viel: %s", (_, width, height, density) => {
    const { rows, columns } = seen(width, height, density);
    expect(rows).toBeLessThanOrEqual(24);
    expect(columns).toBeLessThanOrEqual(48);
  });

  it.each(PHONES)("bleibt am Handy groß genug: %s", (_, width, height, density) => {
    const { rows, cssTile } = seen(width, height, density);
    expect(cssTile).toBeGreaterThanOrEqual(28);
    expect(rows).toBeGreaterThan(9);
  });

  it.each([...PC, ...WIDE, ...PHONES])("hält Pixel scharf und füllt das Fenster: %s", (_, width, height, density) => {
    const view = viewOf(width, height, density);
    expect(Number.isInteger(view.zoom)).toBe(true);
    // Ein Bildpunkt des Spielbilds ist immer eine ganze Zahl echter Bildpunkte breit.
    expect(view.cssPixel * density).toBeCloseTo(Math.round(view.cssPixel * density), 6);
    expect(view.width * view.cssPixel).toBeGreaterThanOrEqual(width - 1e-6);
    expect(view.height * view.cssPixel).toBeGreaterThanOrEqual(height - 1e-6);
  });

  it("kommt mit einem leeren Fenster zurecht", () => {
    expect(viewOf(0, 0, 1)).toMatchObject({ width: 1, height: 1 });
  });
});
