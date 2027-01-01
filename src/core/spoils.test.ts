import { describe, expect, it } from "vitest";
import type { BossState, GameState, SluiceObject } from "../contracts";
import { conditionHolds } from "./conditions";
import { readSave, writeSave } from "./saves";
import { isKnownRecipe } from "./spoils";
import { bossContent } from "./testBoss";
import { fight, fightContent, fightingItems, stranded, testSpecies } from "./testCombat";
import { asSolo, spoilsGame, withSpoils } from "./testSpoils";

const sluice = (id: string, lowersToY: number): SluiceObject => ({ id, kind: "sluice", x: 2, y: 10, repairCost: [], lowersToY });
const arena = bossContent(undefined, [
  { id: "harbor", kind: "harbor", x: 0, y: 1, width: 8, height: 10 },
  sluice("s1", 14), sluice("s2", 20),
]);
const content = withSpoils({ ...arena, items: [...arena.items, ...fightingItems.filter(({ id }) => id === "claw" && !arena.items.some((item) => item.id === id))], species: testSpecies });

function game(ids: readonly string[] = ["a"]) {
  const g = fight([], content, ids);
  const settle = (option: "slain" | "released" | null, mode: BossState["mode"] = "settled") =>
    g.patch({
      bosses: (g.state().bosses ?? []).map((boss) => ({ ...boss, mode })),
      progress: { ...g.state().progress, decisions: option ? { shellback: option } : {} },
    });
  const open = (...sluices: string[]) => g.patch({ progress: { ...g.state().progress, openedSluices: sluices } });
  return { ...g, settle, open };
}

describe("Was ein Boss lehrt", () => {
  it("lässt erst nach dem Kampf bauen, was zum eigenen Ausgang gehört, und das Andenken bei beiden", () => {
    for (const [option, own, other] of [["slain", "step", "stone"], ["released", "stone", "step"]] as const) {
      const g = game();
      g.give("a", { chalk: 9 });
      g.command("a", { type: "craft", recipe: own });
      // Auf dem Heimweg ist es schon entschieden, aber noch nicht vorbei.
      g.settle(option, "leading");
      g.command("a", { type: "craft", recipe: own });
      expect(g.rejections()).toEqual(["notReady", "notReady"]);
      g.settle(option);
      g.command("a", { type: "craft", recipe: own });
      g.command("a", { type: "craft", recipe: "keepsake" });
      expect(g.counts()).toMatchObject({ [own]: 1, keepsake: 1 });
      g.command("a", { type: "craft", recipe: other });
      expect(g.rejections()).toHaveLength(3);
    }
  });

  it("nimmt die Beute beim Nachlernen auch aus der Truhe am Hafen", () => {
    const g = game();
    g.settle("slain");
    g.open("s1", "s2");
    const { x, y } = g.player("a").position;
    g.patch({ placed: [{ id: "k", kind: "storage", item: "chest", x: Math.floor(x), y: Math.floor(y) - 1, inventory: { counts: { claw: 2 } } }] });
    g.command("a", { type: "learnLesson", boss: "shellback", option: "released", loot: "claw" });
    expect(g.rejections()).toEqual([]);
    expect(g.counts()["old-claw"]).toBe(1);
    expect(g.state().placed).toMatchObject([{ inventory: { counts: { claw: 1 } } }]);
  });

  it("zeigt vorher kein Rezept davon", () => {
    const g = game();
    const known = (state: GameState) => content.recipes.filter((recipe) => recipe.lesson && isKnownRecipe(content, state, recipe)).map(({ id }) => id);
    expect(known(g.state())).toEqual([]);
    g.settle("slain");
    expect(known(g.state())).toEqual(["step", "keepsake"]);
  });

  it("lehrt den anderen Weg nach der nächsten Schleuse für eine Beute, und jeder bekommt das Stück", () => {
    const g = game(["a", "b"]);
    const learn = (loot = "claw") => g.command("a", { type: "learnLesson", boss: "shellback", option: "released", loot });
    g.settle("slain");
    g.open("s1");
    g.give("a", { claw: 2 });
    learn();
    expect(g.rejections()).toEqual(["notReady"]);
    g.open("s1", "s2");
    learn("chalk");
    expect(g.rejections().at(-1)).toBe("unknownId");
    learn();
    expect(g.counts("a")).toMatchObject({ claw: 1, "old-claw": 1 });
    expect(g.counts("b")).toMatchObject({ "old-claw": 1 });
    expect(g.heard("lessonLearned")).toEqual([{ player: "a", boss: "shellback", option: "released" }]);
    learn();
    expect(g.rejections().at(-1)).toBe("alreadyDone");
    g.run(0.2);
    expect(g.counts("a")["old-claw"]).toBe(1);
  });

  it("lehrt beide Wege, wenn man den Boss ausgelassen hat, und merkt es sich im Stand", () => {
    const g = game();
    g.open("s1", "s2");
    g.give("a", { claw: 2, chalk: 9 });
    for (const option of ["slain", "released"]) g.command("a", { type: "learnLesson", boss: "shellback", option, loot: "claw" });
    expect(g.rejections()).toEqual([]);
    expect(g.counts()).toMatchObject({ plate: 1, "old-claw": 1 });
    for (const recipe of ["step", "stone", "keepsake"]) g.command("a", { type: "craft", recipe });
    expect(g.counts()).toMatchObject({ step: 1, stone: 1, keepsake: 1 });
    const text = writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z");
    const solo = readSave(text, content);
    expect("problem" in solo ? solo.problem : solo.state.progress.lessons).toEqual(g.state().progress.lessons);
  });

  it("kostet ohne Beute nichts und geht nur im Hafen", () => {
    const g = game();
    g.open("s1", "s2");
    g.give("a", {});
    g.command("a", { type: "learnLesson", boss: "shellback", option: "slain", loot: "claw" });
    g.give("a", { claw: 1 });
    g.patchPlayer("a", { position: { x: 12, y: 8 } });
    g.command("a", { type: "learnLesson", boss: "shellback", option: "slain", loot: "claw" });
    expect(g.rejections()).toEqual(["missingItems", "wrongPlace"]);
  });
});

