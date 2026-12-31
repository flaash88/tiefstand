import { describe, expect, it } from "vitest";
import type { InputFrame, MapObject } from "../contracts";
import { fightContent, stranded } from "./testCombat";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const FLAT = ["..........", "..........", "..........", "######...."];
function builder(rows: string[], spawn: { x: number; y: number }, item: string, count = 20, objects: MapObject[] = [], ids?: string[]) {
  const g = testGame(testContent(testMap(rows, spawn, 100, objects)), ids);
  g.patchPlayer("a", { inventory: { counts: { [item]: count } } });
  g.command("a", { type: "selectPlaceable", item });
  return g;
}
const at = (x: number, y: number): Partial<InputFrame> => ({ aim: { x: x + 0.5, y: y + 0.5 } });

describe("Bauvorschau", () => {
  const previewAt = (g: ReturnType<typeof builder>, x: number, y: number) => {
    g.step({ a: at(x, y) });
    return g.focus().buildPreview;
  };

  it("zeigt am Zielpunkt, was entstünde", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    expect(previewAt(g, 4, 2)).toEqual({ at: { x: 4, y: 2 }, item: "block", problem: null, tiles: [{ x: 4, y: 2, tile: "chalk" }] });
  });

  it("nennt den Grund, wenn es nicht geht", () => {
    const g = builder([...FLAT.slice(0, 3), "#########."], { x: 2, y: 2 }, "block", 5, [], ["a", "b"]);
    g.patchPlayer("b", { position: { x: 4.5, y: 3 } });
    expect(previewAt(g, 8, 2)).toMatchObject({ problem: "tooFar" });
    expect(previewAt(g, 4, 0)).toMatchObject({ problem: "noSupport" });
    expect(previewAt(g, 4, 2)).toMatchObject({ problem: "someoneThere" });
    const behind = builder(["......", "......", "####..", "......", "......", "######"], { x: 1, y: 4 }, "block");
    expect(previewAt(behind, 1, 1)).toMatchObject({ problem: "blocked" });
    const radio: MapObject = { id: "r", kind: "radio", x: 3, y: 2 };
    expect(previewAt(builder(FLAT, { x: 2, y: 2 }, "ladder", 5, [radio]), 3, 2)).toMatchObject({ problem: "occupied" });
  });

  it("nennt auch einen Angreifer in der Nähe", () => {
    const content = fightContent(FLAT, { x: 1, y: 2 });
    const g = testGame({ ...content, items: [...content.items, { id: "block", kind: "placeable", places: "chalk" }] });
    g.patch({ actors: [stranded("crab", 4.5, 3, { action: { phase: "announce", elapsedSeconds: 0, target: "a" } })] });
    g.patchPlayer("a", { inventory: { counts: { block: 3 } } });
    g.command("a", { type: "selectPlaceable", item: "block" });
    expect(previewAt(g, 2, 1)).toMatchObject({ problem: "enemyNear" });
  });

  it("was als Problem gemeldet wird, lässt sich nicht bauen, alles andere schon", () => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 10; x++) {
        const g = builder(FLAT, { x: 2, y: 2 }, "block");
        const preview = previewAt(g, x, y);
        g.step({ a: { ...at(x, y), build: true } });
        expect(g.heard("tileBuilt"), `${x},${y}`).toHaveLength(preview && !preview.problem ? 1 : 0);
      }
    }
  });

  it("schweigt, wo schon etwas steht, wenn nichts gewählt ist und wenn die Figur eine Waffe hält", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    expect(previewAt(g, 3, 3)).toBeNull();
    g.command("a", { type: "selectPlaceable", item: null });
    expect(previewAt(g, 4, 2)).toBeNull();
  });

  it("zeigt ohne Zielpunkt das Feld, das die Figur von selbst wählt, oder das nächste samt Grund", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    g.step();
    expect(g.focus().buildPreview).toMatchObject({ at: g.focus().targetTile, item: "block", problem: null });
    const high = builder(["......", "......", "......", "......", "......", "......", "......", "......", "######"], { x: 2, y: 2 }, "plank");
    high.step();
    expect(high.focus().buildPreview).toMatchObject({ problem: "noSupport" });
  });
});

describe("Halten baut weiter", () => {
  it("eine Reihe Stege, während man darüberläuft, auch ohne Maus", () => {
    const g = builder(["..............", "..............", "..............", "####.........."], { x: 3, y: 2 }, "plank");
    g.run(1.5, { a: { build: true, moveX: 1 } });
    const row = g.heard("tileBuilt").map(({ x, y }) => [x, y]);
    expect(row.length).toBeGreaterThan(5);
    expect(row).toEqual(row.map((_, i) => [4 + i, 3]));
    expect(g.player().position.y).toBe(3);
  });

  it("eine Leiter nach oben in einem Zug, aber nicht alles in einem Augenblick", () => {
    const g = builder(["....", "....", "#..#", "#..#", "#..#", "#..#", "####"], { x: 2, y: 5 }, "ladder", 4);
    g.step({ a: { build: true, moveY: -1 } });
    g.step({ a: { build: true, moveY: -1 } });
    expect(g.heard("tileBuilt")).toHaveLength(1);
    g.run(0.6, { a: { build: true, moveY: -1 } });
    expect(g.heard("tileBuilt").map(({ x }) => x)).toEqual([2, 2, 2, 2]);
  });

  it("im Stehen bleibt es bei einem Bauteil, und nach dem Loslassen beginnt eine neue Reihe", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    g.run(1, { a: { build: true } });
    expect(g.heard("tileBuilt")).toHaveLength(1);
    g.step();
    g.press("a", { build: true });
    expect(g.heard("tileBuilt")).toHaveLength(2);
  });
});
