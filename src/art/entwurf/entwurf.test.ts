import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "../../contracts";
import { Canvas } from "../stilprobe/pixels";
import { CAVE_HEIGHT, CAVE_WIDTH, paintCave } from "./cave";
import { BEATS, drawSmith, glowOf, paintHeat, SECONDS, smithAt } from "./smithing";
import { ANVIL, BENCH_WIDTH, FORGE_WIDTH, paintBench, paintFire, paintForge, type Tier } from "./stations";

const TIERS: readonly Tier[] = [1, 2, 3];
const paint = (draw: (canvas: Canvas) => void, width = 80, height = 90) => {
  const canvas = new Canvas(width, height, -12, 1 - height);
  draw(canvas);
  return canvas.toImage();
};
/** Höchste und äußerste deckende Punkte, vom Boden und der linken Kante aus. */
function boundsOf({ width, height, data }: ReturnType<typeof paint>) {
  let [left, right, top] = [Infinity, -Infinity, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) === 0) continue;
      [left, right, top] = [Math.min(left, x - 12), Math.max(right, x - 12), Math.max(top, height - y)];
    }
  }
  return { left, right, top };
}
const benches = TIERS.map((tier) => boundsOf(paint((canvas) => paintBench(canvas, { x: 0, y: 0 }, tier))));
const forges = TIERS.map((tier) => boundsOf(paint((canvas) => paintForge(canvas, { x: 0, y: 0 }, tier, { breath: 1 }))));

describe("Entwurf M39: Werkplätze", () => {
  it("passen in jeder Stufe auf dieselben Felder", () => {
    expect([BENCH_WIDTH % TILE_SIZE, FORGE_WIDTH % TILE_SIZE]).toEqual([0, 0]);
    // Umriss und Blasebalg dürfen ein paar Punkte überstehen, ein halbes Feld nicht.
    for (const [bounds, width] of [[benches, BENCH_WIDTH], [forges, FORGE_WIDTH]] as const) {
      for (const { left, right } of bounds) {
        expect(left).toBeGreaterThanOrEqual(-4);
        expect(right).toBeLessThan(width + TILE_SIZE / 2);
      }
    }
  });

  it("wachsen mit jeder Stufe sichtbar in die Höhe", () => {
    for (const [first, second, third] of [benches, forges]) {
      expect((second?.top ?? 0) - (first?.top ?? 0)).toBeGreaterThan(6);
      expect((third?.top ?? 0) - (second?.top ?? 0)).toBeGreaterThan(4);
    }
  });

  it("brennt höher, je heißer das Feuer ist", () => {
    const count = (heat: number) => paint((canvas) => paintFire(canvas, { x: 0, y: 0 }, 1, { heat, phase: 0.2 })).data.filter((value, i) => i % 4 === 3 && value > 0).length;
    expect(count(1)).toBeGreaterThan(count(0.3) * 1.5);
  });
});

describe("Entwurf M39: Schmieden", () => {
  it("dauert 10 bis 20 Sekunden, wie es im Spielbuch steht", () => {
    expect(SECONDS).toBeGreaterThanOrEqual(10);
    expect(SECONDS).toBeLessThanOrEqual(20);
  });

  /** Anfang und Ende jedes Schlags. */
  const strikes = BEATS.map((beat, i) => ({ beat, from: BEATS.slice(0, i).reduce((sum, { seconds }) => sum + seconds, 0) })).filter(({ beat }) => beat.phase === "strike");

  it("schlägt nur, solange das Blech glüht, und ein Fehlschlag kostet nichts", () => {
    for (const { beat, from } of strikes) {
      const [before, after] = [smithAt(from), smithAt(from + beat.seconds + 0.001)];
      expect(before.heat).toBeGreaterThan(0.3);
      expect(after.shape - before.shape).toBe(beat.good ? 1 : 0);
    }
    expect(smithAt(SECONDS).shape).toBe(4);
  });

  it("legt die helle Stelle genau dann unter den Hammer, wenn ein guter Schlag fällt", () => {
    for (const { beat, from } of strikes) expect(Math.abs(smithAt(from + 0.001).spot - 0.5) < 0.1).toBe(beat.good);
  });

  it("setzt den Hammer mitten auf das Blech, nicht daneben und nicht in den Amboss", () => {
    for (const { beat, from } of strikes) {
      const { feet, head } = drawSmith(smithAt(from + beat.seconds + 0.001), "glow");
      expect(Math.abs(feet + (head?.x ?? 99) - ANVIL.x)).toBeLessThanOrEqual(1);
      // Der Kopf reicht fünf Bildpunkte weit nach unten.
      expect((head?.y ?? 99) + 5).toBeLessThanOrEqual(ANVIL.y);
      expect((head?.y ?? -99) + 5).toBeGreaterThan(ANVIL.y - 4);
    }
  });

  it("lässt den Hammer nirgends springen, nur im Schlag ist er schnell", () => {
    const step = 0.02;
    const heads = Array.from({ length: Math.floor(SECONDS / step) }, (_, i) => ({ moment: smithAt(i * step), picture: drawSmith(smithAt(i * step), "swing") }));
    const jumps = heads.slice(1).filter(({ moment, picture }, i) => {
      const last = heads[i];
      if (!last?.picture.head || !picture.head || moment.phase === "strike" || last.moment.phase === "strike") return false;
      return Math.hypot(picture.feet + picture.head.x - last.picture.feet - last.picture.head.x, picture.head.y - last.picture.head.y) > 4.5;
    });
    expect(jumps.map(({ moment }) => `${moment.phase} ${moment.seconds.toFixed(2)}`)).toEqual([]);
  });

  it("malt jeden Augenblick in beiden Fassungen", () => {
    for (const version of ["swing", "glow"] as const) {
      for (let seconds = 0; seconds <= SECONDS; seconds += 0.25) {
        const moment = smithAt(seconds);
        expect(drawSmith(moment, version).figure.data.some((value) => value > 0)).toBe(true);
        paintHeat(new Canvas(150, 120, -60, -110), { x: 0, y: 0 }, moment, version);
      }
    }
  });

  it("wird mit der Glut heller", () => {
    const light = (color: number) => ((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255);
    const steps = [0.2, 0.4, 0.6, 0.8, 1].map((heat) => light(glowOf(heat)));
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
  });
});

describe("Entwurf M39: Kalkhöhlen", () => {
  it("zeigen die Adern nass und trocken, und im Dunkeln heller als den Fels daneben", () => {
    for (const tide of ["wet", "dry"] as const) {
      const { lit, dark } = paintCave(tide);
      const [bright, dim] = [lit.toImage(), dark.toImage()];
      expect([bright.width, bright.height]).toEqual([CAVE_WIDTH, CAVE_HEIGHT]);
      const level = ({ data }: typeof dim, x: number, y: number) => (data[(y * CAVE_WIDTH + x) * 4] ?? 0) + (data[(y * CAVE_WIDTH + x) * 4 + 1] ?? 0) + (data[(y * CAVE_WIDTH + x) * 4 + 2] ?? 0);
      const mean = (left: number, top: number) => {
        let sum = 0;
        for (let y = top; y < top + 12; y++) for (let x = left; x < left + 12; x++) sum += level(dim, x, y);
        return sum / 144;
      };
      // Eine Ader rechts oben, daneben fester Fels.
      expect(mean(500, 108)).toBeGreaterThan(mean(590, 108) * 1.3);
    }
  });
});
