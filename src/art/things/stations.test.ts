import { describe, expect, it } from "vitest";
import { TILE_SIZE, type PixelImage, type StationPicture } from "../../contracts";
import { art } from "..";
import { drawItem, drawStation } from "../icons";
import { Canvas } from "../stilprobe/pixels";
import { BENCH_WIDTH, FORGE, FORGE_WIDTH, paintBench, paintFire, paintForge, type Tier } from "./stations";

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

describe("Werkbank und Esse", () => {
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

const picture = (station: string, level: number, isBusy = false): StationPicture => {
  const drawn = art.drawStation?.(station, level, isBusy);
  if (!drawn) throw new Error(`${station} hat kein Bild`);
  return drawn;
};
const same = (one: PixelImage | undefined, other: PixelImage | undefined) => one?.data.every((value, index) => value === other?.data[index]) ?? false;
/** Deckende Punkte, zu hell für Holz, Stein und Eisen. */
const glowing = ({ data }: PixelImage) => data.filter((_, index) => index % 4 === 3 && (data[index] ?? 0) > 0).length;

describe("Werkplätze zum Hinstellen", () => {
  const all = (["workbench", FORGE] as const).flatMap((station) => TIERS.flatMap((tier) => [false, true].map((isBusy) => ({ station, tier, isBusy }))));

  it.each(all)("$station, Stufe $tier, in Arbeit $isBusy: alle Bilder passen aufeinander und stehen auf dem Boden", ({ station, tier, isBusy }) => {
    const { frames, lights, left } = picture(station, tier, isBusy);
    const first = frames[0];
    expect(first).toBeDefined();
    for (const { width, height } of [...frames, ...lights]) expect([width, height]).toEqual([first?.width, first?.height]);
    expect([0, frames.length]).toContain(lights.length);
    expect(left).toBeLessThanOrEqual(0);
    // Die Beine reichen bis zur untersten Zeile, und rundum schneidet nichts ab.
    for (const { width, height, data } of frames) {
      const isFilled = (x: number, y: number) => (data[(y * width + x) * 4 + 3] ?? 0) > 0;
      expect(Array.from({ length: width }, (_, x) => isFilled(x, height - 1))).toContain(true);
      expect(Array.from({ length: width }, (_, x) => isFilled(x, 0))).not.toContain(true);
      expect(Array.from({ length: height }, (_, y) => isFilled(0, y) || isFilled(width - 1, y))).not.toContain(true);
    }
  });

  it("bewegen sich, wenn jemand arbeitet, und die Bank steht sonst still", () => {
    for (const tier of TIERS) {
      expect(picture("workbench", tier).frames).toHaveLength(1);
      for (const station of ["workbench", FORGE]) {
        const { frames } = picture(station, tier, true);
        const moving = frames.filter((frame, index) => !same(frame, frames[(index + 1) % frames.length]));
        expect(moving.length).toBeGreaterThan(frames.length * 0.6);
      }
    }
  });

  it("das Feuer glimmt immer und brennt höher, wenn jemand arbeitet", () => {
    for (const tier of TIERS) {
      const most = (isBusy: boolean) => Math.max(...picture(FORGE, tier, isBusy).lights.map(glowing));
      const least = Math.min(...picture(FORGE, tier).lights.map(glowing));
      expect(least).toBeGreaterThan(10);
      expect(most(true)).toBeGreaterThan(most(false) * 1.2);
      expect(picture(FORGE, tier, true).shine?.reach ?? 0).toBeGreaterThan(picture(FORGE, tier).shine?.reach ?? 0);
    }
  });

  it("eine Lampe hat die Bank erst ab Stufe 2", () => {
    expect([picture("workbench", 1).lights.length, picture("workbench", 1).shine]).toEqual([0, null]);
    for (const tier of [2, 3]) {
      const { lights, shine } = picture("workbench", tier);
      expect(lights.map(glowing)[0]).toBeGreaterThan(0);
      expect(shine?.reach).toBeGreaterThan(2);
    }
  });

  it("jede Stufe sieht anders aus, eine höhere als die letzte wie diese", () => {
    for (const station of ["workbench", FORGE]) {
      const [one, two, three, four] = [1, 2, 3, 4].map((level) => picture(station, level).frames[0]);
      expect([same(one, two), same(two, three), same(three, four)]).toEqual([false, false, true]);
    }
  });

  it("ohne Bild gibt es null, und in der Tasche liegt ihr eigenes Zeichen", () => {
    expect(art.drawStation?.("kitchen", 1, false)).toBeNull();
    for (const station of ["workbench", FORGE]) {
      const icon = drawItem({ id: `mein-${station}`, kind: "fixture", sets: "station", bench: { station, width: 2, upgrades: [] } });
      expect(same(icon, drawStation(station) ?? undefined)).toBe(true);
    }
  });
});
