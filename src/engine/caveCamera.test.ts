import { describe, expect, it } from "vitest";
import { testMap, testTiles } from "../core/testContent";
import { createWorld, type World } from "../core/world";
import { createCaveCamera } from "./caveCamera";
import { loadWorld } from "./content";

const FRAME = 1 / 60;
const SCREEN = { columns: 40, rows: 22.5 };
const HALF = 0.9;
const water = { surfaceY: 0, lowering: null, pools: [] };
const worldOf = (rows: readonly string[]) => createWorld(testMap(rows, { x: 0, y: 0 }), testTiles)({ water, tileChanges: [] });

/** Eine Karte ganz aus Fels, 80 breit und 80 hoch, mit offenen Rechtecken darin. */
const carved = (...rooms: readonly (readonly [left: number, top: number, right: number, bottom: number])[]) =>
  worldOf(
    Array.from({ length: 80 }, (_, y) =>
      Array.from({ length: 80 }, (__, x) => (rooms.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom) ? "." : "#")).join(""),
    ),
  );

/** Anteil von oben, bei dem die Füße stehen, wenn die Figur dort zur Ruhe gekommen ist. */
const restingAt = (world: World, x: number, feet: number, screen = SCREEN) =>
  (feet - createCaveCamera().look({ x, y: feet - HALF }, HALF, screen, world, 0)) / screen.rows;

