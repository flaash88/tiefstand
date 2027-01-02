import { describe, expect, it } from "vitest";
import { WORKBENCH, type GameContent, type GameState, type ItemDef, type MapObject, type RecipeDef, type RecipeWay } from "../contracts";
import { readSave, writeSave } from "./saves";
import { testContent, testItems, testMap } from "./testContent";
import { testGame } from "./testGame";

const benches: readonly ItemDef[] = [
  { id: "workbench", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: WORKBENCH, width: 2, upgrades: [{ cost: [{ item: "chalk", count: 1 }] }] } },
  { id: "forge", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: "forge", width: 3, upgrades: [] } },
  { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.5 },
  { id: "sack", kind: "bag", slots: 30 },
];
const recipe = (id: string, learnedBy?: RecipeWay, more: Partial<RecipeDef> = {}): RecipeDef => ({ id, station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: id, count: 1 }, ...(learnedBy && { learnedBy }), ...more });
const plan: MapObject = { id: "plan", kind: "blueprint", look: "plan", x: 9, y: 3 };
const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 8, height: 4 };
const AIR = "....................";

function content(recipes: readonly RecipeDef[], objects: readonly MapObject[] = []): GameContent {
  const base = testContent({ ...testMap([AIR, AIR, AIR, AIR, "####################"], { x: 1, y: 3 }, 100, [harbor, ...objects]), workbench: { x: 4, y: 3 } }, { items: [...testItems, ...benches], recipes, stations: [{ id: "table", cost: [] }] });
  return { ...base, tuning: { ...base.tuning, stationReach: 8 } };
}
const learned = (state: GameState) => state.progress.learned ?? [];

