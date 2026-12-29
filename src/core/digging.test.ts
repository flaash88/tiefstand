import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const game = (rows: string[], spawn: { x: number; y: number }, objects: MapObject[] = [], ids?: string[]) => {
  const g = testGame(testContent(testMap(rows, spawn, 100, objects)), ids);
  g.step();
  return g;
};

describe("Abbauen", () => {
  const ROOM = ["......", "...k..", "...k..", "kkkkkk", "######"];

  it("dauert so lange wie in der Kachel steht, gibt den Fund und meldet beides", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    expect(g.focus().targetTile).toEqual({ x: 3, y: 1 });
    g.run(0.25, { a: { mine: true } });
    expect(g.focus().miningProgress).toBeCloseTo(0.5, 1);
    expect(g.world().tileAt(3, 1)).toBe("chalk");
    g.run(0.27, { a: { mine: true } });
    expect(g.world().tileAt(3, 1)).toBeNull();
    expect(g.counts()).toEqual({ chalk: 1 });
    expect(g.heard("tileMined")).toEqual([{ player: "a", x: 3, y: 1, tile: "chalk" }]);
    expect(g.heard("itemCollected")).toEqual([{ player: "a", item: "chalk", count: 1, source: "mined" }]);
  });

  it("geht beim Halten von selbst mit dem nächsten Feld weiter, erst Kopfhöhe, dann Fußhöhe", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    g.run(1.1, { a: { mine: true } });
    expect([g.world().tileAt(3, 1), g.world().tileAt(3, 2)]).toEqual([null, null]);
  });

  it("beginnt nach dem Loslassen von vorn", () => {
    const g = game(ROOM, { x: 2, y: 2 });
    g.run(0.4, { a: { mine: true } });
    g.step();
    expect(g.focus().miningProgress).toBe(0);
    g.run(0.4, { a: { mine: true } });
    expect(g.world().tileAt(3, 1)).toBe("chalk");
  });

  it("zielt mit dem Stick nach unten und oben, schräg vor die Füße", () => {
    const g = game(["kkkkkk", "......", "......", "kkkkkk", "######"], { x: 2, y: 2 });
    expect(g.focus().targetTile).toEqual({ x: 2, y: 3 });
    g.step({ a: { moveY: 1 } });
    expect(g.focus().targetTile).toEqual({ x: 2, y: 3 });
    g.step({ a: { moveY: -1 } });
    expect(g.focus().targetTile).toEqual({ x: 2, y: 0 });
    g.step({ a: { moveX: 0.7, moveY: 0.7 } });
    expect(g.focus().targetTile).toEqual({ x: 3, y: 3 });
  });

  it("greift nicht durch Fels und nicht weiter als erlaubt", () => {
    const rock = game([".......", "...#k..", "...#k..", "#######"], { x: 2, y: 2 });
    expect(rock.focus().targetTile).toBeNull();
    const far = game([".......", ".....k.", ".....k.", "#######"], { x: 2, y: 2 });
    expect(far.focus().targetTile).toBeNull();
    const near = game([".......", "....k..", "....k..", "#######"], { x: 2, y: 2 });
    expect(near.focus().targetTile).toEqual({ x: 4, y: 1 });
  });

  it("braucht für hartes Gestein das Werkzeug", () => {
    const g = game(["....", "..o.", "..o.", "####"], { x: 1, y: 2 });
    expect(g.focus().targetTile).toEqual({ x: 2, y: 1 });
    g.run(2, { a: { mine: true } });
    expect(g.world().tileAt(2, 1)).toBe("ore");
    expect(g.focus().miningProgress).toBe(0);
    g.give("a", { pickaxe: 1 });
    g.run(1.1, { a: { mine: true } });
    expect(g.world().tileAt(2, 1)).toBeNull();
    expect(g.counts()).toEqual({ pickaxe: 1, ore: 2, chalk: 1 });
  });

  it("lässt den Boden unter Objekten stehen", () => {
    const radio: MapObject = { id: "funk", kind: "radio", x: 3, y: 2 };
    const g = game(["......", "......", "......", "kkkkkk", "######"], { x: 2, y: 2 }, [radio]);
    g.step({ a: { moveX: 0.7, moveY: 0.7 } });
    expect(g.focus().targetTile).toBeNull();
  });

  it("löst mit dem Boden auch, was darauf wächst, und gibt beides", () => {
    const g = game(["......", "...b..", "...b..", "kkkkkk", "######"], { x: 2, y: 2 });
    g.run(0.52, { a: { aim: { x: 3.5, y: 3.5 }, mine: true } });
    expect([1, 2, 3].map((y) => g.world().tileAt(3, y))).toEqual([null, null, null]);
    expect(g.counts()).toEqual({ chalk: 1, fiber: 2 });
    expect(g.heard("tileMined").map(({ y, tile }) => [y, tile])).toEqual([[3, "chalk"], [2, "bush"], [1, "bush"]]);
    expect(g.heard("itemCollected")).toHaveLength(3);
  });

  it("lässt über einem abgebauten Feld stehen, was selbst hält, und nimmt Totes ohne Fund mit", () => {
    const g = game(["......", "...H..", "......", "kkkkkk", "######"], { x: 2, y: 2 });
    g.run(0.52, { a: { aim: { x: 3.5, y: 3.5 }, mine: true } });
    expect(g.world().tileAt(3, 1)).toBe("ladder");
    const dead = game(["......", "......", "...w..", "kkkkkk", "######"], { x: 2, y: 2 });
    dead.run(0.52, { a: { aim: { x: 3.5, y: 3.5 }, mine: true } });
    expect(dead.world().tileAt(3, 2)).toBeNull();
    expect(dead.counts()).toEqual({ chalk: 1 });
  });

  it("lässt Offenes stehen, das nicht als Bewuchs gekennzeichnet ist", () => {
    const g = game(["......", "......", "...a..", "kkkkkk", "######"], { x: 2, y: 2 });
    g.run(0.52, { a: { aim: { x: 3.5, y: 3.5 }, mine: true } });
    expect(g.world().tileAt(3, 3)).toBeNull();
    expect(g.world().tileAt(3, 2)).toBe("algae");
  });

  it("gibt ein Feld nur einem, auch wenn zwei gleichzeitig daran arbeiten", () => {
    const g = game(["......", "...k..", "...k..", "######"], { x: 2, y: 2 }, [], ["a", "b"]);
    g.run(0.52, { a: { mine: true }, b: { mine: true } });
    expect(g.heard("tileMined")).toHaveLength(1);
    expect((g.counts("a")["chalk"] ?? 0) + (g.counts("b")["chalk"] ?? 0)).toBe(1);
  });
});

