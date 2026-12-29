import { describe, expect, it } from "vitest";
import type { GameContent, MapZone, TilePos } from "../contracts";
import { testContent, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";

const rows = ["..........", "..........", "..........", "..kk......", "kkkkkkkkkk", "##########"];
const world = (zones: readonly MapZone[], extra: Partial<GameContent> = {}) =>
  testGame(testContent({ ...testMap(rows, { x: 4, y: 3 }), zones }, extra));
const mineAt = (g: ReturnType<typeof world>, { x, y }: TilePos) => g.run(0.7, { a: { mine: true, aim: { x: x + 0.5, y: y + 0.5 } } });
const buildAt = (g: ReturnType<typeof world>, item: string, { x, y }: TilePos) => {
  g.give("a", { [item]: 1 });
  g.command("a", { type: "selectPlaceable", item });
  g.press("a", { build: true, aim: { x: x + 0.5, y: y + 0.5 } });
};
const area = { id: "ort", x: 2, y: 0, width: 2, height: 4 };

describe("Geschützte Orte", () => {
  it("lassen sich im festen Kern weder abbauen noch zubauen, gleich daneben schon", () => {
    const g = world([{ ...area, kind: "core" }]);
    g.step({ a: { mine: true, aim: { x: 3.5, y: 3.5 } } });
    expect(g.focus().targetTile).toBeNull();
    mineAt(g, { x: 3, y: 3 });
    buildAt(g, "block", { x: 3, y: 2 });
    expect(g.state().tileChanges).toEqual([]);
    mineAt(g, { x: 4, y: 4 });
    buildAt(g, "block", { x: 5, y: 3 });
    expect(g.state().tileChanges).toMatchObject([{ x: 4, y: 4, tile: null }, { x: 5, y: 3, tile: "chalk" }]);
  });

  it("schützen auch Bewuchs, dem man von außen den Boden nähme", () => {
    const g = testGame(testContent({ ...testMap([".....", "..b..", "kkkkk"], { x: 1, y: 1 }), zones: [{ id: "ort", kind: "core", x: 2, y: 1, width: 1, height: 1 }] }));
    g.run(0.7, { a: { mine: true, aim: { x: 2.5, y: 2.5 } } });
    expect(g.state().tileChanges).toEqual([]);
  });

  it("nehmen auf der Arbeitsfläche nur, was die Aufgabe braucht", () => {
    const g = world([{ ...area, kind: "work", tiles: ["ladder"] }]);
    mineAt(g, { x: 3, y: 3 });
    buildAt(g, "block", { x: 3, y: 2 });
    expect(g.state().tileChanges).toEqual([]);
    buildAt(g, "ladder", { x: 3, y: 2 });
    expect(g.world().tileAt(3, 2)).toBe("ladder");
    mineAt(g, { x: 3, y: 2 });
    expect(g.world().tileAt(3, 2)).toBeNull();
  });
});

describe("Reichweite", () => {
  const far = { x: 9, y: 3 };

  it("ist fürs Bauen größer als fürs Abbauen, sobald es eine eigene gibt", () => {
    const tuning = { ...testTuning, player: { ...testTuning.player, buildReach: 6 } };
    const g = world([], { tuning });
    buildAt(g, "block", far);
    expect(g.world().tileAt(far.x, far.y)).toBe("chalk");
    mineAt(g, far);
    expect(g.world().tileAt(far.x, far.y)).toBe("chalk");
  });

  it("bleibt ohne eigene Angabe dieselbe", () => {
    const g = world([]);
    buildAt(g, "block", far);
    expect(g.state().tileChanges).toEqual([]);
  });
});