describe("Rezepte lernen", () => {
  it("kennt von Anfang an, was keinen Weg hat, und was die erste Werkbank öffnet, ohne es zu melden", () => {
    const g = testGame(content([recipe("ladder"), recipe("plank", { by: "station" }), recipe("rail", { by: "station" }, { level: 2 })]));
    g.step();
    expect([learned(g.state()), g.heard("recipesLearned")]).toEqual([["plank"], []]);
    g.give("a", { chalk: 9 });
    g.command("a", { type: "craft", recipe: "ladder" });
    g.command("a", { type: "craft", recipe: "rail" });
    expect(g.rejections()).toEqual(["notReady"]);
  });

  it("mit dem Ausbau, sobald die Stufe zum ersten Mal steht, auch in der Pause", () => {
    const g = testGame(content([recipe("rail", { by: "station" }, { level: 2 })]));
    g.give("a", { chalk: 1 });
    const [bench] = g.state().placed ?? [];
    const result = g.simulation.obey(g.state(), [{ player: "a", command: { type: "upgradeStation", placed: bench?.id ?? "", level: 2 } }]);
    expect(learned(result.state)).toEqual(["rail"]);
    expect(result.events.map(({ name }) => name)).toEqual(["stationUpgraded", "recipesLearned"]);
    expect(result.events[1]?.payload).toEqual({ player: "a", recipes: ["rail"], by: "station" });
  });

  it("mit einem Werkplatz, den man hinstellt oder im Haus aufbaut", () => {
    const g = testGame(content([recipe("rail", { by: "station" }, { needs: "forge", station: "harbor" }), recipe("sign", { by: "station" }, { needs: "table", station: "harbor" })]));
    g.give("a", { forge: 1 });
    g.command("a", { type: "selectPlaceable", item: "forge" });
    g.press("a", { build: true });
    expect(learned(g.state())).toEqual(["rail"]);
    g.command("a", { type: "buildStation", station: "table" });
    expect(learned(g.state())).toEqual(["rail", "sign"]);
  });

  it("mit dem ersten Fund eines Stoffs oder einer Beute, für alle, und danach nie wieder", () => {
    const g = testGame(content([recipe("rail", { by: "material", item: "ore" }), recipe("sign", { by: "loot", item: "fiber" })]), ["a", "b"]);
    g.give("b", { ore: 1, fiber: 1 });
    g.step();
    expect(g.heard("recipesLearned")).toEqual([{ player: "b", recipes: ["rail"], by: "material" }, { player: "b", recipes: ["sign"], by: "loot" }]);
    g.give("b", {});
    g.step();
    g.give("a", { ore: 1, chalk: 1 });
    g.step();
    expect(g.heard("recipesLearned")).toHaveLength(2);
    g.command("a", { type: "craft", recipe: "rail" });
    expect(g.counts("a")).toEqual({ ore: 1, rail: 1 });
  });

  const SEVEN = ["ladder", "block", "hatch", "plank", "door", "sign", "rail"];

  it("meldet nie mehr als sechs auf einmal, gelernt ist aber gleich alles", () => {
    const g = testGame(content(SEVEN.map((id) => recipe(id, { by: "material", item: "ore" }))));
    g.give("a", { ore: 1 });
    g.step();
    expect(g.heard("recipesLearned").map(({ recipes }) => recipes.length)).toEqual([6, 1]);
    expect(learned(g.state())).toEqual(SEVEN);
  });

  it("auch von einem Stoff, der im selben Schritt wieder weg ist", () => {
    const g = testGame(content([recipe("ladder"), recipe("sign", undefined, { cost: [{ item: "ladder", count: 1 }] }), recipe("rail", { by: "material", item: "ladder" })]));
    g.give("a", { chalk: 1 });
    g.step({}, ["ladder", "sign"].map((id) => ({ player: "a", command: { type: "craft", recipe: id } as const })));
    expect(g.counts()).toEqual({ sign: 1 });
    expect(learned(g.state())).toEqual(["rail"]);
  });

  it("nennt den, der den Werkplatz ausgebaut hat, auch wenn jemand zugleich etwas anderes hinstellt", () => {
    const g = testGame(content([recipe("rail", { by: "station" }, { level: 2 })]), ["a", "b"]);
    g.give("a", { chalk: 1 });
    g.give("b", { chest: 1 });
    g.patchPlayer("b", { position: { x: 10.5, y: 4 } });
    g.command("b", { type: "selectPlaceable", item: "chest" });
    g.step({ b: { build: true } }, [{ player: "a", command: { type: "upgradeStation", placed: g.state().placed?.[0]?.id ?? "", level: 2 } }]);
    expect(g.heard("fixtureBuilt")).toHaveLength(1);
    expect(g.heard("recipesLearned")).toEqual([{ player: "a", recipes: ["rail"], by: "station" }]);
  });

  it("mit einer Tasche, die man gleich trägt", () => {
    const g = testGame(content([recipe("sack", { by: "blueprint", object: "plan", place: "cave" })], [plan]));
    g.patchPlayer("a", { bag: "sack" });
    g.step();
    expect(learned(g.state())).toEqual(["sack"]);
  });

  it("vom Bauplan an der Wand, und danach bietet er nichts mehr an", () => {
    const g = testGame(content([recipe("rail", { by: "blueprint", object: "plan", place: "cave" })], [plan]));
    g.patchPlayer("a", { position: { x: 9.5, y: 4 } });
    expect(g.focus().nearbyObject).toBe("plan");
    g.press("a", { interact: true });
    expect(g.heard("objectUsed")).toEqual([{ player: "a", object: "plan" }]);
    expect(g.heard("recipesLearned")).toEqual([{ player: "a", recipes: ["rail"], by: "blueprint" }]);
    expect(g.focus().nearbyObject).toBeNull();
  });

  it("lernt die erste Werkbank erst von ihrem Stoff, auch wenn sie dasteht, in der Tasche liegt oder neu geladen wird", () => {
    const used = content([recipe("workbench", { by: "material", item: "ore" })]);
    const g = testGame(used, ["solo"]);
    const loaded = readSave(writeSave(g.state(), ""), used);
    expect([learned(g.state()), "state" in loaded && learned(loaded.state)]).toEqual([[], []]);
    g.give("solo", { workbench: 1 });
    g.step();
    expect(learned(g.state())).toEqual([]);
    g.give("solo", { ore: 1 });
    g.step();
    expect(g.heard("recipesLearned")).toEqual([{ player: "solo", recipes: ["workbench"], by: "material" }]);
  });

  it("wer ein Ding schon hat, kennt auch sein Rezept", () => {
    const g = testGame(content([recipe("rail", { by: "blueprint", object: "plan", place: "cave" })], [plan]));
    g.give("a", { rail: 1 });
    g.step();
    expect(learned(g.state())).toEqual(["rail"]);
  });
});

