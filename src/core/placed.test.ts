import { describe, expect, it } from "vitest";
import type { StorageState } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const chest: StorageState = { id: "lager-1", kind: "storage", item: "chest", x: 3, y: 1, inventory: { counts: { ore: 4 } } };
const world = () => testGame(testContent(testMap(["......", "......", "kkkkkk"], { x: 1, y: 1 })));

describe("Aufgestelltes", () => {
  it("hält sein Feld und seinen Boden besetzt", () => {
    const g = world();
    g.patch({ placed: [chest] });
    g.give("a", { block: 2 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.press("a", { build: true, aim: { x: 3.5, y: 1.5 } });
    g.run(0.7, { a: { mine: true, aim: { x: 3.5, y: 2.5 } } });
    expect(g.state().tileChanges).toEqual([]);
    g.patch({ placed: [] });
    g.run(0.7, { a: { mine: true, aim: { x: 3.5, y: 2.5 } } });
    expect(g.state().tileChanges).toMatchObject([{ x: 3, y: 2, tile: null }]);
  });

  it("beginnt in einer neuen Welt mit nichts", () => {
    expect(world().state()).toMatchObject({ placed: [], actors: [] });
  });
});
