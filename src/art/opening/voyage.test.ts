import { describe, expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { BOAT_FRAMES, drawBeached, drawBoatFrames, LOCK, RELEASE, strokeAt } from "./boat";
import type { Surface, View } from "./scene";
import { createVoyage, STROKES, travelled } from "./voyage";

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
/** Erste und letzte Spalte und Zeile, in denen deckend gemalt ist. */
function extent(image: PixelImage) {
  let [left, right, top, bottom] = [image.width, -1, image.height, -1];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (alphaAt(image, x, y) < 255) continue;
      [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
    }
  }
  return { left, right, top, bottom };
}

const scene = createVoyage();
interface Call {
  readonly image: PixelImage;
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}
function paint(seconds: number, view: View) {
  const calls: Call[] = [];
  let count = 0;
  const surface: Surface = {
    draw: (image, x, y, { alpha = 1, part } = {}) => {
      count++;
      if (!part) calls.push({ image, x, y, alpha });
    },
    rect: () => void count++,
    fade: () => undefined,
  };
  scene.paint(surface, seconds, view);
  return { calls, count };
}
const VIEWS: readonly View[] = [{ width: 640, height: 360 }, { width: 480, height: 300 }, { width: 864, height: 400 }];
const TIMES = Array.from({ length: 41 }, (_, i) => 29.9 + (i * 7.9) / 40);

describe("Überfahrt", () => {
  it.each(VIEWS)("füllt $width × $height bis an jeden Rand, die ganze Einstellung lang", (view) => {
    for (const seconds of TIMES) {
      const { calls } = paint(seconds, view);
      const isCovered = (x: number, y: number) =>
        calls.some((call) => call.alpha === 1 && alphaAt(call.image, x - Math.round(call.x), y - Math.round(call.y)) === 255 && x >= Math.round(call.x) && x < Math.round(call.x) + call.image.width);
      for (let y = 0; y < view.height; y += 3) for (const x of [0, 1, view.width >> 1, view.width - 1]) expect(isCovered(x, y), `${seconds} s bei ${x}, ${y}`).toBe(true);
      for (let x = 0; x < view.width; x += 8) for (const y of [0, view.height - 1]) expect(isCovered(x, y), `${seconds} s bei ${x}, ${y}`).toBe(true);
    }
  });

  it("bleibt bei höchstens 150 Aufrufen und malt nie ein neues Bild", () => {
    const known = new Set<PixelImage>();
    for (const seconds of TIMES) for (const { image } of paint(seconds, VIEWS[2]!).calls) known.add(image);
    const before = known.size;
    for (const seconds of TIMES) {
      const { calls, count } = paint(seconds, VIEWS[2]!);
      expect(count).toBeLessThanOrEqual(150);
      for (const { image } of calls) known.add(image);
    }
    expect(known.size).toBe(before);
  });

  it("hängt nur von der Zeit ab, nicht vom letzten Bild", () => {
    const first = paint(33.3, VIEWS[0]!);
    paint(36, VIEWS[0]!);
    expect(paint(33.3, VIEWS[0]!)).toEqual(first);
  });

  it("fährt immer voran, auch wenn sie zum nächsten Schlag vorgreift", () => {
    for (let seconds = 29.9; seconds < 37.8; seconds += 0.05) expect(travelled(seconds + 0.05)).toBeGreaterThan(travelled(seconds));
  });
});

describe("Ruderschlag", () => {
  it("sticht zu den Sekunden ein, auf die der Klang hört", () => {
    expect(STROKES).toEqual([30.6, 32.6, 34.6, 36.6]);
    expect(strokeAt(0).sunk).toBe(0);
    expect(strokeAt(0.08).sunk).toBe(1);
    // Kurz davor ist das Blatt noch über dem Wasser.
    expect(strokeAt(0.93).tip.y).toBeLessThan(strokeAt(0).tip.y);
  });

  it("zieht im Wasser vom Bug zum Heck, während sich der Rücken aufrichtet", () => {
    const [catching, finishing] = [strokeAt(0), strokeAt(RELEASE)];
    expect(catching.tip.x).toBeGreaterThan(LOCK.x);
    expect(finishing.tip.x).toBeLessThan(LOCK.x);
    expect(catching.hand.x).toBeLessThan(finishing.hand.x);
    expect(catching.lean).toBeLessThan(finishing.lean);
  });

  it("geht am Ende ohne Sprung in den nächsten über", () => {
    for (let i = 0; i < 100; i++) {
      const [now, next] = [strokeAt(i / 100), strokeAt((i + 1) / 100)];
      expect(Math.hypot(next.tip.x - now.tip.x, next.tip.y - now.tip.y)).toBeLessThan(4);
    }
  });
});

describe("Boot in der Größe der Spielwelt", () => {
  const { rowing, empty, width, height, waterline } = drawBoatFrames();

  it("hat zwölf gleich große Bilder, ist 76 bis 84 Bildpunkte lang und nirgends abgeschnitten", () => {
    expect(rowing).toHaveLength(BOAT_FRAMES);
    for (const image of [...rowing, empty]) {
      expect([image.width, image.height]).toEqual([width, height]);
      const { left, right, top, bottom } = extent(image);
      expect(right - left + 1).toBeGreaterThanOrEqual(76);
      expect(right - left + 1).toBeLessThanOrEqual(84);
      expect(Math.abs((left + right) / 2 - width / 2)).toBeLessThan(3);
      expect(top).toBeGreaterThan(0);
      expect(bottom).toBeGreaterThan(waterline);
      expect(bottom).toBeLessThan(height - 1);
    }
  });

  it("bewegt sich in jedem Bild", () => {
    for (const [i, image] of rowing.entries()) expect(image.data).not.toEqual(rowing[(i + 1) % rowing.length]!.data);
  });

  it("liegt aufgelaufen auf der Unterkante auf, das Heck tiefer als der Bug", () => {
    const image = drawBeached();
    const { left, right, bottom } = extent(image);
    expect(bottom).toBe(image.height - 1);
    const firstIn = (column: number) => Array.from({ length: image.height }, (_, y) => y).find((y) => alphaAt(image, column, y) === 255) ?? 0;
    expect(firstIn(left + 2)).toBeGreaterThan(firstIn(right - 2) + 8);
  });
});
