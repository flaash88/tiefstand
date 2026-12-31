import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 3, height: 4 };
const table: MapObject = { id: "t", kind: "prop", x: 1, y: 2, look: "sewing-table", usable: true, when: [{ is: "stationBuilt", station: "table" }] };

function workshop(counts: Record<string, number>, ids?: string[]) {
  const content = testContent(testMap(["........", "........", "........", "########"], { x: 1, y: 2 }, 100, [harbor, table]), {
    stations: [{ id: "table", cost: [{ item: "chalk", count: 2 }] }],
    recipes: [{ id: "bottle", station: "harbor", needs: "table", cost: [{ item: "ore", count: 1 }], result: { item: "bottle", count: 1 } }],
  });
  const g = testGame(content, ids);
  g.give("a", counts);
  return g;
}

describe("Werkplätze im Hafen", () => {
  it("steht nach dem Aufbauen für alle da, und was ihn braucht, lässt sich craften", () => {
    const g = workshop({ chalk: 3, ore: 1 }, ["a", "b"]);
    g.command("a", { type: "craft", recipe: "bottle" });
    expect(g.rejections()).toEqual(["wrongPlace"]);
    g.command("a", { type: "buildStation", station: "table" });
    expect(g.state().progress.stations).toEqual(["table"]);
    expect(g.counts()).toEqual({ chalk: 1, ore: 1 });
    expect(g.heard("stationBuilt")).toEqual([{ player: "a", station: "table" }]);
    g.command("a", { type: "craft", recipe: "bottle" });
    expect(g.counts()).toEqual({ chalk: 1, bottle: 1 });
    g.give("b", { ore: 1 });
    g.command("b", { type: "craft", recipe: "bottle" });
    expect(g.counts("b")).toEqual({ bottle: 1 });
  });

  it("geht nur einmal, nur im Hafen und nur mit allem Material", () => {
    const g = workshop({ chalk: 1 });
    g.command("a", { type: "buildStation", station: "anvil" });
    g.command("a", { type: "buildStation", station: "table" });
    g.give("a", { chalk: 9 });
    g.patchPlayer("a", { position: { x: 6.5, y: 3 } });
    g.command("a", { type: "buildStation", station: "table" });
    g.patchPlayer("a", { position: { x: 1.5, y: 3 } });
    g.command("a", { type: "buildStation", station: "table" });
    g.command("a", { type: "buildStation", station: "table" });
    expect(g.rejections()).toEqual(["unknownId", "missingItems", "wrongPlace", "alreadyDone"]);
    expect(g.counts()).toEqual({ chalk: 7 });
  });

  it("kann Dinge erst sichtbar machen, wenn er steht", () => {
    const g = workshop({ chalk: 2 });
    expect(g.focus().nearbyObject).toBeNull();
    g.command("a", { type: "buildStation", station: "table" });
    expect(g.focus().nearbyObject).toBe("t");
  });
});
