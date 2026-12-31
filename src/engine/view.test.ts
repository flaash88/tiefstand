import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "../contracts";
import { aimAt, placeOf, tilesUnder, viewOf } from "./view";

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
  ["Full HD im Format 16:10", 1920, 1200, 1],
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
    expect(rows).toBeGreaterThanOrEqual(16);
  });

  it("zeigt in Full HD mehr Welt als auf dem kleinen Laptop, bei gleich großen Pixeln", () => {
    const small = seen(1366, 768);
    const large = seen(1920, 1080);
    expect(large.columns).toBeGreaterThan(small.columns);
    expect(large.rows).toBeGreaterThan(small.rows);
    expect(large.cssTile).toBe(small.cssTile);
  });

  it.each([
    ["Full HD im Format 16:10", 1920, 1200],
    ["WQHD", 2560, 1440],
    ["WQHD im Format 16:10", 2560, 1600],
    ["4K", 3840, 2160],
    ["Ultrawide", 3440, 1440],
  ])("zeigt auf größeren Bildschirmen nie weniger als in Full HD: %s", (_, width, height) => {
    const fullHd = seen(1920, 1080);
    const { columns, rows } = seen(width, height);
    expect(columns).toBeGreaterThanOrEqual(fullHd.columns);
    expect(rows).toBeGreaterThanOrEqual(fullHd.rows);
  });

  it.each([...PC, ...WIDE, ...PHONES])("verrät nie zu viel: %s", (_, width, height, density) => {
    const { rows, columns } = seen(width, height, density);
    expect(rows).toBeLessThanOrEqual(25);
    expect(columns).toBeLessThanOrEqual(54);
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

describe("Zielpunkt", () => {
  // Laptop mit 125 % Skalierung, das Bild beginnt nicht ganz links oben, die Kamera steht mitten in der Welt.
  const canvas = { left: 10, top: 20, right: 1546, bottom: 884 };
  const corner = { x: 160, y: 80 };
  const aim = (x: number, y: number) => aimAt({ x, y }, canvas, viewOf(1536, 864, 1.25), corner);

  it("rechnet den Mauszeiger in Felder der Welt um", () => {
    expect(aim(10, 20)).toEqual({ x: 10, y: 5 });
    const tile = viewOf(1536, 864, 1.25).zoom * TILE_SIZE * 0.8;
    expect(aim(10 + 2.5 * tile, 20 + 3.5 * tile)).toEqual({ x: expect.closeTo(12.5), y: expect.closeTo(8.5) });
  });

  it("liegt am Bildschirm wieder genau dort, wo der Zeiger steht", () => {
    const { left, top, tile } = placeOf(canvas, viewOf(1536, 864, 1.25), corner);
    for (const [x, y] of [[10, 20], [777, 400], [1545, 883]] as const) {
      const world = aim(x, y);
      expect(left + (world?.x ?? 0) * tile).toBeCloseTo(x);
      expect(top + (world?.y ?? 0) * tile).toBeCloseTo(y);
    }
  });

  it("macht aus einem Fenster der Oberfläche die Felder, die es verdeckt", () => {
    const view = viewOf(1536, 864, 1.25);
    const tile = view.zoom * TILE_SIZE * 0.8;
    const covered = tilesUnder({ left: 10 + 20 * tile, top: 20 + 2 * tile, width: 8 * tile, height: 9 * tile }, placeOf(canvas, view, corner));
    expect(covered).toEqual({ x: expect.closeTo(30), y: expect.closeTo(7), width: expect.closeTo(8), height: expect.closeTo(9) });
  });

  it("gibt es nur im Bild, sonst zielt das Spiel wieder von selbst", () => {
    for (const [x, y] of [[9, 100], [100, 19], [1546, 100], [100, 884], [-50, -50]] as const) expect(aim(x, y)).toBeNull();
    expect(aim(1545, 883)).not.toBeNull();
  });
});
