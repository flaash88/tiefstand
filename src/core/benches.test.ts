import { describe, expect, it } from "vitest";
import { WORKBENCH, type GameContent, type ItemDef, type MapObject, type PlacedState, type RecipeDef, type SlotStack, type StationState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { testCombat } from "./testCombat";
import { testContent, testItems, testMap } from "./testContent";
import { testGame } from "./testGame";

const benches: readonly ItemDef[] = [
  { id: "workbench", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: WORKBENCH, width: 2, upgrades: [{ cost: [{ item: "chalk", count: 3 }] }, { cost: [{ item: "chalk", count: 9 }] }] } },
  { id: "forge", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: "forge", width: 3, upgrades: [], needsFire: true } },
  { id: "stove", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: "stove", width: 2, upgrades: [] } },
  { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.5 },
  { id: "stone", kind: "fixture", sets: "lureStone", takeSeconds: 0.5, lure: { pushSpeed: 2.6, hearing: 10, seconds: 6 } },
  { id: "camp", kind: "fixture", sets: "restPlace" },
  { id: "hook", kind: "weapon", slot: "melee", light: { kind: "strike", windupSeconds: 0.1, activeSeconds: 0.1, recoverSeconds: 0.2, damage: 10, reach: 3, knockback: 6 }, heavy: { kind: "strike", windupSeconds: 0.1, activeSeconds: 0.1, recoverSeconds: 0.2, damage: 10, reach: 3, knockback: 6 } },
];
const recipes: readonly RecipeDef[] = [
  { id: "ladder", station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: "ladder", count: 1 } },
  { id: "pickaxe", station: "harbor", cost: [{ item: "chalk", count: 1 }], result: { item: "pickaxe", count: 1 } },
  { id: "bottle", station: "harbor", level: 2, cost: [{ item: "chalk", count: 1 }], result: { item: "bottle", count: 1 } },
  { id: "hook", station: "harbor", needs: "forge", cost: [{ item: "ore", count: 1 }], result: { item: "hook", count: 1 } },
];
const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 8, height: 4 };
const AIR = "........................................";
const GROUND = "########################################";
/** Hafen links, rechts davon freies Land. Die Werkbank steht am Anfang bei (4,3). */
function content(rows = [AIR, AIR, AIR, AIR, GROUND], more: Partial<GameContent["map"]> = {}): GameContent {
  const base = testContent({ ...testMap(rows, { x: 1, y: 3 }, 100, [harbor]), workbench: { x: 4, y: 3 }, ...more }, { items: [...testItems, ...benches], recipes, stations: [{ id: "table", cost: [] }] });
  return { ...base, tuning: { ...base.tuning, player: { ...base.tuning.player, buildReach: 6 }, stationReach: 8, bag: { slots: 6, storageSlots: 4, stacks: { material: 20 } } } };
}
function yard(at = { x: 20.5, y: 4 }, used = content(), ids?: string[]) {
  const g = testGame(used, ids);
  for (const { id } of g.state().players) g.patchPlayer(id, { position: at });
  return g;
}
const stations = (state: { readonly placed?: readonly PlacedState[] }) => (state.placed ?? []).filter((thing): thing is StationState => thing.kind === "station");
const bag = (...stacks: readonly SlotStack[]) => {
  const slots = [...stacks, ...Array.from({ length: 6 - stacks.length }, () => null)];
  const counts: Record<string, number> = {};
  for (const { item, count } of stacks) counts[item] = (counts[item] ?? 0) + count;
  return { counts, slots, aside: [] };
};
type Game = ReturnType<typeof yard>;
const put = (g: Game, item: string, aim = { x: 21.5, y: 3.5 }) => {
  g.command("a", { type: "selectPlaceable", item });
  g.press("a", { build: true, aim });
};