describe("Bedingungen zum Boss", () => {
  it("kennt den Ausgang und drei Niederlagen, solange er noch steht", () => {
    const g = game();
    const holds = (is: "settled" | "unbeaten") =>
      conditionHolds(g.state(), is === "settled" ? { is: "bossSettled", boss: "boss-1" } : { is: "bossUnbeaten", boss: "boss-1", times: 3 }, null);
    const change = (next: Partial<BossState>) => g.patch({ bosses: (g.state().bosses ?? []).map((boss) => ({ ...boss, ...next })) });
    change({ losses: 2 });
    expect([holds("settled"), holds("unbeaten")]).toEqual([false, false]);
    change({ losses: 3 });
    expect(holds("unbeaten")).toBe(true);
    change({ mode: "settled" });
    expect([holds("settled"), holds("unbeaten")]).toEqual([true, false]);
  });
});

describe("Was an einer Waffe sitzt", () => {
  const HALL = [".".repeat(40), ".".repeat(40), ".".repeat(40), ".".repeat(40), "#".repeat(40)];
  const thrown = (counts: Readonly<Record<string, number>>) => {
    const g = spoilsGame(HALL, { x: 10, y: 3 }, { actors: [{ ...stranded("urchin", 12, 4), health: 1000 }] });
    g.patchPlayer("a", { inventory: { counts: { ...g.counts(), ...counts } } });
    g.command("a", { type: "equip", item: "hammer" });
    g.command("a", { type: "takeInHand", hand: "melee" });
    g.hold();
    g.run(1);
    return (g.actor()?.position.x ?? 0) - 12;
  };

  it("wirft mit dem schweren Schlag anderthalbmal so weit", () => {
    expect(fightContent(HALL, { x: 10, y: 3 }).items.length).toBeGreaterThan(0);
    const plain = thrown({});
    expect(plain).toBeGreaterThan(0.5);
    expect(thrown({ "old-claw": 1 }) / plain).toBeCloseTo(1.5, 1);
  });
});