describe("Leitern beim Abbauen", () => {
  /** Stellt selbst gebaute Leitern auf. Die aus der Karte sind fest. */
  const withLadders = (rows: string[], spawn: { x: number; y: number }, ladders: readonly (readonly [number, number])[]) => {
    const g = game(rows, spawn);
    g.patch({ tileChanges: ladders.map(([x, y]) => ({ x, y, tile: "ladder" })) });
    g.step();
    return g;
  };
  const at = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
  const ROOM = ["......", "......", "......", "######"];

  it("lässt die festen Leitern der Karte stehen", () => {
    const g = game(["......", "...H..", "...H..", "######"], { x: 2, y: 2 });
    expect(g.focus().targetTile).toBeNull();
    g.run(1, { a: { mine: true } });
    g.step();
    g.run(1, { a: { mine: true, aim: at(3, 1) } });
    expect(g.heard("tileMined")).toEqual([]);
  });

  it("nimmt eine eigene Leiter, wenn sonst nichts da ist, eine Sprosse je Druck", () => {
    const g = withLadders(ROOM, { x: 2, y: 2 }, [[3, 1], [3, 2]]);
    expect(g.focus().targetTile).toEqual({ x: 3, y: 1 });
    g.run(1, { a: { mine: true } });
    expect(g.counts()).toEqual({ ladder: 1 });
    g.step();
    g.run(1, { a: { mine: true } });
    expect(g.counts()).toEqual({ ladder: 2 });
  });

  it("greift an der Leiter vorbei zum Gestein dahinter", () => {
    const g = withLadders(["......", "....k.", "....k.", "######"], { x: 2, y: 2 }, [[3, 1], [3, 2]]);
    expect(g.focus().targetTile).toEqual({ x: 4, y: 1 });
    g.run(3, { a: { mine: true } });
    expect(g.counts()).toEqual({ chalk: 2 });
  });

  it("nimmt mit der Maus keine Leiter mit, wenn man über sie hinwegfährt, erst mit einem neuen Druck", () => {
    const g = withLadders(["......", "......", "...k..", "######"], { x: 2, y: 2 }, [[3, 1]]);
    g.run(0.6, { a: { mine: true, aim: at(3, 2) } });
    g.run(1, { a: { mine: true, aim: at(3, 1) } });
    expect(g.counts()).toEqual({ chalk: 1 });
    g.step();
    g.run(0.3, { a: { mine: true, aim: at(3, 1) } });
    expect(g.counts()).toEqual({ chalk: 1, ladder: 1 });
  });
});