describe("Werkbank am Anfang", () => {
  it("steht dort, wo die Karte sie vorsieht, und gehört allen", () => {
    expect(stations(testGame(content(), ["a", "b"]).state())).toEqual([expect.objectContaining({ item: "workbench", station: WORKBENCH, x: 4, y: 3, width: 2, level: 1 })]);
  });

  it("fehlt, solange es sie in den Inhalten nicht gibt: Dann ist der Hafen die Werkbank", () => {
    const old = content();
    const g = testGame({ ...old, items: testItems });
    expect(stations(g.state())).toEqual([]);
    expect(g.focus().stations).toEqual([{ station: WORKBENCH, level: 1, placed: null }]);
    g.give("a", { chalk: 1 });
    g.command("a", { type: "craft", recipe: "pickaxe" });
    expect(g.counts()).toEqual({ pickaxe: 1 });
  });
});

describe("Werkplatz aufstellen", () => {
  it("steht auf allen Feldern, über die er reicht, und ist aus der Tasche weg", () => {
    const g = yard();
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 1 }) });
    put(g, "forge", { x: 23.5, y: 3.5 });
    expect(stations(g.state())[1]).toMatchObject({ station: "forge", x: 22, y: 3, width: 3, level: 1 });
    expect(g.counts()).toEqual({});
    expect(g.heard("fixtureBuilt")).toEqual([expect.objectContaining({ player: "a", x: 22, y: 3, item: "forge" })]);
  });

  it("zeigt vorher, wo er stünde, auch ohne Maus und nach links", () => {
    const g = yard();
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 1 }), selectedPlaceable: "forge" });
    expect(g.focus().buildPreview).toEqual({ at: { x: 21, y: 3 }, item: "forge", problem: null, width: 3 });
    g.patchPlayer("a", { facing: "left" });
    expect(g.focus().buildPreview).toEqual({ at: { x: 17, y: 3 }, item: "forge", problem: null, width: 3 });
  });

  it("weicht unter der Maus so weit zur Seite, dass er passt", () => {
    const g = yard({ x: 20.5, y: 4 }, content(["........................#...............", "........................#...............", "........................#...............", "........................#...............", GROUND]));
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 1 }), selectedPlaceable: "forge" });
    g.step({ a: { aim: { x: 23.5, y: 3.5 } } });
    expect(g.focus().buildPreview).toMatchObject({ at: { x: 21, y: 3 }, problem: null });
  });

  const WALLS = "................###......###............";
  const between = (x: number) => yard({ x, y: 4 }, content([WALLS, WALLS, WALLS, WALLS, GROUND]));

  it("weicht auch einer Wand links aus und steht nie im Fels", () => {
    const g = between(20.5);
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 1 }) });
    put(g, "forge", { x: 19.5, y: 3.5 });
    expect(stations(g.state())[1]).toMatchObject({ x: 19, width: 3 });
  });

  it.each([[19.5, "left"], [20.5, "left"], [23.5, "right"], [24.5, "right"]] as const)("nennt auch ohne Maus den Grund vor einer Wand: %s %s", (x, facing) => {
    const g = between(x);
    g.patchPlayer("a", { facing, inventory: bag({ item: "forge", count: 1 }), selectedPlaceable: "forge" });
    expect(g.focus().buildPreview?.problem).toBe("occupied");
  });

  it.each([
    ["ohne festen Boden unter jedem Feld", "noSupport", ["######################..################"], 100],
    ["nur im Trockenen", "wet", [GROUND], 1],
  ])("geht %s nicht", (_, problem, ground, surfaceY) => {
    const used = content([AIR, AIR, AIR, AIR, ...ground, GROUND], { startSurfaceY: surfaceY });
    const g = yard({ x: 20.5, y: 4 }, used);
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 1 }), selectedPlaceable: "forge" });
    g.step({ a: { aim: { x: 22.5, y: 3.5 } } });
    expect(g.focus().buildPreview?.problem).toBe(problem);
  });

  it("geht nicht, wo schon etwas steht, und neben ihm hat eine Truhe wieder Platz", () => {
    const g = yard();
    g.patchPlayer("a", { inventory: bag({ item: "forge", count: 2 }, { item: "chest", count: 2 }) });
    put(g, "forge", { x: 22.5, y: 3.5 });
    put(g, "chest", { x: 23.5, y: 3.5 });
    put(g, "chest", { x: 24.5, y: 3.5 });
    expect((g.state().placed ?? []).map(({ item, x }) => [item, x])).toEqual([["workbench", 4], ["forge", 21], ["chest", 24]]);
  });

  it("hält den Boden unter sich fest", () => {
    const g = yard({ x: 20.5, y: 4 }, content([AIR, AIR, AIR, AIR, "####################kkkkkkkk############", GROUND]));
    g.patchPlayer("a", { inventory: bag({ item: "workbench", count: 1 }) });
    put(g, "workbench", { x: 21.5, y: 3.5 });
    g.run(1, { a: { mine: true, aim: { x: 22.5, y: 4.5 } } });
    expect(g.world().tileAt(22, 4)).toBe("chalk");
    g.run(1, { a: { mine: true, aim: { x: 20.5, y: 4.5 } } });
    expect(g.world().tileAt(20, 4)).toBeNull();
  });
});

