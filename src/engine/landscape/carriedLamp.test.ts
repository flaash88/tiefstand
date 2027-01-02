import { describe, expect, it } from "vitest";
import { testContent, testMap } from "../../core/testContent";
import { testGame } from "../../core/testGame";
import { createCarriedLamp } from "./carriedLamp";
import { brightnessAt, drawLampLight, spreadLamp } from "./lamps";

const worldOf = (rows: readonly string[]) => testGame(testContent(testMap(rows, { x: 0, y: 0 }, 100))).world();
const OPEN = Array.from({ length: 15 }, () => ".".repeat(24));
const fields = (rows: readonly string[]) => rows.flatMap((row, y) => Array.from(row, (_, x) => ({ x: x + 0.5, y: y + 0.5 })));

describe("Licht an der Figur", () => {
  it("leuchtet mitten in einem Feld genau wie eine Laterne dort", () => {
    const world = worldOf(OPEN);
    const carried = createCarriedLamp().shine(world, null, { x: 10.5, y: 7.5 }, 5).light;
    const lantern = spreadLamp(world, { x: 10, y: 7, reach: 5 });
    expect(fields(OPEN).map(({ x, y }) => brightnessAt(carried, x, y))).toEqual(fields(OPEN).map(({ x, y }) => brightnessAt(lantern, x, y)));
  });

  it("gleitet mit, statt von Feld zu Feld zu springen, auch an Wänden vorbei", () => {
    const rows = [...OPEN.slice(0, 9), "#########...############", ...OPEN.slice(10)];
    const world = worldOf(rows);
    const lamp = createCarriedLamp();
    const along = Array.from({ length: 97 }, (_, i) => lamp.shine(world, null, { x: 7 + i / 16, y: 8.3 }, 5).light);
    const jumps = along.slice(1).map((light, i) => Math.max(...fields(rows).map(({ x, y }) => Math.abs(brightnessAt(light, x, y) - brightnessAt(along[i] ?? light, x, y)))));
    expect(Math.max(...jumps)).toBeGreaterThan(0);
    // Ein Bildpunkt Weg ist ein Sechzehntel Feld. Ein Sprung über ein ganzes Feld wären 1/6.
    expect(Math.max(...jumps)).toBeLessThan(0.03);
  });

  it("scheint nicht durch Wände, auch nicht dicht davor", () => {
    const rows = ["....#....", "....#....", "....#....", "....#....", "....#...."];
    const { light } = createCarriedLamp().shine(worldOf(rows), null, { x: 3.9, y: 2.5 }, 5);
    expect(brightnessAt(light, 3.5, 2.5)).toBeGreaterThan(0.8);
    expect(brightnessAt(light, 4.5, 2.5)).toBeGreaterThan(0);
    expect([5.5, 6.5].map((x) => brightnessAt(light, x, 2.5))).toEqual([0, 0]);
  });

  it("leckt nicht schräg durch eine Ecke, wo beide Seiten zu sind", () => {
    const { light } = createCarriedLamp().shine(worldOf(["..#...", "..#...", "##....", "......"]), null, { x: 1.9, y: 1.9 }, 4);
    expect(brightnessAt(light, 3.5, 3.5)).toBe(0);
  });

  it("merkt, wenn eine Wand weg ist", () => {
    const lamp = createCarriedLamp();
    const at = { x: 2.5, y: 0.5 };
    expect(brightnessAt(lamp.shine(worldOf(["...#..."]), [], at, 4).light, 4.5, 0.5)).toBe(0);
    expect(brightnessAt(lamp.shine(worldOf(["......."]), [], at, 4).light, 4.5, 0.5)).toBeGreaterThan(0);
  });

  it("weiß, wie wenig Tageslicht dort hinkommt", () => {
    const rows = ["........", "........", "######..", "........", "########"];
    const world = worldOf(rows);
    const lamp = createCarriedLamp();
    expect(lamp.shine(world, null, { x: 2.5, y: 1.5 }, 4).gloom).toBeLessThan(0.2);
    const under = lamp.shine(world, null, { x: 1.5, y: 3.5 }, 4).gloom;
    expect(under).toBeGreaterThan(lamp.shine(world, null, { x: 5.5, y: 3.5 }, 4).gloom);
  });

  it("malt in ein vorhandenes Bild dasselbe wie in ein neues", () => {
    const world = worldOf(OPEN);
    const lamp = createCarriedLamp();
    const first = drawLampLight(lamp.shine(world, null, { x: 10.2, y: 7.5 }, 5).light);
    const { light } = lamp.shine(world, null, { x: 10.8, y: 7.1 }, 5);
    expect(drawLampLight(light, first).data).toEqual(drawLampLight(light).data);
  });
});
