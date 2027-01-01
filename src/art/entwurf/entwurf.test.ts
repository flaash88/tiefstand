import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "../../contracts";
import { Canvas } from "../stilprobe/pixels";
import { CAVE_HEIGHT, CAVE_WIDTH, paintCave } from "./cave";
import { BEATS, drawSmith, paintHeat, SECONDS, smithAt } from "./smithing";
import { ANVIL, BENCH_WIDTH, FORGE_WIDTH, paintBench, paintFire, paintForge, type Tier } from "./stations";
import { glowOf, PIECE_KINDS, pieceCells, pieceTarget } from "./workpiece";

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
    const top = (tier: Tier, heat: number) => boundsOf(paint((canvas) => paintFire(canvas, { x: 0, y: 0 }, tier, { heat, phase: 0.2 }))).top;
    for (const tier of TIERS) expect(top(tier, 1)).toBeGreaterThan(top(tier, 0.3) + 2);
  });
});

describe("Entwurf M39: Schmieden", () => {
  it("dauert 10 bis 20 Sekunden, wie es im Spielbuch steht", () => {
    expect(SECONDS).toBeGreaterThanOrEqual(10);
    expect(SECONDS).toBeLessThanOrEqual(20);
  });

  /** Anfang und Ende jedes Schlags. */
  const strikes = BEATS.map((beat, i) => ({ beat, from: BEATS.slice(0, i).reduce((sum, { seconds }) => sum + seconds, 0) })).filter(({ beat }) => beat.phase === "strike");

  it("schlägt nur, solange das Eisen glüht, und auch ein schlechter Schlag formt weiter", () => {
    for (const { beat, from } of strikes) {
      const [before, after] = [smithAt(from), smithAt(from + beat.seconds + 0.001)];
      expect(before.heat).toBeGreaterThan(0.3);
      expect(after.progress - before.progress).toBeCloseTo(1 / strikes.length);
    }
    expect(smithAt(SECONDS).progress).toBe(1);
  });

  it("legt die helle Stelle genau dann unter den Hammer, wenn ein guter Schlag fällt", () => {
    for (const kind of PIECE_KINDS) {
      for (const { beat, from } of strikes) {
        const { spot, progress } = smithAt(from + 0.001, kind);
        expect(Math.abs(spot - pieceTarget(kind, progress)) < 0.1).toBe(beat.good);
      }
    }
  });

  it("setzt den Hammer mitten auf das Stück, nicht daneben und nicht in den Amboss", () => {
    for (const kind of PIECE_KINDS) {
      for (const { beat, from } of strikes) {
        const { feet, head } = drawSmith(smithAt(from + beat.seconds + 0.001, kind));
        expect(Math.abs(feet + (head?.x ?? 99) - ANVIL.x)).toBeLessThanOrEqual(1);
        // Der Kopf reicht fünf Bildpunkte weit nach unten, das Stück ist drei bis acht hoch.
        expect((head?.y ?? 99) + 5).toBeLessThanOrEqual(ANVIL.y);
        expect((head?.y ?? -99) + 5).toBeGreaterThan(ANVIL.y - 9);
      }
    }
  });

  it("macht aus demselben Stab fünf verschiedene Dinge, die man schon auf halbem Weg unterscheidet", () => {
    const shapes = (progress: number) => PIECE_KINDS.map((kind) => new Set(pieceCells(kind, progress).map(({ x, y }) => `${x},${y}`)));
    const start = shapes(0);
    for (const shape of start) expect([...shape]).toEqual([...(start[0] ?? [])]);
    const half = shapes(0.6);
    for (const [i, one] of half.entries()) for (const other of half.slice(i + 1)) expect([...one].filter((cell) => !other.has(cell)).length + [...other].filter((cell) => !one.has(cell)).length).toBeGreaterThan(10);
  });

  it("lässt den Hammer nirgends springen, nur im Schlag ist er schnell", () => {
    const step = 0.02;
    const heads = Array.from({ length: Math.floor(SECONDS / step) }, (_, i) => ({ moment: smithAt(i * step), picture: drawSmith(smithAt(i * step)) }));
    const jumps = heads.slice(1).filter(({ moment, picture }, i) => {
      const last = heads[i];
      if (!last?.picture.head || !picture.head || moment.phase === "strike" || last.moment.phase === "strike") return false;
      return Math.hypot(picture.feet + picture.head.x - last.picture.feet - last.picture.head.x, picture.head.y - last.picture.head.y) > 4.5;
    });
    expect(jumps.map(({ moment }) => `${moment.phase} ${moment.seconds.toFixed(2)}`)).toEqual([]);
  });

  it("malt jedes Stück in jedem Augenblick", () => {
    for (const kind of PIECE_KINDS) {
      for (let seconds = 0; seconds <= SECONDS; seconds += 0.25) {
        const moment = smithAt(seconds, kind);
        expect(drawSmith(moment).figure.data.some((value) => value > 0)).toBe(true);
        paintHeat(new Canvas(150, 120, -60, -110), { x: 0, y: 0 }, moment);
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
  it.each(["wet", "dry"] as const)("zeigen die Adern blau statt rosa, im Dunkeln schwächer als im Licht und heller als den Fels daneben (%s)", (tide) => {
    const { lit, dark } = paintCave(tide);
    const [bright, dim] = [lit.toImage(), dark.toImage()];
    expect([bright.width, bright.height]).toEqual([CAVE_WIDTH, CAVE_HEIGHT]);
    const mean = ({ data }: typeof dim, left: number, top: number) => {
      const sum = [0, 0, 0];
      for (let y = top; y < top + 12; y++) for (let x = left; x < left + 12; x++) for (const channel of [0, 1, 2]) sum[channel] = (sum[channel] ?? 0) + (data[(y * CAVE_WIDTH + x) * 4 + channel] ?? 0) / 144;
      const [red = 0, green = 0, blue = 0] = sum;
      return { red, blue, all: red + green + blue };
    };
    // Eine Ader rechts oben, daneben fester Fels.
    const [vein, rock, shown] = [mean(dim, 500, 108), mean(dim, 590, 108), mean(bright, 500, 108)];
    expect(vein.all).toBeGreaterThan(rock.all * 1.3);
    expect(vein.all).toBeLessThan(shown.all * 0.8);
    for (const { red, blue } of [vein, shown]) expect(blue).toBeGreaterThan(red * 1.25);
  });
});