describe("Werkplatz versetzen und ausbauen", () => {
  it("kommt beim Abbauen mit seiner Stufe zurück und steht danach mit ihr wieder da", () => {
    const g = yard({ x: 7.5, y: 4 });
    g.patchPlayer("a", { inventory: bag({ item: "chalk", count: 4 }) });
    const [bench] = stations(g.state());
    g.command("a", { type: "upgradeStation", placed: bench?.id ?? "", level: 2 });
    expect(g.heard("stationUpgraded")).toEqual([{ player: "a", placed: bench?.id, station: WORKBENCH, level: 2 }]);
    g.run(0.6, { a: { mine: true, aim: { x: 5.5, y: 3.5 } } });
    expect(stations(g.state())).toEqual([]);
    expect(g.player().inventory.slots).toContainEqual({ item: "workbench", count: 1, piece: { upgrades: 1 } });
    g.patchPlayer("a", { position: { x: 20.5, y: 4 } });
    put(g, "workbench");
    expect(stations(g.state())).toEqual([expect.objectContaining({ x: 21, level: 2 })]);
  });

  it("kommt weg, wenn man auf ihn zeigt, auch wenn vorn auf ihm ein Stein liegt", () => {
    const g = yard({ x: 19.5, y: 4 });
    g.patchPlayer("a", { inventory: bag({ item: "stone", count: 1 }, { item: "forge", count: 1 }) });
    put(g, "stone", { x: 21.5, y: 3.5 });
    put(g, "forge", { x: 25.5, y: 3.5 });
    const isShort = () => (g.state().placed ?? []).some((thing) => thing.kind === "lureStone" && thing.position.x < 23.3);
    for (let n = 0; n < 600 && isShort(); n++) g.step({ a: { moveX: 1 } });
    g.run(1.5, {});
    expect((g.state().placed ?? []).find(({ kind }) => kind === "lureStone")?.x).toBe(24);
    g.patchPlayer("a", { position: { x: 27.6, y: 4 }, facing: "left" });
    g.run(0.6, { a: { mine: true, aim: { x: 26.5, y: 3.5 } } });
    expect(g.counts()).toEqual({ forge: 1 });
  });

  it("nimmt von zweien zuerst den besseren aus der Tasche", () => {
    const g = yard();
    g.patchPlayer("a", { inventory: bag({ item: "workbench", count: 1 }, { item: "workbench", count: 1, piece: { upgrades: 1 } }) });
    put(g, "workbench");
    expect(stations(g.state())[1]).toMatchObject({ level: 2 });
    expect(g.player().inventory.slots?.filter(Boolean)).toEqual([{ item: "workbench", count: 1 }]);
  });

  it("nennt den Grund, wenn der Ausbau nicht geht, und nimmt dann nichts", () => {
    const g = yard({ x: 7.5, y: 4 });
    const placed = stations(g.state())[0]?.id ?? "";
    const upgrade = (level: number, id = placed) => g.command("a", { type: "upgradeStation", placed: id, level });
    upgrade(2, "nobody");
    upgrade(2);
    g.patchPlayer("a", { inventory: bag({ item: "chalk", count: 9 }) });
    upgrade(3);
    g.patchPlayer("a", { position: { x: 20.5, y: 4 } });
    upgrade(2);
    g.patchPlayer("a", { position: { x: 7.5, y: 4 } });
    upgrade(2);
    upgrade(2);
    upgrade(3);
    upgrade(4);
    expect(g.rejections()).toEqual(["unknownId", "missingItems", "notReady", "wrongPlace", "alreadyDone", "missingItems", "unknownId"]);
    expect(g.counts()).toEqual({ chalk: 6 });
  });

  it("wirkt zu zweit nicht doppelt", () => {
    const g = yard({ x: 7.5, y: 4 }, content(), ["a", "b"]);
    for (const id of ["a", "b"]) g.patchPlayer(id, { inventory: bag({ item: "chalk", count: 3 }) });
    const command = { type: "upgradeStation", placed: stations(g.state())[0]?.id ?? "", level: 2 } as const;
    g.step({}, [{ player: "a", command }, { player: "b", command }]);
    expect([g.counts("a"), g.counts("b"), g.rejections()]).toEqual([{}, { chalk: 3 }, ["alreadyDone"]]);
  });
});

