import { describe, expect, it } from "vitest";
import { testContent, testMap } from "../../core/testContent";
import { testGame } from "../../core/testGame";
import { brightnessAt, carriedShare, drawLampLight, lampsIn, shareOf, spreadLamp } from "./lamps";

const worldOf = (rows: readonly string[]) => testGame(testContent({ ...testMap(rows, { x: 0, y: 0 }, 100), legend: { "#": "rock", L: "lamp", D: "door", T: "door-top", O: "door-open", P: "door-open-top" } })).world();
const whole = { left: 0, top: 0, right: 20, bottom: 10 };

function lightOf(rows: readonly string[]) {
  const world = worldOf(rows);
  const [lamp] = lampsIn(world, whole);
  if (!lamp) throw new Error("Keine Lampe da");
  const { left, top, size, values } = spreadLamp(world, lamp);
  return (x: number, y: number) => values[(y - top) * size + x - left] ?? 0;
}

describe("Licht einer Laterne", () => {
  it("ist bei ihr am hellsten und reicht so weit wie angegeben", () => {
    const light = lightOf([".".repeat(20), "..........L.........", ".".repeat(20)]);
    expect(light(10, 1)).toBe(1);
    expect([9, 8, 7, 6, 5].map((x) => light(x, 1))).toEqual([9, 8, 7, 6, 5].map((x) => light(20 - x, 1)));
    expect(light(8, 1)).toBeLessThan(light(9, 1));
    expect(light(5, 1)).toBeGreaterThan(0);
    expect(light(3, 1)).toBe(0);
  });

  it("geht nicht durch Wände, erhellt sie aber von ihrer Seite, und geht um die Ecke", () => {
    const closed = lightOf(["......##..", "....L.##..", "......##..", "########.."]);
    expect(closed(6, 1)).toBeGreaterThan(0);
    expect([closed(7, 1), closed(8, 1)]).toEqual([0, 0]);
    const light = lightOf(["......#...", "....L.#...", "......#...", "..........", "......#..."]);
    const straight = lightOf(["..........", "....L.....", "..........", "..........", ".........."]);
    expect(light(7, 3)).toBeGreaterThan(0);
    expect(light(8, 2)).toBeLessThan(straight(8, 2));
  });

  it("fällt durch die offene Tür, nicht durch die geschlossene", () => {
    const [closed, open] = [["T", "D"], ["P", "O"]].map(([top, bottom]) => lightOf(["########", `...${top}....`, `.L.${bottom}....`, "########"]));
    expect(closed?.(4, 2)).toBe(0);
    expect(open?.(4, 2)).toBeGreaterThan(0);
  });

  it("findet auch Lampen knapp außerhalb des Bildes, die noch hineinleuchten", () => {
    const world = worldOf([`L${".".repeat(19)}`]);
    expect(lampsIn(world, { left: 4, top: 0, right: 9, bottom: 0 })).toHaveLength(1);
    expect(lampsIn(world, { left: 9, top: 0, right: 12, bottom: 0 })).toHaveLength(0);
  });

  it("wird zu einem Bild ohne harte Feldgrenzen, am Rand durchsichtig", () => {
    const world = worldOf([...Array.from({ length: 8 }, () => ".".repeat(20)), "........L...........", ...Array.from({ length: 8 }, () => ".".repeat(20))]);
    const [lamp] = lampsIn(world, whole);
    const { width, height, data } = drawLampLight(spreadLamp(world, lamp!));
    const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
    expect(alpha(width / 2, height / 2)).toBeGreaterThan(200);
    expect(Array.from({ length: width }, (_, i) => alpha(i, 0) + alpha(0, i)).every((value) => value === 0)).toBe(true);
    const line = Array.from({ length: width / 2 }, (_, x) => alpha(x, height / 2));
    expect(new Set(line).size).toBeGreaterThan(4);
  });

  it("teilen sich mehrere, damit eine Reihe nicht heller wird als eine einzelne", () => {
    const shares = (row: string) => {
      const world = worldOf([row]);
      const lights = lampsIn(world, whole).map((lamp) => spreadLamp(world, lamp));
      return lights.map((light) => shareOf(light, lights));
    };
    expect(shares("..L.................")).toEqual([1]);
    const [left = 0, right = 0] = shares("..L..L..............");
    expect(left).toBeCloseTo(right);
    expect(left).toBeGreaterThan(0.5);
    expect(left).toBeLessThan(1);
    expect(Math.max(...shares("..L.L.L.L.L.L.L.L..."))).toBeLessThan(0.5);
  });

  it("teilen sich nichts durch eine Wand oder über die Reichweite hinaus", () => {
    const world = worldOf(["....#....", "..L.#.L..", "....#...."]);
    const lights = lampsIn(world, whole).map((lamp) => spreadLamp(world, lamp));
    expect(lights.map((light) => shareOf(light, lights))).toEqual([1, 1]);
  });
});

describe("Licht an der Figur neben anderem Licht", () => {
  it("nimmt sich neben einer Laterne zurück, damit es nicht greller wird", () => {
    const world = worldOf(["..L................."]);
    const lights = lampsIn(world, whole).map((lamp) => spreadLamp(world, lamp));
    const at = (x: number) => carriedShare(lights.reduce((sum, light) => sum + brightnessAt(light, x, 0.5), 0), 0);
    expect(at(2.5)).toBe(0);
    expect(at(4.5)).toBeGreaterThan(0);
    expect(at(4.5)).toBeLessThan(at(5.5));
    expect(at(15.5)).toBe(1);
  });

  it("teilen sich zwei Figuren, die beisammenstehen", () => {
    expect(carriedShare(0, 1)).toBe(0.5);
    expect(carriedShare(0, 0)).toBe(1);
  });
});