describe("Kamera in Höhlen", () => {
  it("lässt die Figur im Freien in der Mitte", () => {
    expect(restingAt(carved([0, 0, 79, 79]), 40, 40)).toBeCloseTo(0.5 + HALF / SCREEN.rows);
  });

  it("zeigt über dem Boden mehr Raum und weniger Fels, aber höchstens bis 78 %", () => {
    expect(restingAt(carved([0, 20, 79, 39]), 40, 40)).toBeCloseTo(0.78);
    expect(restingAt(carved([0, 36, 79, 39]), 40, 40)).toBeLessThanOrEqual(0.78);
  });

  it("schaut hinunter, wenn der Raum unten liegt, aber mindestens bis 30 %", () => {
    expect(restingAt(carved([10, 36, 70, 39], [0, 41, 79, 70]), 40, 40)).toBeCloseTo(0.3);
  });

  it("schaut im Hafen nicht in den leeren Himmel, folgt aber, wenn jemand hinaufbaut", () => {
    const { map, tiles } = loadWorld();
    const world = createWorld(map, tiles)({ water: { ...water, surfaceY: 11 }, tileChanges: [] });
    const topAt = (feet: number) => createCaveCamera().look({ x: 52, y: feet - HALF }, HALF, SCREEN, world, 0);
    expect([topAt(8), topAt(5.5)]).toEqual([0, 0]);
    expect(topAt(-10)).toBeLessThan(-12);
    expect(topAt(-28)).toBe(world.top);
  });

  it("zeigt nie, was unter oder über der Welt liegt", () => {
    expect(restingAt(carved([0, 60, 79, 77]), 40, 78) * SCREEN.rows).toBeCloseTo(78 - (80 - SCREEN.rows));
    const flat = worldOf(["....", "####"]);
    expect(createCaveCamera().look({ x: 2, y: 0.1 }, HALF, SCREEN, flat, 0)).toBe(0);
  });

  it("gleitet weich, auch wenn sich die Höhle plötzlich öffnet", () => {
    const world = carved([2, 36, 40, 39], [41, 20, 77, 39]);
    const camera = createCaveCamera();
    const shares: number[] = [];
    for (let i = 0; i < 60 * 9; i++) shares.push(40 - camera.look({ x: 8 + i * FRAME * 6, y: 40 - HALF }, HALF, SCREEN, world, i * FRAME));
    const steps = shares.slice(1).map((share, i) => share - (shares[i] ?? 0));
    const turns = steps.slice(1).map((step, i) => Math.abs(step - (steps[i] ?? 0)));
    // Höchstens sechs Felder in der Sekunde, und nie ein Ruck: So schnell läuft auch die Figur.
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(6 * FRAME);
    expect(Math.max(...turns)).toBeLessThan(0.012);
  });

  it("macht jeden Sprung der Figur mit und ist nach dem Versetzen sofort am Platz", () => {
    const world = carved([0, 20, 79, 39], [0, 50, 79, 60]);
    const camera = createCaveCamera();
    const resting = camera.look({ x: 40, y: 40 - HALF }, HALF, SCREEN, world, 0);
    const jumping = camera.look({ x: 40, y: 39.8 - HALF }, HALF, SCREEN, world, FRAME);
    expect(resting - jumping).toBeCloseTo(0.2, 1);
    const moved = camera.look({ x: 20, y: 61 - HALF }, HALF, SCREEN, world, 2 * FRAME);
    expect(moved).toBeCloseTo(61 - restingAt(world, 20, 61) * SCREEN.rows);
  });

  it("kommt sofort zur Ruhe, wenn jemand abbaut oder baut, sonst rutscht das Zielfeld unter der Maus weg", () => {
    const world = carved([2, 36, 40, 39], [41, 20, 77, 39]);
    const camera = createCaveCamera();
    const at = (x: number, i: number, isWorking: boolean) => camera.look({ x, y: 40 - HALF }, HALF, SCREEN, world, i * FRAME, isWorking);
    // Läuft auf die Öffnung zu, bis das Bild gerade am schnellsten gleitet.
    let [i, x, seen, speed] = [0, 8, at(8, 0, false), 0];
    while (speed < 0.05 && i < 600) {
      x += FRAME * 6;
      const next = at(x, ++i, false);
      [speed, seen] = [Math.abs(next - seen), next];
    }
    expect(speed).toBeGreaterThanOrEqual(0.05);
    const start = at(x, ++i, true);
    const working = Array.from({ length: 120 }, () => at(x, ++i, true));
    expect(Math.max(...working.map((top) => Math.abs(top - start)))).toBeLessThan(0.3);
    expect(working.at(-1)).toBeCloseTo(working[20] ?? NaN, 2);
    const later = Array.from({ length: 180 }, () => at(x, ++i, false));
    expect(Math.abs((later.at(-1) ?? 0) - start)).toBeGreaterThan(1);
  });

  it("steht still, solange das Spiel steht", () => {
    const world = carved([2, 36, 40, 39], [41, 20, 77, 39]);
    const camera = createCaveCamera();
    const at = (x: number, seconds: number) => camera.look({ x, y: 40 - HALF }, HALF, SCREEN, world, seconds);
    at(38, 0);
    const paused = at(39, FRAME);
    expect(at(39, FRAME)).toBe(paused);
  });

  // Die vier Stellen aus PR #73. Anteil in der Mitte mit den neuen Höhlen nachgemessen, Mindestwerte unverändert.
  it.each([
    ["Höhlengang Mitte", 45, 23, 0.48, 0.54],
    ["Höhlengang Ost", 60, 23, 0.43, 0.45],
    ["Schacht", 61, 19, 0.48, 0.55],
    ["am Kiel", 86, 27, 0.42, 0.6],
  ])("zeigt im Riff deutlich mehr offene Felder als mit der Figur in der Mitte: %s", (_, x, feet, middle, share) => {
    const { map, tiles } = loadWorld();
    const world = createWorld(map, tiles)({ water: { ...water, surfaceY: 31 }, tileChanges: [] });
    const openFrom = (top: number) => {
      const left = Math.max(0, Math.min(world.width - 40, Math.round(x - 20)));
      let open = 0;
      for (let y = Math.round(top); y < Math.round(top + 22.5); y++) for (let column = left; column < left + 40; column++) if (!world.isSolid(column, y)) open++;
      return open / (40 * 22);
    };
    const before = Math.min(world.height - 22.5, feet - HALF - 11.25);
    const top = createCaveCamera().look({ x, y: feet - HALF }, HALF, SCREEN, world, 0);
    expect(openFrom(before)).toBeCloseTo(middle, 1);
    expect(openFrom(top)).toBeGreaterThanOrEqual(share);
  });
});