describe("Craften an Werkplätzen", () => {
  it("gilt bis acht Felder weit, auch draußen, und nicht mehr im ganzen Hafen", () => {
    const g = yard({ x: 14, y: 4 });
    g.give("a", { chalk: 5 });
    g.command("a", { type: "craft", recipe: "pickaxe" });
    expect(g.counts()).toEqual({ chalk: 4, pickaxe: 1 });
    g.give("a", { chalk: 5 });
    g.patchPlayer("a", { position: { x: 14.6, y: 4 } });
    g.command("a", { type: "craft", recipe: "pickaxe" });
    expect(g.rejections()).toEqual(["wrongPlace"]);
  });

  it("verlangt die nötige Stufe, und von zwei gleichen zählt die bessere", () => {
    const g = yard();
    g.patchPlayer("a", { inventory: bag({ item: "workbench", count: 1 }, { item: "chalk", count: 5 }) });
    put(g, "workbench");
    g.command("a", { type: "craft", recipe: "bottle" });
    expect(g.rejections()).toEqual(["notReady"]);
    g.patchPlayer("a", { inventory: bag({ item: "workbench", count: 1, piece: { upgrades: 1 } }, { item: "chalk", count: 5 }) });
    put(g, "workbench", { x: 18.5, y: 3.5 });
    expect(g.focus().stations).toEqual([{ station: WORKBENCH, level: 2, placed: stations(g.state())[2]?.id }]);
    g.command("a", { type: "craft", recipe: "bottle" });
    expect(g.counts()).toEqual({ chalk: 4, bottle: 1 });
  });

  it("zählt Truhen in der Nähe mit, auch außerhalb des Hafens, und weiter entfernte nicht", () => {
    const g = yard();
    const chest = (id: string, x: number): PlacedState => ({ id, kind: "storage", item: "chest", x, y: 3, inventory: { counts: { chalk: 1 } } });
    g.patch({ placed: [chest("near", 27), chest("far", 31)] });
    g.command("a", { type: "craft", recipe: "ladder" });
    g.command("a", { type: "craft", recipe: "ladder" });
    expect([g.counts(), g.rejections()]).toEqual([{ ladder: 1 }, ["missingItems"]]);
  });

  it("geht am ausgebauten Rastplatz mit allem, was im Hafen steht, nur nicht mit der Esse", () => {
    const g = yard();
    const [bench] = stations(g.state());
    const forge: PlacedState = { id: "f", kind: "station", item: "forge", station: "forge", level: 1, width: 3, x: 0, y: 3 };
    const camp = (isUpgraded: boolean): PlacedState => ({ id: "camp", kind: "restPlace", item: "camp", x: 22, y: 3, isUpgraded });
    const placed = bench ? [{ ...bench, level: 2 }, forge] : [];
    g.patch({ placed: [...placed, camp(false)], progress: { ...g.state().progress, stations: ["table"] } });
    expect(g.focus().stations).toEqual([]);
    g.patch({ placed: [...placed, camp(true)] });
    expect(g.focus().stations).toEqual([{ station: WORKBENCH, level: 2, placed: null }, { station: "table", level: 1, placed: null }]);
    const stove: PlacedState = { id: "s", kind: "station", item: "stove", station: "stove", level: 1, width: 2, x: 6, y: 3 };
    g.patch({ placed: [...placed, stove, { ...stove, id: "outside", station: "elsewhere", x: 35 }, camp(true)] });
    expect(g.focus().stations?.map(({ station }) => station)).toEqual([WORKBENCH, "stove", "table"]);
  });
});

