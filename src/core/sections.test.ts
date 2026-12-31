import { describe, expect, it } from "vitest";
import type { MapFile, MapObject } from "../contracts";
import { joinSections } from "./sections";
import { testTiles } from "./testContent";
import { createWorld } from "./world";

const section = (id: string, rows: readonly string[], rest: Partial<MapFile> = {}): MapFile => ({
  id,
  name: id,
  stage: 1,
  startSurfaceY: 1,
  legend: { "#": "rock" },
  rows,
  objects: [],
  ...rest,
});
const middle = section("mitte", ["...", "...", "###"], { objects: [{ id: "start", kind: "spawn", x: 1, y: 1 }] });
const worldOf = (map: MapFile) => createWorld(map, testTiles)({ water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] }, tileChanges: [] });

describe("Karte aus Abschnitten", () => {
  it("lässt den ersten Abschnitt, wo er ist, und legt offenen Himmel darüber", () => {
    const map = joinSections([middle], 30);
    expect([map.id, map.startSurfaceY, map.x, map.y]).toEqual(["mitte", 1, 0, -30]);
    expect(map.objects).toEqual(middle.objects);
    const world = worldOf(map);
    expect([world.left, world.top, world.width, world.height]).toEqual([0, -30, 3, 3]);
    expect([world.isSolid(0, 2), world.isSolid(0, 1), world.isSolid(0, -30), world.isSolid(0, -31)]).toEqual([true, false, false, true]);
  });

  it("zählt nach links negativ und verschiebt alles, was ein Abschnitt nennt", () => {
    const objects: MapObject[] = [
      { id: "tor", kind: "sluice", x: 1, y: 2, entrance: { x: 0, y: 2 }, repairCost: [], lowersToY: 3, saltY: 5 },
      { id: "kiste", kind: "pickup", x: 0, y: 1, contents: { item: "chalk", count: 1 } },
    ];
    const west = section("west", ["..", "..", "..", "##"], {
      x: -2,
      y: -1,
      startSurfaceY: 2,
      objects,
      zones: [{ id: "kern", kind: "core", x: 1, y: 3, width: 1, height: 1 }],
    });
    const map = joinSections([middle, west], 5);
    expect([map.x, map.y]).toEqual([-2, -5]);
    expect(map.objects).toEqual([
      ...middle.objects,
      { id: "tor", kind: "sluice", x: -1, y: 1, entrance: { x: -2, y: 1 }, repairCost: [], lowersToY: 2, saltY: 4 },
      { id: "kiste", kind: "pickup", x: -2, y: 0, contents: { item: "chalk", count: 1 } },
    ]);
    expect(map.zones).toEqual([{ id: "kern", kind: "core", x: -1, y: 2, width: 1, height: 1 }]);
    expect(map.sections).toEqual([middle, west]);
    const world = worldOf(map);
    expect([world.tileAt(-2, 2), world.tileAt(-1, 1), world.tileAt(0, 2)]).toEqual(["rock", null, "rock"]);
  });

  it("verschiebt mit einem Boss auch seine ganze Arena", () => {
    const area = { x: 0, y: 1, width: 2, height: 1 };
    const boss: MapObject = {
      id: "gross", kind: "boss", boss: "riese", x: 1, y: 2, arena: area, floor: { from: 0, to: 2 }, outside: { x: 0, y: 2 }, pillars: [0.5, 1],
      basin: area, building: area, homeX: 1.5, grazing: [{ x: 1, y: 1 }],
    };
    const west = section("west", ["..", "..", "..", "##"], { x: -2, y: -1, startSurfaceY: 2, objects: [boss] });
    const there = { ...area, x: -2, y: 0 };
    expect(joinSections([middle, west], 5).objects.at(-1)).toEqual({
      id: "gross", kind: "boss", boss: "riese", x: -1, y: 1, arena: there, floor: { from: -2, to: 0 }, outside: { x: -2, y: 1 }, pillars: [-1.5, -1],
      basin: there, building: there, homeX: -0.5, grazing: [{ x: -1, y: 0 }],
    });
  });

  it("verschiebt mit einem Handrad auch sein Becken", () => {
    const basin = { x: 0, y: 1, width: 1, height: 1 };
    const west = section("west", ["..", "..", "..", "##"], { x: -2, y: -1, startSurfaceY: 2, objects: [{ id: "rad", kind: "wheel", x: 1, y: 2, basin, seconds: 4 }] });
    expect(joinSections([middle, west], 5).objects.at(-1)).toEqual({ id: "rad", kind: "wheel", x: -1, y: 1, basin: { ...basin, x: -2, y: 0 }, seconds: 4 });
  });

  it("füllt unter einem kürzeren Abschnitt mit dessen unterster Reihe auf", () => {
    const deep = section("ost", ["..", "..", "##", "..", "#."], { x: 3 });
    const world = worldOf(joinSections([middle, deep], 0));
    expect(world.height).toBe(5);
    expect([world.isSolid(1, 3), world.isSolid(1, 4), world.isSolid(3, 3), world.isSolid(4, 4)]).toEqual([true, true, false, false]);
  });

  it("stellt Abschnitte auch untereinander", () => {
    const world = worldOf(joinSections([middle, section("tief", ["#.#", "###"], { y: 3, startSurfaceY: -2 })], 0));
    expect([world.isSolid(1, 2), world.isSolid(1, 3), world.isSolid(1, 4)]).toEqual([true, false, true]);
  });

  it("verträgt, dass dasselbe Zeichen in zwei Abschnitten etwas anderes heißt", () => {
    const west = section("west", ["..", "..", "K#"], { x: -2, legend: { "#": "chalk", K: "rock" } });
    const world = worldOf(joinSections([middle, west], 0));
    expect([world.tileAt(-2, 2), world.tileAt(-1, 2), world.tileAt(0, 2)]).toEqual(["rock", "chalk", "rock"]);
  });

  it.each<[string, MapFile, RegExp]>([
    ["überschneiden", section("west", ["..", "..", "##"], { x: -1 }), /west.*mitte|mitte.*west/],
    ["eine Lücke lassen", section("west", ["..", "..", "##"], { x: -4 }), /x=-2/],
    ["einen anderen Meeresspiegel haben", section("west", ["..", "..", "##"], { x: -2, startSurfaceY: 2 }), /Meeresspiegel/],
    ["dieselbe Objekt-Kennung benutzen", section("west", ["..", "..", "##"], { x: -2, objects: middle.objects }), /start/],
    ["ungleich lange Reihen haben", section("west", ["..", ".", "##"], { x: -2 }), /west.*Zeile 1/],
  ])("lehnt Abschnitte ab, die %s", (_, wrong, message) => {
    expect(() => joinSections([middle, wrong], 0)).toThrow(message);
  });
});

describe("Welt mit negativen Feldern", () => {
  const map = section("w", [".....", ".....", "#...#", "#####"], { x: -3, y: -2, startSurfaceY: -1, legend: { "#": "rock", H: "ladder" } });

  it("findet jedes Feld über seine Nummer wieder", () => {
    const world = worldOf(map);
    const numbers = new Set<number>();
    for (let y = -2; y < 2; y++) {
      for (let x = -3; x < 2; x++) {
        expect(world.tileOf(world.indexOf(x, y))).toEqual({ x, y });
        numbers.add(world.indexOf(x, y));
      }
    }
    expect([...numbers].toSorted((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });

  it("ist am linken Rand nass und merkt sich Änderungen links von 0", () => {
    const worldAt = createWorld(map, testTiles);
    const world = worldAt({ water: { surfaceY: -1, lowering: null, pools: [] }, tileChanges: [{ x: -2, y: 0, tile: "rock" }] });
    expect([world.isWet(-3, -2), world.isWet(-3, -1), world.isWet(-2, 0), world.isWet(-1, 0)]).toEqual([false, true, false, true]);
    expect([world.tileAt(-2, 0), world.tileAt(-3, 0), world.isInside(-4, 0)]).toEqual(["rock", "rock", false]);
  });
});