describe("Rezepte in alten Ständen", () => {
  it("kennt, was zu Werkplatz, Stoff oder Ding gehört, auch aus Truhen, und meldet davon nichts", () => {
    const used = content([recipe("plank", { by: "station" }), recipe("rail", { by: "material", item: "ore" }), recipe("sign", { by: "blueprint", object: "plan", place: "cave" }), recipe("door", { by: "loot", item: "fiber" })], [plan]);
    const before = testGame(used, ["solo"]).state();
    const { learned: _, ...progress } = before.progress;
    const old: GameState = {
      ...before,
      progress,
      placed: [{ id: "c", kind: "storage", item: "chest", x: 6, y: 3, inventory: { counts: { ore: 1 } } }],
      players: before.players.map((player) => ({ ...player, inventory: { counts: { sign: 1 } } })),
    };
    const loaded = readSave(writeSave(old, ""), used);
    const state = "state" in loaded ? loaded.state : before;
    expect(learned(state)).toEqual(["plank", "rail", "sign"]);
    expect(testGame(used).simulation.step(state, { inputs: [], commands: [] }).events).toEqual([]);
  });

  it("kennt auch, was lose am Boden liegt", () => {
    const used = content([recipe("rail", { by: "material", item: "ore" })]);
    const before = testGame(used, ["solo"]).state();
    const { learned: _, ...progress } = before.progress;
    const loaded = readSave(writeSave({ ...before, progress, drops: [{ id: "liegt", position: { x: 3.5, y: 4 }, stack: { item: "ore", count: 1 } }] }, ""), used);
    expect("state" in loaded && learned(loaded.state)).toEqual(["rail"]);
  });

  it("kennt auch, was schon dasteht, verbaut ist oder getragen wird", () => {
    const way: RecipeWay = { by: "material", item: "ore" };
    const used = content(["chest", "ladder", "sack", "rail"].map((id) => recipe(id, way)));
    const before = testGame(used, ["solo"]).state();
    const { learned: _, ...progress } = before.progress;
    const old: GameState = {
      ...before,
      progress,
      placed: [...(before.placed ?? []), { id: "c", kind: "storage", item: "chest", x: 7, y: 3, inventory: { counts: {} } }],
      tileChanges: [{ x: 12, y: 3, tile: "ladder" }],
      players: before.players.map((player) => ({ ...player, bag: "sack" })),
    };
    const loaded = readSave(writeSave(old, ""), used);
    expect("state" in loaded && learned(loaded.state)).toEqual(["chest", "ladder", "sack"]);
  });

  it("hält nicht für gebaut, was nur vertrocknet ist", () => {
    const blocks: readonly ItemDef[] = [{ id: "reef-block", kind: "placeable", places: "dead-coral" }];
    const base = content([recipe("reef-block", { by: "material", item: "ore" })]);
    const used = { ...base, items: [...base.items, ...blocks] };
    const dried = { x: 12, y: 3, tile: "dead-coral" };
    const learnedFrom = (change: GameState["tileChanges"][number]) => {
      const loaded = readSave(writeSave({ ...testGame(used, ["solo"]).state(), tileChanges: [change] }, ""), used);
      return "state" in loaded && learned(loaded.state);
    };
    expect([learnedFrom(dried), learnedFrom({ ...dried, day: 1 })]).toEqual([[], ["reef-block"]]);
  });
});