describe("Abbauen unter den Füßen ohne Zielpunkt", () => {
  it("trifft den Boden, wenn vorne nichts ist, und je Druck nur ein Feld", () => {
    const g = game(["......", "......", "......", "##k###", "##k###", "######"], { x: 2, y: 2 });
    expect(g.focus().targetTile).toEqual({ x: 2, y: 3 });
    g.run(2, { a: { mine: true } });
    expect(g.heard("tileMined").map(({ x, y }) => [x, y])).toEqual([[2, 3]]);
    // Der Stick nach unten gräbt wie bisher in einem Zug weiter.
    g.run(1, { a: { mine: true, moveY: 1 } });
    expect(g.heard("tileMined").map(({ x, y }) => [x, y])).toEqual([[2, 3], [2, 4]]);
  });

  it("nimmt an der Kante das Feld, das einen trägt", () => {
    const g = game(["......", "......", "......", "...kkk", "######"], { x: 3, y: 2 });
    g.patchPlayer("a", { position: { x: 2.8, y: 3 } });
    g.step();
    expect(g.focus().targetTile).toEqual({ x: 3, y: 3 });
  });

  it("gräbt sich nicht nach unten, wer vorne fertig ist und weiter hält", () => {
    const g = game(["......", "...k..", "...k..", "kkkkkk", "######"], { x: 2, y: 2 });
    g.run(3, { a: { mine: true } });
    expect(g.heard("tileMined").map(({ x, y }) => [x, y])).toEqual([[3, 1], [3, 2]]);
  });

  it("lässt Boden in Ruhe, auf dem etwas steht", () => {
    const g = game(["......", "......", "......", "kkkkkk", "######"], { x: 2, y: 2 }, [{ id: "funk", kind: "radio", x: 2, y: 2 }]);
    expect(g.focus().targetTile).toBeNull();
  });
});

