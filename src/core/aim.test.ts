import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const game = (rows: string[], spawn: { x: number; y: number }, objects: MapObject[] = []) => {
  const g = testGame(testContent(testMap(rows, spawn, 100, objects)));
  g.step();
  return g;
};
/** Mitte eines Feldes. */
const at = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

describe("Abbauen mit Zielpunkt", () => {
  const ROOM = [".......", "...k...", "...k...", "kkkkkkk", "#######"];

  it("trifft genau das Feld unter dem Zielpunkt, nicht das nächste", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    g.run(0.6, { a: { aim: at(3, 2), mine: true } });
    expect([g.world().tileAt(3, 1), g.world().tileAt(3, 2)]).toEqual(["chalk", null]);
  });

  it("geht auch schräg und hinter dem Rücken, die Figur dreht sich dabei um", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    expect(g.player().facing).toBe("right");
    g.step({ a: { aim: at(1, 3) } });
    expect(g.focus().targetTile).toEqual({ x: 1, y: 3 });
    expect(g.player().facing).toBe("right");
    g.run(0.6, { a: { aim: at(1, 3), mine: true } });
    expect(g.player().facing).toBe("left");
    expect(g.world().tileAt(1, 3)).toBeNull();
  });

  it("dreht die Figur nicht, wenn der Zielpunkt über oder unter ihr liegt", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    g.step({ a: { aim: { x: 2.3, y: 3.5 }, mine: true } });
    expect(g.player().facing).toBe("right");
  });

  it("trifft nichts außer Reichweite, durch Fels, im Leeren oder außerhalb der Welt", () => {
    const g = game(["..k....", ".......", ".......", ".......", "....k.#", "...###k", "#######"], { x: 1, y: 4 });
    const target = (x: number, y: number) => {
      g.step({ a: { aim: { x, y } } });
      return g.focus().targetTile;
    };
    expect(target(2.5, 0.5)).toBeNull();
    expect(target(4.5, 4.5)).toBeNull();
    expect(target(2.5, 3.5)).toBeNull();
    for (const outside of [-5, 999, NaN, Infinity]) expect(target(outside, outside)).toBeNull();
    const wall = game(["......", "..#k..", "..#k..", "######"], { x: 1, y: 2 });
    wall.step({ a: { aim: at(3, 2) } });
    expect(wall.focus().targetTile).toBeNull();
  });

  it("zielt ohne Zielpunkt wieder von selbst", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    g.step({ a: { aim: at(5, 0) } });
    expect(g.focus().targetTile).toBeNull();
    g.step();
    expect(g.focus().targetTile).toEqual({ x: 3, y: 1 });
  });
});

describe("Bauen mit Zielpunkt", () => {
  const ROOM = [".......", ".......", ".......", "#######"];
  const builder = (item = "block", count = 9) => {
    const g = game(ROOM, { x: 3, y: 2 });
    g.give("a", { [item]: count });
    g.command("a", { type: "selectPlaceable", item });
    return g;
  };

  it("setzt genau unter den Zielpunkt, wenn dort Halt ist", () => {
    const g = builder();
    g.step({ a: { aim: at(5, 1) } });
    expect(g.focus().targetTile).toBeNull();
    g.step({ a: { aim: at(5, 2) } });
    expect(g.focus().targetTile).toEqual({ x: 5, y: 2 });
    g.step({ a: { aim: at(5, 2), build: true } });
    expect(g.world().tileAt(5, 2)).toBe("chalk");
  });

  it("setzt beim Halten auf jedes neue Feld, über das der Zielpunkt fährt", () => {
    const g = builder("block", 3);
    for (const [x, y] of [[4, 2], [5, 2], [5, 1], [4, 1]] as const) g.run(0.1, { a: { aim: at(x, y), build: true } });
    expect(g.heard("tileBuilt").map(({ x, y }) => [x, y])).toEqual([[4, 2], [5, 2], [5, 1]]);
    expect(g.player().selectedPlaceable).toBeNull();
  });

  it("setzt ohne Zielpunkt weiter nur einmal je Druck", () => {
    const g = builder();
    g.run(0.5, { a: { build: true } });
    expect(g.heard("tileBuilt")).toHaveLength(1);
  });

  it("mauert niemanden ein", () => {
    const g = builder();
    g.step({ a: { aim: at(3, 2), build: true } });
    expect(g.heard("tileBuilt")).toEqual([]);
  });

  it("zeigt über einer Kachel, was Abbauen träfe, auch mit einem Bauteil in der Hand", () => {
    const g = game(["......", "......", "...k..", "######"], { x: 2, y: 2 });
    g.give("a", { block: 1 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.step({ a: { aim: at(3, 2) } });
    expect(g.focus().targetTile).toEqual({ x: 3, y: 2 });
  });
});

describe("Benutzen mit Zielpunkt", () => {
  const chest = (id: string, x: number): MapObject => ({ id, kind: "pickup", x, y: 1, contents: { item: "chalk", count: 1 } });
  const room = () => game([".......", ".......", "#######"], { x: 2, y: 1 }, [chest("nah", 3), chest("weiter", 4), chest("fern", 6)]);

  it("nimmt das Objekt unter dem Zielpunkt vor dem nächsten", () => {
    const g = room();
    expect(g.focus()).toMatchObject({ nearbyObject: "nah", aimedObject: null });
    g.step({ a: { aim: at(4, 1), interact: true } });
    expect(g.heard("objectUsed").map(({ object }) => object)).toEqual(["weiter"]);
  });

  it("nimmt sonst weiter das nächste, damit die Taste auch mit der Maus in der Hand geht", () => {
    const g = room();
    g.step({ a: { aim: at(6, 1) } });
    expect(g.focus()).toMatchObject({ nearbyObject: "nah", aimedObject: null });
    g.step({ a: { aim: at(4, 1) } });
    expect(g.focus()).toMatchObject({ nearbyObject: "weiter", aimedObject: "weiter" });
  });
});
