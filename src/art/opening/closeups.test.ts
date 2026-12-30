import { describe, expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { minuteAngle, secondAngle } from "./clock";
import { createClock, createReceiver } from "./closeups";
import { lightAt } from "./receiver";
import type { Scene, Surface, View } from "./scene";
import { needleAt } from "./voice";

const VIEWS: readonly View[] = [{ width: 640, height: 360 }, { width: 864, height: 400 }, { width: 480, height: 300 }, { width: 864, height: 300 }, { width: 480, height: 400 }];
const steps = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, index) => from + index * step);

interface Draw {
  readonly image: PixelImage;
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}

/** Schreibt mit, was die Szene malt. */
function record(scene: Scene, seconds: number, view: View): { readonly draws: readonly Draw[]; readonly rects: readonly string[] } {
  const draws: Draw[] = [];
  const rects: string[] = [];
  const surface: Surface = {
    draw: (image, x, y, options) => void draws.push({ image, x, y, alpha: options?.alpha ?? 1 }),
    rect: (...args) => void rects.push(args.join(" ")),
    fade: () => undefined,
  };
  scene.paint(surface, seconds, view);
  return { draws, rects };
}

/** Wie viele Bildpunkte des Ausschnitts am Ende nicht deckend sind. */
function holes(draws: readonly Draw[], view: View): number {
  const isCovered = new Uint8Array(view.width * view.height);
  for (const { image, x, y, alpha } of draws) {
    if (alpha < 1) continue;
    const [left, top] = [Math.round(x), Math.round(y)];
    for (let row = Math.max(0, -top); row < Math.min(image.height, view.height - top); row++) {
      for (let column = Math.max(0, -left); column < Math.min(image.width, view.width - left); column++) {
        if (image.data[(row * image.width + column) * 4 + 3] === 255) isCovered[(row + top) * view.width + column + left] = 1;
      }
    }
  }
  return isCovered.reduce((sum, value) => sum + (value === 0 ? 1 : 0), 0);
}

describe("Die Stimme bewegt den kleinen Zeiger", () => {
  it("bleibt zwischen 0 und 1 und steht still, solange das Gerät aus ist", () => {
    for (const seconds of steps(0, 30, 0.01)) {
      const level = needleAt(seconds);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
    }
    for (const seconds of [...steps(0, 12.3, 0.05), ...steps(22.6, 30, 0.05)]) expect(needleAt(seconds)).toBe(0);
  });

  it.each([[13.5, 14.6], [15.3, 16.2], [16.9, 17.9], [18.7, 20.5], [21.3, 22.5]])("schlägt aus, während gesprochen wird, von %d bis %d", (from, to) => {
    const levels = steps(from, to, 0.02).map(needleAt);
    expect(Math.max(...levels)).toBeGreaterThan(0.7);
  });

  it.each([[12.4, 13.45], [14.65, 15.25], [16.25, 16.85], [17.95, 18.65], [20.55, 21.25]])("zittert nur leise in der Pause von %d bis %d", (from, to) => {
    const levels = steps(from, to, 0.02).map(needleAt);
    expect(Math.max(...levels)).toBeLessThan(0.12);
    expect(new Set(levels).size).toBeGreaterThan(5);
  });

  it("springt nie von einem Bild zum nächsten", () => {
    const levels = steps(12, 23, 1 / 60).map(needleAt);
    for (const [index, level] of levels.entries()) expect(Math.abs(level - (levels[index - 1] ?? level))).toBeLessThan(0.35);
  });
});

describe("Die Uhr", () => {
  it("steht auf einer Minute vor sieben, spannt sich vor und springt bei 9,9 Sekunden", () => {
    expect(minuteAngle(9.2)).toBe(-6);
    expect(minuteAngle(9.86)).toBeLessThan(-6.5);
    expect(minuteAngle(9.965)).toBeGreaterThan(0.8);
    expect(Math.abs(minuteAngle(10.6))).toBeLessThan(0.02);
  });

  it("zeigt mit dem Sekundenzeiger beim Schlag nach oben und tickt vorher", () => {
    expect(Math.abs(secondAngle(10.3))).toBeLessThan(0.01);
    expect(secondAngle(9.2)).toBeLessThan(secondAngle(9.6));
  });
});

describe("Das Funkgerät", () => {
  it("wird in einer Sekunde hell, ohne zu flackern", () => {
    expect(lightAt(12.3)).toBe(0);
    expect(lightAt(13.4)).toBe(1);
    const levels = steps(12, 14, 1 / 60).map(lightAt);
    for (const [index, level] of levels.entries()) expect(level).toBeGreaterThanOrEqual(levels[index - 1] ?? 0);
  });
});

describe.each([
  ["Uhr", createClock, [9, 9.88, 9.95, 11.6]],
  ["Funkgerät", createReceiver, [11.6, 12.3, 12.8, 14, 18.1]],
] as const)("%s", (_, create, times) => {
  const scene = create();

  it("füllt jeden Ausschnitt bis an den Rand", () => {
    for (const view of VIEWS) for (const seconds of times) expect(holes(record(scene, seconds, view).draws, view), `${view.width}×${view.height} bei ${seconds}`).toBe(0);
  });

  it("malt mit wenigen Aufrufen und legt dabei kein Bild neu an", () => {
    const seen = new Set<PixelImage>();
    const paintAll = () => {
      for (const seconds of steps(times[0], times.at(-1) ?? 0, 1 / 30)) {
        const { draws, rects } = record(scene, seconds, { width: 640, height: 360 });
        expect(draws.length + rects.length).toBeLessThan(80);
        for (const { image } of draws) seen.add(image);
      }
    };
    paintAll();
    const count = seen.size;
    paintAll();
    expect(seen.size).toBe(count);
  });

  it("hängt nur von der Zeit ab", () => {
    const view = { width: 640, height: 360 };
    const first = record(scene, times[2], view);
    record(scene, times[0], view);
    expect(record(scene, times[2], view)).toEqual(first);
  });
});
