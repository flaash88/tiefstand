import { describe, expect, it } from "vitest";
import { testGame } from "../../core/testGame";
import { foreseeWater } from "../../core/waterline";
import { loadContent } from "../content";
import { joinSections } from "../../core/sections";
import { basinRoom, wantsBasin } from "./basin";
import type { RoomFile } from "./practiceRoom";
import file from "./raum.json";

const room = basinRoom(file as unknown as RoomFile);
const content = { ...loadContent(), map: joinSections([room.map], 30), quests: [], decisions: [] };

describe("Raum mit Becken", () => {
  it("gibt es nur, wenn man danach fragt", () => {
    expect([wantsBasin("?kampf&becken"), wantsBasin("?kampf"), wantsBasin("?becken")]).toEqual([true, false, false]);
  });

  it("hat ein dichtes Becken, eine Schleuse und Mulden, in denen danach Wasser steht", () => {
    const g = testGame(content);
    const wheel = room.map.objects.find((object) => object.kind === "wheel");
    const { basin = { x: 0, y: 0, width: 0, height: 0 } } = wheel ?? {};
    expect(g.state().water.pools.map(({ cells }) => cells.length)).toEqual([basin.width * basin.height]);
    g.patch({ progress: { ...g.state().progress, knownSluices: ["tor"] }, chart: { seen: Object.fromEntries(Array.from({ length: 14 }, (_, i) => Array.from({ length: 6 }, (__, j) => [`${i},${j}`, "#"])).flat()), signs: [] } });
    const line = foreseeWater(content, g.simulation.worldOf, g.state());
    expect(line?.marks.length).toBeGreaterThanOrEqual(5);
  });
});