describe("Werkbank neben einem ausgebauten Rastplatz", () => {
  const camp: PlacedState = { id: "camp", kind: "restPlace", item: "camp", x: 22, y: 3, isUpgraded: true };
  const beside = (id: string, x: number): StationState => ({ id, kind: "station", item: "workbench", station: WORKBENCH, level: 1, width: 2, x, y: 3 });
  const atCamp = (...others: readonly StationState[]) => {
    const g = yard();
    const [home] = stations(g.state());
    g.patch({ placed: [...(home ? [{ ...home, level: 2 }] : []), ...others, camp] });
    return g;
  };

  it("nennt auch die nächste, die hier steht, wenn die im Hafen besser ist, und sie lässt sich ausbauen", () => {
    const g = atCamp(beside("far", 26), beside("near", 18));
    expect(g.focus().stations).toEqual([{ station: WORKBENCH, level: 2, placed: null, standing: { placed: "near", level: 1 } }]);
    g.give("a", { chalk: 3 });
    g.command("a", { type: "upgradeStation", placed: "near", level: 2 });
    expect(g.rejections()).toEqual([]);
    expect(g.focus().stations).toEqual([{ station: WORKBENCH, level: 2, placed: "near" }]);
  });

  it("nennt keine, wenn hier keine steht", () => {
    expect(atCamp().focus().stations).toEqual([{ station: WORKBENCH, level: 2, placed: null }]);
  });
});

describe("E am Werkplatz", () => {
  it("öffnet den nächsten, und was näher ist, geht vor", () => {
    const g = yard({ x: 7, y: 4 });
    const [bench] = stations(g.state());
    expect(g.focus().nearbyStation).toEqual({ id: bench?.id, isAimed: false });
    g.press("a", { interact: true });
    expect(g.heard("stationOpened")).toEqual([{ player: "a", placed: bench?.id, station: WORKBENCH }]);
    g.patch({ placed: [...(g.state().placed ?? []), { id: "c", kind: "storage", item: "chest", x: 7, y: 3, inventory: { counts: {} } }] });
    expect([g.focus().nearbyStation, g.focus().nearbyStorage]).toEqual([null, { id: "c", isAimed: false }]);
    g.step({ a: { aim: { x: 5.5, y: 3.5 } } });
    expect([g.focus().nearbyStation, g.focus().nearbyStorage]).toEqual([{ id: bench?.id, isAimed: true }, null]);
  });

  it("nimmt den Rastplatz oder den gekippten Steg, auf den man zeigt, auch wenn ein Werkplatz näher ist", () => {
    const base = content();
    const g = yard(undefined, { ...base, tuning: { ...base.tuning, combat: testCombat } });
    const forge: PlacedState = { id: "f", kind: "station", item: "forge", station: "forge", level: 1, width: 3, x: 18, y: 3 };
    const camp: PlacedState = { id: "camp", kind: "restPlace", item: "camp", x: 22, y: 3, isUpgraded: false };
    const plank: PlacedState = { id: "plank", kind: "tiltStep", item: "plank", x: 23, y: 2, side: -1, fields: 3, drop: 1.5 };
    g.patch({ placed: [forge, camp] });
    expect(g.focus()).toMatchObject({ nearbyStation: { id: "f" } });
    const atCamp = { aim: { x: 22.5, y: 3.5 } };
    g.step({ a: atCamp });
    expect(g.focus().nearbyStation).toBeNull();
    g.press("a", { interact: true, ...atCamp });
    expect(g.player().resting).toBe("camp");

    g.patchPlayer("a", { resting: null, position: { x: 21, y: 4 } });
    g.patch({ placed: [forge, { ...camp, x: 20 }, plank] });
    const atPlank = { aim: { x: 22.5, y: 2.5 } };
    g.step({ a: atPlank });
    expect(g.focus()).toMatchObject({ nearbyStation: null, nearbyStep: "plank", nearbyRestPlace: null });
    g.press("a", { interact: true, ...atPlank });
    expect([g.heard("tiltStepRaised").length, g.player().resting ?? null]).toEqual([1, null]);
  });
});

