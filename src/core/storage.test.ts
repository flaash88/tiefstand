import { describe, expect, it } from "vitest";
import type { FixtureDef, ItemDef, MapObject, StorageState } from "../contracts";
import { costParts, stockOf } from "./storage";
import { testContent, testItems, testMap, testRecipes } from "./testContent";
import { testGame } from "./testGame";

const chestItem: FixtureDef = { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.4 };
const club: ItemDef = { id: "club", kind: "gadget", use: { kind: "wedge", reach: 1, raiseSeconds: 1 } };
const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 5, height: 3 };
const chest = (id: string, x: number, counts: Record<string, number> = {}): StorageState => ({ id, kind: "storage", item: "chest", x, y: 2, inventory: { counts } });

const jacket: ItemDef = { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} };

function yard(ids?: string[], objects: readonly MapObject[] = [harbor]) {
  const map = testMap(["............", "............", "............", "kkkkkkkkkkkk"], { x: 2, y: 2 }, 100, objects);
  const content = testContent(map, {
    items: [...testItems, chestItem, club, jacket],
    recipes: [...testRecipes, { id: "jacket", station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: "jacket", count: 1 } }],
    stations: [{ id: "table", cost: [{ item: "chalk", count: 4 }] }],
  });
  return { ...testGame(content, ids), content };
}
type Yard = ReturnType<typeof yard>;
const stored = (g: Yard, id: string) => g.state().placed?.find((thing): thing is StorageState => thing.id === id && thing.kind === "storage")?.inventory.counts;

describe("Truhe aufstellen und abbauen", () => {
  it("steht nach dem Bauen leer da und ist aus der Tasche weg", () => {
    const g = yard();
    g.give("a", { chest: 1 });
    g.command("a", { type: "selectPlaceable", item: "chest" });
    g.press("a", { build: true, aim: { x: 3.5, y: 2.5 } });
    expect(g.state().placed).toMatchObject([{ kind: "storage", item: "chest", x: 3, y: 2, inventory: { counts: {} } }]);
    expect(g.counts()).toEqual({});
    expect(g.heard("fixtureBuilt")).toHaveLength(1);
  });

  it("geht auch unter Wasser, anders als ein Rastplatz", () => {
    const map = testMap(["............", "............", "............", "kkkkkkkkkkkk"], { x: 2, y: 2 }, 0);
    const g = testGame(testContent(map, { items: [...testItems, chestItem, { id: "camp", kind: "fixture", sets: "restPlace" }] }));
    g.give("a", { chest: 1, camp: 1 });
    g.command("a", { type: "selectPlaceable", item: "camp" });
    g.step({ a: { aim: { x: 3.5, y: 2.5 } } });
    expect(g.focus().buildPreview?.problem).toBe("wet");
    g.command("a", { type: "selectPlaceable", item: "chest" });
    g.step({ a: { aim: { x: 3.5, y: 2.5 } } });
    expect(g.focus().buildPreview?.problem).toBeNull();
  });

  it("lässt sich leer abbauen, voll nicht", () => {
    const g = yard();
    g.give("a", { pickaxe: 1 });
    const dig = { a: { mine: true, aim: { x: 3.5, y: 2.5 } } };
    g.patch({ placed: [chest("t", 3, { ore: 1 })] });
    g.run(1, dig);
    expect(g.state().placed).toHaveLength(1);
    g.step();
    g.patch({ placed: [chest("t", 3)] });
    g.run(0.2, dig);
    expect(g.focus()).toMatchObject({ targetTile: { x: 3, y: 2 } });
    expect(g.focus().miningProgress).toBeGreaterThan(0.3);
    g.run(0.3, dig);
    expect(g.state().placed).toEqual([]);
    expect(g.counts()).toEqual({ pickaxe: 1, chest: 1 });
    expect(g.heard("fixtureTaken")).toEqual([{ player: "a", x: 3, y: 2, placed: "t", item: "chest" }]);
  });

  it("nimmt im Vorbeiarbeiten keine mit, und was keine Abbauzeit hat, bleibt stehen", () => {
    const g = yard();
    g.give("a", { pickaxe: 1 });
    g.patch({ placed: [chest("t", 3), { id: "r", kind: "restPlace", item: "camp", x: 1, y: 2, isUpgraded: false }] });
    g.run(1, { a: { mine: true, aim: { x: 1.5, y: 2.5 } } });
    g.step();
    g.step({ a: { mine: true, moveY: -1 } });
    g.run(1, { a: { mine: true } });
    expect(g.state().placed).toHaveLength(2);
  });
});

