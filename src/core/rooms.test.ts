import { describe, expect, it } from "vitest";
import type { PumpState } from "../contracts";
import { airAt, roomAt } from "./rooms";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const rows = ["..........", ".kkkkkk...", ".k....k...", ".k....k...", ".k....k...", ".kkhkkk...", "..........", "##########"];
const pump: PumpState = { id: "pumpe-1", kind: "pump", item: "pump", x: 5, y: 4, isRunning: true };
const base = (ids = ["a"]) => testGame(testContent(testMap(rows, { x: 0, y: 6 }, 0)), ids);
const inside = { x: 3.5, y: 5 };

describe("Räume", () => {
  it("sind rundum dicht, auch mit einer Luke im Boden, und die Luke hält das Meer draußen", () => {
    const g = base();
    expect(roomAt(g.world(), { x: 2, y: 2 })).toHaveLength(12);
    expect(g.world().isWet(3, 4)).toBe(false);
    expect(g.world().isWet(3, 5)).toBe(false);
    expect(g.world().isWet(3, 6)).toBe(true);
  });

  it("sind mit einem Loch, unter freiem Himmel oder in der Wand keine", () => {
    const g = base();
    expect(roomAt(g.world(), { x: 9, y: 0 })).toBeNull();
    expect(roomAt(g.world(), { x: 1, y: 1 })).toBeNull();
    g.patch({ tileChanges: [{ x: 6, y: 3, tile: null }] });
    expect(roomAt(g.world(), { x: 2, y: 2 })).toBeNull();
  });

  it("haben höchstens 400 Felder", () => {
    const hall = (width: number) => ["#".repeat(width + 2), ...Array.from({ length: 20 }, () => `#${".".repeat(width)}#`), "#".repeat(width + 2)];
    const roomIn = (width: number) => roomAt(testGame(testContent(testMap(hall(width), { x: 1, y: 1 }))).world(), { x: 1, y: 1 });
    expect(roomIn(20)).toHaveLength(400);
    expect(roomIn(21)).toBeNull();
  });
});

describe("Manometer", () => {
  it("unterscheidet dicht und frisch: Frische Luft gibt es nur mit laufender Pumpe und jemandem im Raum", () => {
    const g = base(["a", "b"]);
    const air = () => airAt(g.state(), g.world(), pump);
    g.patch({ placed: [pump] });
    expect(air()).toEqual({ isTight: true, isFresh: false });
    g.patchPlayer("b", { position: inside });
    expect(air()).toEqual({ isTight: true, isFresh: true });
    g.patchPlayer("b", { presence: "gone" });
    expect(air()).toEqual({ isTight: true, isFresh: false });
    g.patchPlayer("a", { position: inside });
    g.patch({ placed: [{ ...pump, isRunning: false }] });
    expect(air()).toEqual({ isTight: true, isFresh: false });
    g.patch({ placed: [pump], tileChanges: [{ x: 1, y: 3, tile: null }] });
    expect(air()).toEqual({ isTight: false, isFresh: false });
  });
});
