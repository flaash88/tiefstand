import { describe, expect, it } from "vitest";
import { loadWorld } from "../engine/content";
import { createSoloSession } from "../core/soloSession";
import { carriedGroups, stepped, usesOf } from "./carried";
import { ownPlayer } from "./views";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const carrying = (counts: Record<string, number>) => ({ ...start, inventory: { counts } });

describe("Tasche", () => {
  const all = carrying({ driftwood: 6, "sluice-bracket": 2, ladder: 3, pickaxe: 1, "air-pouch": 1, "algae-soup": 1, "boat-hook": 1 });
  it("ordnet in denselben Gruppen wie das Craften, Halterungen beim Material", () => {
    expect(carriedGroups(content, all).map(({ id, items }) => [id, ...items])).toEqual([
      ["tool", "pickaxe"],
      ["diving", "air-pouch"],
      ["weapon", "boat-hook"],
      ["building", "ladder"],
      ["food", "algae-soup"],
      ["material", "driftwood", "sluice-bracket"],
    ]);
    expect(carriedGroups(content, carrying({}))).toEqual([]);
  });
  it("sucht im Namen", () => {
    expect(carriedGroups(content, all, "HOLZ")).toEqual([{ id: "material", items: ["driftwood"] }]);
    expect(carriedGroups(content, all, "wolke")).toEqual([]);
  });
  it("weiß, wofür man etwas braucht", () => {
    expect(usesOf(content, "driftwood")).toContainEqual({ recipe: content.recipes.find(({ id }) => id === "ladder"), need: 1 });
    expect(usesOf(content, "ladder")).toEqual([]);
  });
});

describe("Mit den Pfeiltasten durch die Felder", () => {
  // Zwei kleine Gruppen nebeneinander, darunter eine mit fünf Feldern in zwei Reihen.
  const spots = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }, { x: 3, y: 5 }, { x: 0, y: 7 }];
  it("seitlich der Reihe nach, hinauf und hinunter zum nächstgelegenen", () => {
    expect([stepped(spots, 1, "right"), stepped(spots, 2, "left")]).toEqual([2, 1]);
    expect([stepped(spots, 1, "down"), stepped(spots, 5, "down"), stepped(spots, 5, "up"), stepped(spots, 6, "up")]).toEqual([4, 6, 1, 2]);
  });
  it("bleibt an den Enden stehen und beginnt vorn", () => {
    expect([stepped(spots, 0, "left"), stepped(spots, 0, "up"), stepped(spots, 6, "right"), stepped(spots, 6, "down")]).toEqual([0, 0, 6, 6]);
    expect([stepped(spots, -1, "down"), stepped(spots, 3, "first"), stepped(spots, 3, "last")]).toEqual([0, 0, 6]);
  });
});