describe("Truhe benutzen", () => {
  it("öffnet sich mit der Taste, wenn sie das Nächste ist", () => {
    const g = yard();
    g.patch({ placed: [chest("nah", 3), chest("weit", 4)] });
    expect(g.focus().nearbyStorage).toEqual({ id: "nah", isAimed: false });
    g.press("a", { interact: true });
    g.press("a", { interact: true, aim: { x: 4.5, y: 2.5 } });
    expect(g.heard("storageOpened").map(({ storage }) => storage)).toEqual(["nah", "weit"]);
    g.patch({ placed: [chest("nah", 9)] });
    expect(g.focus().nearbyStorage).toBeNull();
  });

  it("nimmt Dinge auf und gibt sie zurück, höchstens so viele, wie da sind", () => {
    const g = yard();
    g.give("a", { ore: 5, chalk: 2 });
    g.patch({ placed: [chest("t", 3)] });
    g.command("a", { type: "storeItem", storage: "t", item: "ore", count: 3 });
    g.command("a", { type: "storeItem", storage: "t", item: "chalk", count: 99 });
    expect([g.counts(), stored(g, "t")]).toEqual([{ ore: 2 }, { ore: 3, chalk: 2 }]);
    g.command("a", { type: "takeItem", storage: "t", item: "ore", count: 1 });
    g.command("a", { type: "takeItem", storage: "t", item: "chalk", count: 7 });
    expect([g.counts(), stored(g, "t")]).toEqual([{ ore: 3, chalk: 2 }, { ore: 2 }]);
    expect(g.heard("itemsStored").map(({ items }) => items)).toEqual([[{ item: "ore", count: 3 }], [{ item: "chalk", count: 2 }]]);
    expect(g.heard("itemsTaken").map(({ items }) => items)).toEqual([[{ item: "ore", count: 1 }], [{ item: "chalk", count: 2 }]]);
  });

  it("räumt nur ein, wovon schon etwas darin liegt", () => {
    const g = yard();
    g.give("a", { ore: 5, chalk: 2, fiber: 1 });
    g.patch({ placed: [chest("t", 3, { ore: 1, fiber: 4 })] });
    g.command("a", { type: "storeMatching", storage: "t" });
    expect([g.counts(), stored(g, "t")]).toEqual([{ chalk: 2 }, { ore: 6, fiber: 5 }]);
    g.command("a", { type: "storeMatching", storage: "t" });
    expect(g.rejections()).toEqual(["missingItems"]);
  });

  it("nimmt auch Werkzeug, Waffen und Kleidung, und was man trug, zieht man dafür aus", () => {
    const g = yard();
    g.dress("a", { pickaxe: 1, club: 1, jacket: 1 });
    g.patch({ placed: [chest("t", 3)] });
    for (const item of ["pickaxe", "club", "jacket"]) g.command("a", { type: "storeItem", storage: "t", item, count: 1 });
    expect(g.rejections()).toEqual([]);
    expect([g.counts(), stored(g, "t"), g.player().worn]).toEqual([{}, { pickaxe: 1, club: 1, jacket: 1 }, {}]);
  });

  it("lehnt Unsinn ab", () => {
    const g = yard();
    g.give("a", { ore: 2 });
    g.patch({ placed: [chest("t", 3), chest("fern", 9)] });
    for (const count of [0, -1, 0.5, NaN]) g.command("a", { type: "storeItem", storage: "t", item: "ore", count });
    g.command("a", { type: "storeItem", storage: "fern", item: "ore", count: 1 });
    g.command("a", { type: "storeItem", storage: "gibt es nicht", item: "ore", count: 1 });
    g.command("a", { type: "takeItem", storage: "t", item: "ore", count: 1 });
    expect(g.rejections()).toEqual(["unknownId", "unknownId", "unknownId", "unknownId", "wrongPlace", "unknownId", "missingItems"]);
    expect(g.counts()).toEqual({ ore: 2 });
  });

  it("legt frisch Gefundenes mit weg, und das gewählte Bauteil auch aus der Hand", () => {
    const g = yard(undefined, []);
    g.give("a", { ore: 2, block: 1 });
    g.patchPlayer("a", { gathered: { counts: { ore: 2 } }, airSeconds: 1 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.patch({ placed: [chest("t", 3)] });
    g.patchPlayer("a", { airSeconds: 1 });
    g.command("a", { type: "storeItem", storage: "t", item: "ore", count: 2 });
    g.command("a", { type: "storeItem", storage: "t", item: "block", count: 1 });
    expect(g.player()).toMatchObject({ gathered: { counts: {} }, selectedPlaceable: null });
  });

  it("trägt Namen und Farbe", () => {
    const g = yard();
    g.patch({ placed: [chest("t", 3)] });
    g.command("a", { type: "labelStorage", storage: "t", name: "  Bretter  ", color: "teal" });
    expect(g.state().placed).toMatchObject([{ name: "Bretter", color: "teal" }]);
    g.command("a", { type: "labelStorage", storage: "t", name: "x".repeat(21), color: "teal" });
    expect(g.rejections()).toEqual(["unknownId"]);
    g.command("a", { type: "labelStorage", storage: "t", name: " ", color: "rust" });
    expect(g.state().placed?.[0]).toEqual({ ...chest("t", 3), inventory: { counts: {}, slots: [], aside: [] }, color: "rust" });
  });
});

describe("Truhen beim Craften", () => {
  it("zählen im Hafen mit, zuerst zahlt aber die Tasche", () => {
    const g = yard();
    g.give("a", { chalk: 1 });
    g.patch({ placed: [chest("t", 3, { chalk: 1 }), chest("u", 4, { chalk: 4, ore: 1 })] });
    const cost = [{ item: "chalk", count: 2 }];
    expect(costParts(g.content, g.state(), g.player(), cost)).toEqual([{ item: "chalk", count: 2, have: 6, fromBag: 1, fromStorage: 1 }]);
    g.command("a", { type: "craft", recipe: "ladder" });
    expect([g.counts(), stored(g, "t"), stored(g, "u")]).toEqual([{ ladder: 3 }, {}, { chalk: 4, ore: 1 }]);
    g.command("a", { type: "buildStation", station: "table" });
    expect(stored(g, "u")).toEqual({ ore: 1 });
  });

  it("zählen nicht, wenn die Figur oder die Truhe draußen ist", () => {
    const g = yard();
    g.patch({ placed: [chest("draußen", 5, { chalk: 9 })] });
    g.command("a", { type: "craft", recipe: "ladder" });
    g.patch({ placed: [chest("drinnen", 4, { chalk: 9 })] });
    g.patchPlayer("a", { position: { x: 5.6, y: 3 } });
    g.command("a", { type: "craft", recipe: "ladder" });
    expect(g.rejections()).toEqual(["missingItems", "missingItems"]);
    expect(stockOf(g.content, g.state(), g.player()).counts).toEqual({});
  });

  it("zählen auch dafür, dass man etwas schon hat: Ein zweites Stück kostet sonst umsonst", () => {
    const g = yard();
    g.give("a", { chalk: 5 });
    g.patch({ placed: [chest("t", 3, { jacket: 1 })] });
    g.command("a", { type: "craft", recipe: "jacket" });
    expect([g.counts(), g.rejections()]).toEqual([{ chalk: 5 }, ["alreadyDone"]]);
    g.patch({ placed: [chest("t", 9, { jacket: 1 })] });
    g.command("a", { type: "craft", recipe: "jacket" });
    expect(g.counts()).toEqual({ chalk: 4, jacket: 1 });
  });

  it("nehmen nichts weg, wenn am Ende doch etwas fehlt", () => {
    const g = yard();
    g.give("a", { chalk: 1 });
    g.patch({ placed: [chest("t", 3, { chalk: 2 })] });
    g.command("a", { type: "buildStation", station: "table" });
    expect(g.rejections()).toEqual(["missingItems"]);
    expect([g.counts(), stored(g, "t")]).toEqual([{ chalk: 1 }, { chalk: 2 }]);
  });
});