describe("Werkstatt außerhalb des Hafens", () => {
  it("aufstellen, ausbauen, dort craften, und nach dem Laden steht alles noch", () => {
    const used = content();
    const g = yard({ x: 20.5, y: 4 }, used, ["solo"]);
    const send = (command: Parameters<typeof g.command>[1]) => g.command("solo", command);
    g.patchPlayer("solo", { inventory: bag({ item: "workbench", count: 1 }, { item: "forge", count: 1 }, { item: "chest", count: 1 }, { item: "chalk", count: 9 }, { item: "ore", count: 2 }) });
    for (const [item, x] of [["workbench", 17.5], ["forge", 22.5], ["chest", 20.5]] as const) {
      send({ type: "selectPlaceable", item });
      g.press("solo", { build: true, aim: { x, y: 3.5 } });
    }
    const [, mine] = stations(g.state());
    send({ type: "upgradeStation", placed: mine?.id ?? "", level: 2 });
    for (const recipe of ["pickaxe", "bottle", "hook"]) send({ type: "craft", recipe });
    expect(g.rejections()).toEqual([]);
    expect(g.counts("solo")).toEqual({ chalk: 4, ore: 1, pickaxe: 1, bottle: 1, hook: 1 });

    const loaded = readSave(writeSave(g.state(), ""), used);
    const state = "state" in loaded ? loaded.state : null;
    expect(state?.placed).toEqual(g.state().placed);
    expect(state && g.simulation.focusOf(state, "solo").stations).toEqual(g.focus("solo").stations);
  });
});

