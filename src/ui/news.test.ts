import { describe, expect, it } from "vitest";
import type { RecipeDef } from "../contracts";
import { firstMemories, firstSeen, newsOf } from "./news";

const recipe = (id: string, ...cost: readonly string[]): RecipeDef => ({ id, station: "anywhere", cost: cost.map((item) => ({ item, count: 2 })), result: { item: id, count: 1 } });
const content = { recipes: [recipe("leiter", "holz"), recipe("hacke", "holz", "kalk")] };
const bag = (counts: Record<string, number>) => ({ counts });
const NOTHING = { owned: [], items: [], recipes: [] };

describe("Punkt an Neuem", () => {
  it("trägt am Anfang nichts, auch nicht in einem alten Stand", () => {
    const first = firstMemories(content, bag({ holz: 3, kalk: 0 }));
    expect(first).toMatchObject({ owned: ["holz"], items: ["holz"], recipes: ["leiter"] });
    expect(newsOf(content, first, bag({ holz: 3 }))).toEqual({ items: new Set(), recipes: new Set() });
  });

  it("bekommt ein Ding beim ersten Fund, bis man es angesehen hat", () => {
    expect(firstSeen(NOTHING, bag({ holz: 1, kalk: 0 }))).toEqual(["holz"]);
    expect(newsOf(content, { ...NOTHING, owned: ["holz"] }, bag({ holz: 1 })).items).toEqual(new Set(["holz"]));
    expect(newsOf(content, { ...NOTHING, owned: ["holz"], items: ["holz"] }, bag({ holz: 1 })).items.size).toBe(0);
    expect(firstSeen({ owned: ["holz"] }, bag({ holz: 5 }))).toEqual([]);
  });

  it("zeigt nichts an, was man gar nicht mehr ansehen kann", () => {
    expect(newsOf(content, { ...NOTHING, owned: ["holz"] }, bag({})).items.size).toBe(0);
  });

  it("bekommt ein Rezept, sobald man alles dafür einmal hatte, auch wenn es verbraucht ist", () => {
    expect(newsOf(content, { ...NOTHING, owned: ["kalk"] }, bag({})).recipes).toEqual(new Set());
    expect(newsOf(content, { ...NOTHING, owned: ["kalk", "holz"] }, bag({})).recipes).toEqual(new Set(["leiter", "hacke"]));
    expect(newsOf(content, { ...NOTHING, owned: ["kalk", "holz"], recipes: ["leiter"] }, bag({})).recipes).toEqual(new Set(["hacke"]));
  });
});