describe("Bauen", () => {
  const select = (item: string) => ({ type: "selectPlaceable", item }) as const;
  const builder = (rows: string[], spawn: { x: number; y: number }, item: string, count = 5, objects: MapObject[] = []) => {
    const g = game(rows, spawn, objects);
    g.give("a", { [item]: count });
    g.command("a", select(item));
    return g;
  };
  const FLAT = ["......", "......", "......", "######"];

  it("setzt das gewählte Bauteil vor die Füße und verbraucht es", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block", 2);
    expect(g.focus().targetTile).toEqual({ x: 3, y: 2 });
    g.press("a", { build: true });
    expect(g.world().tileAt(3, 2)).toBe("chalk");
    expect(g.counts()).toEqual({ block: 1 });
    expect(g.heard("tileBuilt")).toEqual([{ player: "a", x: 3, y: 2, tile: "chalk" }]);
  });

  it("setzt pro Druck genau eines", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    g.run(1, { a: { build: true } });
    expect(g.heard("tileBuilt")).toHaveLength(1);
  });

  it("legt das Bauteil weg, wenn das letzte verbaut ist", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block", 1);
    g.press("a", { build: true });
    expect(g.player().selectedPlaceable).toBeNull();
    expect(g.counts()).toEqual({});
  });

  it("überbrückt an der Kante den Abgrund", () => {
    const g = builder(["......", "......", "......", "###...", "###...", "######"], { x: 2, y: 2 }, "block");
    g.press("a", { build: true });
    expect(g.world().tileAt(3, 3)).toBe("chalk");
  });

  it("verlängert mit Stick nach oben eine Leiter am eigenen Platz, und man kommt damit hinaus", () => {
    const g = builder(["....", "....", "#..#", "#..#", "#..#", "#..#", "####"], { x: 2, y: 5 }, "ladder");
    for (let i = 0; i < 4; i++) g.press("a", { moveY: -1, build: true });
    expect([5, 4, 3, 2].map((y) => g.world().tileAt(2, y))).toEqual(["ladder", "ladder", "ladder", "ladder"]);
    g.run(2, { a: { moveY: -1 } });
    g.run(0.3, { a: { moveX: 1 } });
    expect(g.player().position.y).toBe(2);
    expect(g.player().position.x).toBeGreaterThan(3);
  });

  it("baut nichts Festes in eine Figur", () => {
    const g = game(FLAT, { x: 2, y: 2 }, [], ["a", "b"]);
    g.patchPlayer("b", { position: { x: 3.5, y: 3 } });
    g.give("a", { block: 1 });
    g.command("a", select("block"));
    g.press("a", { build: true });
    expect(g.heard("tileBuilt")).toEqual([]);
  });

  it("baut nicht über Objekte und nicht frei in die Luft", () => {
    const radio: MapObject = { id: "funk", kind: "radio", x: 3, y: 2 };
    const blocked = builder(FLAT, { x: 2, y: 2 }, "block", 1, [radio]);
    expect(blocked.focus().targetTile).toBeNull();
    const jumping = builder(["......", "......", "......", "......", "......", "......", "######"], { x: 2, y: 2 }, "block");
    expect(jumping.focus().targetTile).toBeNull();
  });

  it("baut nicht durch die Decke, durch den Boden oder um eine geschlossene Ecke", () => {
    const g = builder(["......", "######", "......", "......", "####..", "......", "######"], { x: 2, y: 3 }, "ladder");
    g.press("a", { build: true, moveY: 1 });
    expect(g.state().tileChanges).toEqual([]);
    const cave = builder(["......", "......", "######", "...#..", "...#..", "###...", "######"], { x: 2, y: 4 }, "block");
    cave.press("a", { build: true });
    cave.press("a", { build: true, moveY: -1 });
    expect(cave.state().tileChanges).toEqual([]);
  });

  it("hält den Rückkehrpunkt für alles Feste frei, auch wenn dort gerade niemand steht", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block");
    g.patchPlayer("a", { position: { x: 1.5, y: 3 }, facing: "right" });
    for (let i = 0; i < 3; i++) g.press("a", { build: true });
    expect([g.world().tileAt(2, 1), g.world().tileAt(2, 2)]).toEqual([null, null]);
    // Eine Leiter stört dort niemanden.
    g.give("a", { ladder: 1 });
    g.command("a", select("ladder"));
    g.press("a", { build: true });
    expect(g.world().tileAt(2, 2)).toBe("ladder");
  });

  it("zeigt beim Abbauen das Abbauziel, auch mit einem Bauteil in der Hand", () => {
    const g = builder(["......", "...k..", "......", "######"], { x: 2, y: 2 }, "block");
    expect(g.focus().targetTile).toEqual({ x: 3, y: 2 });
    g.step({ a: { mine: true } });
    expect(g.focus().targetTile).toEqual({ x: 3, y: 1 });
  });

  it("und Abbauen heben sich auf, ohne Spuren im Spielstand", () => {
    const g = builder(FLAT, { x: 2, y: 2 }, "block", 1);
    g.press("a", { build: true });
    expect(g.state().tileChanges).toEqual([{ x: 3, y: 2, tile: "chalk", day: 1 }]);
    g.run(0.52, { a: { mine: true } });
    expect(g.state().tileChanges).toEqual([]);
  });

  it("lässt nur wählen, was man hat und bauen kann", () => {
    const g = game(FLAT, { x: 2, y: 2 });
    g.give("a", { chalk: 1 });
    for (const item of ["nirgends", "chalk", "block"]) g.command("a", select(item));
    expect(g.rejections()).toEqual(["unknownId", "unknownId", "missingItems"]);
    g.command("a", { type: "selectPlaceable", item: null });
    expect(g.rejections()).toHaveLength(3);
  });
});