describe("Alte Stände", () => {
  const reload = (used: GameContent, change: (state: ReturnType<ReturnType<typeof testGame>["state"]>) => object) => {
    const state = testGame(used, ["solo"]).state();
    const loaded = readSave(writeSave({ ...state, ...change(state) }, ""), used);
    if ("problem" in loaded) throw new Error(loaded.problem);
    return loaded.state;
  };

  it("finden eine Werkbank vor, wo sie hingehört, oder daneben, wenn dort schon etwas steht", () => {
    expect(stations(reload(content(), () => ({ placed: undefined })))).toEqual([expect.objectContaining({ x: 4, y: 3, width: 2, level: 1 })]);
    const chest: PlacedState = { id: "c", kind: "storage", item: "chest", x: 5, y: 3, inventory: { counts: {} } };
    const [bench] = stations(reload(content(), () => ({ placed: [chest] })));
    expect([bench?.y, [3, 4, 5].includes(bench?.x ?? 5)]).toEqual([3, false]);
  });

  it("finden sie an ihrem Platz, auch wenn eine Truhe für Überzähliges dazukommt", () => {
    const state = reload(content(undefined, { workbench: { x: 1, y: 3 } }), ({ players }) => ({
      placed: [],
      players: players.map((player) => ({ ...player, inventory: { counts: { chalk: 150 } } })),
    }));
    expect(stations(state)).toEqual([expect.objectContaining({ x: 1, y: 3 })]);
    expect(state.placed?.filter(({ kind }) => kind === "storage")).toHaveLength(1);
    expect(state.drops ?? []).toEqual([]);
  });

  it("rücken eine Truhe beiseite, wenn die Werkbank sonst nirgends Platz hat, und sonst nichts", () => {
    const walls = `#.#..#.#${AIR.slice(8)}`;
    const narrow = content([walls, walls, walls, walls, GROUND], { workbench: { x: 3, y: 3 } });
    const chest: PlacedState = { id: "c", kind: "storage", item: "chest", x: 4, y: 3, inventory: { counts: { chalk: 5 } } };
    const { placed = [], drops = [] } = reload(narrow, () => ({ placed: [chest] }));
    expect(stations({ placed })).toEqual([expect.objectContaining({ x: 3, y: 3 })]);
    const moved = placed.find(({ id }) => id === "c");
    expect([1, 6]).toContain(moved?.x);
    expect(moved).toMatchObject({ kind: "storage", inventory: { counts: { chalk: 5 } } });
    expect(drops).toEqual([]);
    const full = reload(narrow, () => ({ placed: [chest, { ...chest, id: "d", x: 1 }, { ...chest, id: "e", x: 6 }] }));
    expect([stations(full), full.placed?.map(({ x }) => x), full.drops?.map(({ stack }) => stack.item)]).toEqual([[], [4, 1, 6], ["workbench"]]);
  });

  it("räumen den Platz der Werkbank frei, bevor Truhen für Überzähliges die letzten Felder nehmen", () => {
    const walls = `#.#..#.#${AIR.slice(8)}`;
    const narrow = content([walls, walls, walls, walls, GROUND], { workbench: { x: 3, y: 3 } });
    const chest: PlacedState = { id: "c", kind: "storage", item: "chest", x: 4, y: 3, inventory: { counts: { chalk: 5 } } };
    // Sechs Fächer trägt sie, vier fasst eine Truhe: Es bräuchte beide freien Felder.
    const state = reload(narrow, ({ players }) => ({ placed: [chest], players: players.map((player) => ({ ...player, inventory: { counts: { chalk: 20 * 11 } } })) }));
    expect(stations(state)).toEqual([expect.objectContaining({ x: 3, y: 3 })]);
    const chests = (state.placed ?? []).flatMap((thing) => (thing.kind === "storage" ? [thing] : []));
    expect(chests.map(({ x }) => x).toSorted()).toEqual([1, 6]);
    const all = [...state.players.map(({ inventory }) => inventory), ...chests.map(({ inventory }) => inventory)].reduce((sum, { counts }) => sum + (counts.chalk ?? 0), 0);
    expect(all + (state.drops ?? []).reduce((sum, { stack }) => sum + stack.count, 0)).toBe(225);
    const again = readSave(writeSave(state, ""), narrow);
    expect("state" in again && again.state.placed).toEqual(state.placed);
  });

  it("nehmen den alten Platz der Werkbank für eine Truhe, wenn sie längst woanders steht", () => {
    const walls = `#.#..###${AIR.slice(8)}`;
    const narrow = content([walls, walls, walls, walls, GROUND], { workbench: { x: 3, y: 3 } });
    const moved: PlacedState = { id: "bank", kind: "station", item: "workbench", station: WORKBENCH, x: 12, y: 3, width: 2, level: 1 };
    const state = reload(narrow, ({ players }) => ({ placed: [moved], players: players.map((player) => ({ ...player, inventory: { counts: { chalk: 20 * 14 } } })) }));
    expect(state.placed?.flatMap(({ kind, x }) => (kind === "storage" ? [x] : [])).toSorted()).toEqual([1, 3]);
    expect(state.drops ?? []).toEqual([]);
  });

  it("bekommen keine zweite, solange jemand seine in der Tasche oder in einer Truhe hat", () => {
    const held = reload(content(), ({ players }) => ({ placed: [], players: players.map((player) => ({ ...player, inventory: bag({ item: "workbench", count: 1 }) })) }));
    const stored = reload(content(), () => ({ placed: [{ id: "c", kind: "storage", item: "chest", x: 6, y: 3, inventory: { counts: { workbench: 1 } } }] }));
    expect([stations(held), stations(stored)]).toEqual([[], []]);
  });

  it("legen sie hin, wenn im ganzen Hafen kein Platz ist", () => {
    const tight = content([AIR, AIR, AIR, AIR, `#.#.#.#.${GROUND.slice(8)}`, GROUND], { workbench: undefined });
    const state = reload(tight, () => ({ placed: [] }));
    expect([stations(state), state.drops?.map(({ stack }) => stack)]).toEqual([[], [{ item: "workbench", count: 1 }]]);
  });

  it("richten sich nach den heutigen Inhalten, wenn sich Breite oder Stufen geändert haben", () => {
    const [bench] = stations(reload(content(), ({ placed = [] }) => ({ placed: placed.map((thing) => ({ ...thing, level: 9, width: 1 })) })));
    expect(bench).toMatchObject({ level: 3, width: 2 });
  });

  const update = (placed: readonly PlacedState[], before: GameContent, now = before) => {
    const state = testGame(before, ["solo"]).state();
    const loaded = readSave(writeSave({ ...state, placed: [...placed] }, ""), now);
    return "state" in loaded ? loaded.state : state;
  };
  const bench = (x: number, more: Partial<StationState> = {}): StationState => ({ id: "bank", kind: "station", item: "workbench", station: WORKBENCH, x, y: 3, width: 2, level: 1, ...more });
  const wider = (used: GameContent): GameContent => ({
    ...used,
    items: used.items.map((item) => (item.kind === "fixture" && item.id === "workbench" && item.bench ? { ...item, bench: { ...item.bench, width: 3 } } : item)),
  });

  it("rücken einen Werkplatz an einen freien Ort, wenn er nicht mehr passt, und nie in die Wand", () => {
    const walled = content([AIR, AIR, AIR, "..#...#.................................", GROUND]);
    expect(stations(update([bench(4)], walled, wider(walled)))).toEqual([bench(3, { width: 3 })]);
  });

  it("rücken ihn auch weg, wenn er breiter wird und daneben schon etwas steht", () => {
    const chest: PlacedState = { id: "c", kind: "storage", item: "chest", x: 6, y: 3, inventory: { counts: { chalk: 5 } } };
    const { placed = [] } = update([bench(4), chest], content(), wider(content()));
    expect(placed.find(({ id }) => id === "c")).toMatchObject({ x: 6 });
    const [moved] = stations({ placed });
    expect(moved).toMatchObject({ id: "bank", width: 3 });
    expect([0, 1, 2, 3]).toContain(moved?.x);
  });

  it("legen ihn mit seiner Stufe hin, wenn nirgends Platz ist", () => {
    const cramped = content([AIR, AIR, AIR, "..#..#.#................................", GROUND]);
    const state = update([bench(3, { level: 3 })], cramped, wider(cramped));
    expect(stations(state)).toEqual([]);
    expect(state.drops?.map(({ stack }) => stack)).toEqual([{ item: "workbench", count: 1, piece: { upgrades: 2 } }]);
  });

  it("lassen ihn stehen, wenn nur ein Stein auf ihm liegt", () => {
    const stone: PlacedState = { id: "s", kind: "lureStone", item: "stone", x: 12, y: 3, position: { x: 12.6, y: 4 }, velocity: { x: 0, y: 0 } };
    expect(stations(update([stone, bench(12)], content()))).toEqual([bench(12)]);
  });

  it("halten eine unsinnige Breite aus", () => {
    const state = update([bench(4), bench(12, { id: "x", item: "gone", width: 9e15 })], content());
    expect(stations(state).map(({ id, x, width }) => [id, x, width])).toEqual([["bank", 4, 2], ["x", 12, 1]]);
  });

  it("bekommen keine Werkbank, wo es keinen Hafen gibt", () => {
    const { workbench: _, ...map } = content().map;
    const state = testGame({ ...content(), map: { ...map, objects: map.objects.filter(({ kind }) => kind !== "harbor") } }).state();
    expect([stations(state), state.drops ?? []]).toEqual([[], []]);
  });
});
