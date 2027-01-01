import { describe, expect, it } from "vitest";
import type { InputFrame, MapObject } from "../contracts";
import { fightContent, stranded } from "./testCombat";
import { testContent, testMap, testTiles } from "./testContent";
import { testGame } from "./testGame";

const FLAT = ["..........", "..........", "..........", "##########"];
const HALL = ["##########", "...T......", "...D......", "##########"];
const at = (x: number, y: number): Partial<InputFrame> => ({ aim: { x: x + 0.5, y: y + 0.5 } });

function game(rows: string[], x: number, item: string | null = null, objects: MapObject[] = [], ids?: string[]) {
  const g = testGame(testContent(testMap(rows, { x, y: 2 }, 100, objects)), ids);
  if (item === null) return g;
  g.give("a", { [item]: 5 });
  g.command("a", { type: "selectPlaceable", item });
  return g;
}
const tiles = (g: ReturnType<typeof game>, x: number) => [g.world().tileAt(x, 1), g.world().tileAt(x, 2)];

describe("Tür", () => {
  it("ist zwei Felder hoch und kostet ein Stück", () => {
    const g = game(FLAT, 1, "door");
    g.step({ a: at(3, 2) });
    expect(g.focus().buildPreview).toEqual({ at: { x: 3, y: 2 }, item: "door", problem: null, tiles: [{ x: 3, y: 2, tile: "door" }, { x: 3, y: 1, tile: "door-top" }] });
    g.press("a", { ...at(3, 2), build: true });
    expect(tiles(g, 3)).toEqual(["door-top", "door"]);
    expect(g.counts()).toEqual({ door: 4 });
    expect(g.heard("tileBuilt")).toEqual([{ player: "a", x: 3, y: 2, tile: "door" }]);
  });

  it("geht nicht zu, solange ein Stein hineinragt", () => {
    const g = game(FLAT, 1, "door");
    g.press("a", { ...at(3, 2), build: true });
    g.command("a", { type: "selectPlaceable", item: null });
    g.press("a", { ...at(3, 2), interact: true });
    const before = tiles(g, 3);
    g.patch({ placed: [{ id: "s", kind: "lureStone", item: "stone", x: 4, y: 2, position: { x: 4.3, y: 3 }, velocity: { x: 0, y: 0 } }] });
    g.press("a", { ...at(3, 2), interact: true });
    expect(tiles(g, 3)).toEqual(before);
    expect(g.heard("tileTurnBlocked")).toHaveLength(1);
  });

  it("rückt auf den Boden, wenn man auf ihre obere Hälfte zeigt", () => {
    const g = game(FLAT, 1, "door");
    g.press("a", { ...at(3, 1), build: true });
    expect(tiles(g, 3)).toEqual(["door-top", "door"]);
  });

  it("findet auch ohne Maus ihren Platz am Boden vor der Figur", () => {
    const g = game(FLAT, 1, "door");
    g.press("a", { build: true });
    expect(tiles(g, 2)).toEqual(["door-top", "door"]);
  });

  it("braucht festen Boden und oben Platz", () => {
    const hole = game(["..........", "..........", "..........", "###.######", "###.######", "##########"], 1, "door");
    hole.step({ a: at(3, 2) });
    expect(hole.focus().buildPreview?.problem).toBe("noSupport");
    const low = game(["##########", "...#......", "..........", "##########"], 1, "door");
    low.step({ a: at(3, 2) });
    expect(low.focus().buildPreview?.problem).toBe("occupied");
    low.step({ a: { ...at(3, 2), build: true } });
    expect(low.heard("tileBuilt")).toEqual([]);
  });

  it("geht mit Benutzen auf und wieder zu, und nur offen kommt man durch", () => {
    const g = game(HALL, 1);
    g.run(1.2, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeLessThan(3);
    expect(g.focus().nearbyTile).toEqual({ x: 3, y: 2, tile: "door", isAimed: false });
    g.press("a", { interact: true });
    expect(tiles(g, 3)).toEqual(["door-open-top", "door-open"]);
    expect(g.heard("tileTurned")).toEqual([{ player: "a", x: 3, y: 2, from: "door", to: "door-open" }]);
    g.run(0.5, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeGreaterThan(4.5);
    g.press("a", { interact: true });
    expect(tiles(g, 3)).toEqual(["door-top", "door"]);
  });

  it("schließt nicht, solange jemand darin steht", () => {
    const g = game(["##########", "...P......", "...O......", "##########"], 1, null, [], ["a", "b"]);
    g.patchPlayer("b", { position: { x: 3.5, y: 3 } });
    g.press("a", { interact: true });
    expect(tiles(g, 3)).toEqual(["door-open-top", "door-open"]);
    expect(g.heard("tileTurnBlocked")).toEqual([{ player: "a", x: 3, y: 2, tile: "door-open" }]);
    g.patchPlayer("b", { position: { x: 6.5, y: 3 } });
    g.press("a", { interact: true });
    expect(tiles(g, 3)).toEqual(["door-top", "door"]);
  });

  it("kommt ganz und nur einmal zurück, egal welche Hälfte man abbaut oder ob der Boden geht", () => {
    for (const [x, y] of [[3, 1], [3, 2], [3, 3]] as const) {
      const g = game([...FLAT.slice(0, 3), "###k######"], 1, "door");
      g.press("a", { ...at(3, 2), build: true });
      g.command("a", { type: "selectPlaceable", item: null });
      // An den Boden kommt man nur, wenn die Tür offen ist.
      if (y === 3) g.press("a", { interact: true });
      g.run(0.7, { a: { ...at(x, y), mine: true } });
      expect(tiles(g, 3)).toEqual([null, null]);
      expect(g.counts().door).toBe(5);
    }
  });

  it("baut man ohne Maus nicht im Vorbeiarbeiten ab, sondern nur mit einem neuen Druck", () => {
    const g = game(["##########", "...Tk.....", "...Dk.....", "##########"], 1);
    g.patch({ tileChanges: [{ x: 2, y: 2, tile: "chalk" }] });
    g.run(1.5, { a: { mine: true } });
    expect(tiles(g, 3)).toEqual(["door-top", "door"]);
  });

  it("hält Gegner draußen, solange sie zu ist", () => {
    const reach = (rows: string[]) => {
      const content = fightContent(rows, { x: 1, y: 2 });
      const known = new Set(content.tiles.map(({ id }) => id));
      const g = testGame({ ...content, tiles: [...content.tiles, ...testTiles.filter(({ id }) => !known.has(id))], species: content.species?.map((def) => ({ ...def, sight: 10 })) });
      g.patch({ actors: [stranded("crab", 7.5, 3)] });
      let nearest = 7.5;
      for (let i = 0; i < 60; i++) {
        g.run(0.1);
        nearest = Math.min(nearest, g.state().actors?.[0]?.position.x ?? 7.5);
      }
      return nearest;
    };
    expect(reach(HALL)).toBeGreaterThan(4);
    expect(reach(["##########", "...P......", "...O......", "##########"])).toBeLessThan(4);
  });

  it("hält Wasser offen wie geschlossen, und wer darin schwimmt, bekommt keine Luft geschenkt", () => {
    for (const [top, bottom] of [["T", "D"], ["P", "O"]]) {
      const g = testGame(testContent(testMap([".......", `...${top}###`, `...${bottom}..#`, "#######"], { x: 1, y: 2 }, 0)));
      expect([g.world().isWet(2, 2), g.world().isWet(4, 2)]).toEqual([true, false]);
    }
    const under = testGame(testContent(testMap(["..........", "..........", "...P......", "...O......", "##########"], { x: 1, y: 3 }, 0)));
    expect(under.world().isUnderWater(3.2, 3.5)).toBe(true);
    expect(under.world().isUnderWater(3.8, 2.5)).toBe(true);
    const dry = testGame(testContent(testMap([".......", "...P###", "...O..#", "#######"], { x: 1, y: 2 }, 0)));
    expect([dry.world().isUnderWater(3.2, 2.5), dry.world().isUnderWater(3.8, 2.5)]).toEqual([true, false]);
  });
});

describe("Wegzeichen und Geländer", () => {
  it("ein Wegzeichen zeigt, wohin die Figur beim Setzen schaut, und lässt sich drehen", () => {
    const g = game(FLAT, 4, "sign");
    g.press("a", { ...at(6, 2), build: true });
    g.patchPlayer("a", { facing: "left" });
    g.press("a", { ...at(2, 2), build: true });
    expect([g.world().tileAt(6, 2), g.world().tileAt(2, 2)]).toEqual(["sign-right", "sign-left"]);
    g.press("a", { ...at(6, 2), interact: true });
    expect(g.world().tileAt(6, 2)).toBe("sign-left");
  });

  it("mit der Maus dreht man ein Wegzeichen nur, wenn man darauf zeigt, eine Tür geht auch so auf", () => {
    const g = game(FLAT, 4, "sign");
    g.press("a", { ...at(5, 2), build: true });
    g.step({ a: at(5, 2) });
    expect(g.focus().nearbyTile).toEqual({ x: 5, y: 2, tile: "sign-right", isAimed: true });
    g.step({ a: at(4, 0) });
    expect(g.focus().nearbyTile).toBeNull();
    g.step({ a: {} });
    expect(g.focus().nearbyTile).toMatchObject({ x: 5, isAimed: false });
    const hall = game(HALL, 2);
    hall.step({ a: at(1, 1) });
    expect(hall.focus().nearbyTile).toMatchObject({ x: 3, y: 2, isAimed: false });
  });

  it("was näher ist, wird benutzt, und worauf man zeigt, geht vor", () => {
    const radio: MapObject = { id: "r", kind: "radio", x: 1, y: 2 };
    const g = game(HALL, 1, null, [radio]);
    g.step();
    expect(g.focus()).toMatchObject({ nearbyObject: "r", nearbyTile: null });
    g.step({ a: at(3, 1) });
    expect(g.focus()).toMatchObject({ nearbyObject: null, nearbyTile: { x: 3, y: 2, isAimed: true } });
    g.patchPlayer("a", { position: { x: 2.6, y: 3 } });
    g.step();
    expect(g.focus()).toMatchObject({ nearbyObject: null, nearbyTile: { x: 3, y: 2, isAimed: false } });
    g.step({ a: at(1, 2) });
    expect(g.focus()).toMatchObject({ nearbyObject: "r", nearbyTile: null });
  });

  it("ein Geländer steht nur auf festem Boden und lässt die Figur durch", () => {
    const g = game(FLAT, 1, "rail");
    g.step({ a: at(3, 1) });
    expect(g.focus().buildPreview?.problem).toBe("noSupport");
    g.press("a", { ...at(2, 2), build: true });
    g.run(0.6, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeGreaterThan(4);
  });
});
