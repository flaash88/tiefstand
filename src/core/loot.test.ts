import { describe, expect, it } from "vitest";
import { type GameContent, type RecipeDef, type StrandedState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";

const ROOM = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
/** Jede Art lässt eine Schere zurück, das zweite Stück ist ein Splitter. */
const withBonus = (rows = ROOM, spawn = { x: 10, y: 3 }): GameContent => {
  const content = fightContent(rows, spawn);
  return {
    ...content,
    items: [...content.items, { id: "shard", kind: "material" }],
    species: testSpecies.map((def) => ({ ...def, bonus: [{ item: "shard", count: 1 }] })),
  };
};
const soft: Partial<StrandedState> = { crust: { hits: 1, brokenSeconds: 9 } };
const loot = (g: ReturnType<typeof fight>, id = "a") => ({ claw: g.counts(id).claw ?? 0, shard: g.counts(id).shard ?? 0 });

describe("Beute", () => {
  it("von vorn besiegt gibt es nur das sichere Stück", () => {
    const g = fight([stranded("crab", 12, 4, { ...soft, health: 5 })], withBonus());
    g.tap();
    expect(loot(g)).toEqual({ claw: 1, shard: 0 });
  });

  it("wer den Rücken trifft, bekommt das zweite Stück dazu, und es ist ein eigenes", () => {
    const g = fight([stranded("crab", 12, 4, { ...soft, health: 5, facing: "right" })], withBonus());
    g.tap();
    expect(loot(g)).toEqual({ claw: 1, shard: 1 });
    expect(g.heard("itemCollected").map(({ item, count, source }) => [item, count, source])).toEqual([["claw", 1, "loot"], ["shard", 1, "loot"]]);
  });

  it("ohne eigenes zweites Stück ist es noch einmal das sichere, als ein Fund", () => {
    const g = fight([stranded("crab", 12, 4, { ...soft, health: 5, facing: "right" })]);
    g.tap();
    expect(g.heard("itemCollected")).toMatchObject([{ item: "claw", count: 2 }]);
  });

  const POOL = [...ROOM.slice(0, 4), "############....##############", "############....##############", "#".repeat(30)];
  const pool = { surfaceY: 4, cells: [12, 13, 14, 15].flatMap((x) => [{ x, y: 4 }, { x, y: 5 }]) };
  it.each([false, true])("wer rettet, bekommt immer beide, und nie mehr, auch wenn die Schwäche schon getroffen war: %s", (isOutwitted) => {
    const g = fight([stranded("crab", 14, 5, { isOutwitted })], withBonus(POOL, { x: 8, y: 3 }));
    g.patch({ water: { ...g.state().water, pools: [pool] } });
    g.run(1);
    expect(loot(g)).toEqual({ claw: 1, shard: 1 });
  });

  it("der Igel gibt das zweite Stück nur, wenn er gegen eine Wand gerollt ist", () => {
    const lying = { ...soft, health: 5, action: { phase: "open", elapsedSeconds: 0, target: null } } as const;
    const g = fight([stranded("urchin", 12, 4, lying)], withBonus());
    g.tap();
    expect(g.heard("strandedHit")[0]?.weakSpot).toBe(true);
    expect(loot(g)).toEqual({ claw: 1, shard: 0 });

    const walled = [...ROOM.slice(0, 3), `${".".repeat(14)}#${".".repeat(15)}`, "#".repeat(30)];
    const content = withBonus(walled);
    const rolling = fight(
      [stranded("urchin", 12.6, 4, { ...soft, health: 5, facing: "right", action: { phase: "attack", elapsedSeconds: 0, target: "a", struck: ["a"] } })],
      { ...content, species: (content.species ?? []).map((def) => ({ ...def, sight: 9 })) },
    );
    rolling.runUntil(() => rolling.heard("strandedCrashed").length > 0);
    expect(rolling.actor()?.isOutwitted).toBe(true);
    rolling.tap();
    expect(loot(rolling)).toEqual({ claw: 1, shard: 1 });
  });

  it("der Seestern gibt das zweite Stück nur, wenn ihn der Haken von der Decke holt", () => {
    const roofed = ["#".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
    const lying = fight([stranded("star", 11.5, 4, { health: 5, action: { phase: "down", elapsedSeconds: 0, target: null } })], withBonus(roofed));
    lying.tap();
    expect(loot(lying)).toEqual({ claw: 1, shard: 0 });

    const hooked = fight([stranded("star", 11, 1.6 + 1e-6, { health: 90 })], withBonus(roofed));
    hooked.hold({ x: 11, y: 1.3 });
    expect(hooked.heard("strandedHit")).toMatchObject([{ tug: "pulled" }]);
    expect(hooked.actor()?.isOutwitted).toBe(true);
  });

  it("der Bonus bleibt beim Laden am Tier", () => {
    const content = withBonus();
    const g = fight([stranded("crab", 12, 4, { ...soft, facing: "right" })], content, [SOLO_PLAYER]);
    g.step({ [SOLO_PLAYER]: { mine: true } });
    g.runUntil(() => g.actor()?.isOutwitted === true);
    const loaded = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), content);
    expect("state" in loaded && loaded.state.actors).toMatchObject([{ isOutwitted: true }]);
  });
});

describe("Zu zweit bauen", () => {
  const trap: RecipeDef = { id: "trap", station: "anywhere", cost: [{ item: "claw", count: 1 }, { item: "chalk", count: 2 }], result: { item: "bucket", count: 1 } };
  const content = { ...withBonus(), recipes: [trap] };
  const both = () => {
    const g = fight([], content, ["a", "b"]);
    for (const id of ["a", "b"]) g.patchPlayer(id, { inventory: { counts: { chalk: 4, ...(id === "a" && { claw: 2 }) } } });
    return g;
  };
  const craft = (g: ReturnType<typeof fight>, id: string) => g.command(id, { type: "craft", recipe: "trap" });

  it("der Erste zahlt alles, der Zweite beim ersten Mal keine Tierbeute, danach schon", () => {
    const g = both();
    craft(g, "b");
    expect(g.counts("b").bucket).toBeUndefined();
    craft(g, "a");
    expect(g.counts("a")).toMatchObject({ claw: 1, chalk: 2, bucket: 1 });
    craft(g, "b");
    expect(g.counts("b")).toMatchObject({ chalk: 2, bucket: 1 });
    g.patchPlayer("b", { inventory: { counts: { chalk: 4 } } });
    craft(g, "b");
    expect(g.counts("b").bucket).toBeUndefined();
  });

  it("wer allein ist, zahlt immer alles", () => {
    const g = both();
    craft(g, "a");
    g.patchPlayer("a", { inventory: { counts: { chalk: 4 } } });
    craft(g, "a");
    expect(g.counts("a").bucket).toBeUndefined();
  });
});
