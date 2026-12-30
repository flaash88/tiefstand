import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { isPresentFor } from "./objects";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const find: MapObject = { id: "fund", kind: "pickup", x: 3, y: 2, contents: { item: "bottle", count: 1 }, forEach: true };
const content = testContent(testMap(["......", "......", "......", "######"], { x: 2, y: 2 }, 100, [find]));

describe("Funde", () => {
  it("bekommt jeder Spieler genau einmal", () => {
    const g = testGame(content, ["a", "b"]);
    for (const id of ["a", "a", "b", "b"]) g.press(id, { interact: true });
    expect(g.heard("itemCollected")).toMatchObject([{ player: "a", item: "bottle" }, { player: "b", item: "bottle" }]);
    expect(g.player("a").inventory.counts).toEqual({ bottle: 1 });
    expect(g.player("b").inventory.counts).toEqual({ bottle: 1 });
  });

  it("sind danach nur für diesen Spieler weg", () => {
    const g = testGame(content, ["a", "b"]);
    g.press("a", { interact: true });
    expect([g.focus("a").nearbyObject, g.focus("b").nearbyObject]).toEqual([null, "fund"]);
    expect(["a", "b"].map((id) => isPresentFor(g.state(), g.player(id), find))).toEqual([false, true]);
  });

  it("zählen für Bedingungen als aufgehoben, sobald einer sie hat", () => {
    const g = testGame(content, ["a", "b"]);
    g.press("a", { interact: true });
    g.press("b", { interact: true });
    expect(g.state().progress.collectedPickups).toEqual(["fund"]);
  });
});
