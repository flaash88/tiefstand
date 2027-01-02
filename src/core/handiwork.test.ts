import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type GameCommand, type PlacedState, type WorkTarget } from "../contracts";
import { blackOut } from "./blackout";
import { hurtPlayer } from "./fighting";
import { isAtAnvil } from "./handiwork";
import { randomAt } from "./random";
import { readSave, writeSave } from "./saves";
import { FORGE, bagOf, forgeContent, smithy, testForge, YARD } from "./testForge";
import { SOLO_PLAYER } from "./soloSession";
import type { Step } from "./step";

const HOOK: WorkTarget = { kind: "recipe", recipe: "hook" };
const start = (work: WorkTarget = HOOK) => ({ type: "startWork", work }) as const;
const slot = (at: number) => ({ at: "bag", slot: at }) as const;

describe("Schmieden anfangen", () => {
  it("geht hin, legt das Eisen ins Feuer und bezahlt noch nichts", () => {
    const g = smithy();
    g.command("a", start());
    expect(g.work()).toMatchObject({ kind: "forge", work: HOOK, placed: "esse", phase: "heating", heat: 0, momentInSeconds: null, blows: [], blowsNeeded: 4 });
    expect(g.heard("workStarted")).toEqual([{ player: "a", work: HOOK, placed: "esse" }]);
    g.untilHot();
    expect(g.player().position.x).toBeCloseTo(12 - 11 / 16);
    expect(g.player().facing).toBe("right");
    expect(g.heard("workHeated")).toHaveLength(1);
    expect(g.counts()).toEqual({ ore: 5, claw: 2, chalk: 3 });
  });

  it("steht vor der Esse, wenn links daneben kein Platz ist", () => {
    const wall = `${".".repeat(11)}#${".".repeat(28)}`;
    const g = smithy(undefined, forgeContent([wall, wall, wall, wall, YARD[4] ?? ""]));
    g.patchPlayer("a", { position: { x: 16.5, y: 4 } });
    g.command("a", start());
    g.untilHot();
    expect(g.player().position.x).toBeGreaterThan(12.4);
  });

  it.each([4, 19.5, 22.5])("erreicht den Amboss von überall, wo das Rezept geht, auch von x = %d", (x) => {
    const g = smithy();
    g.patchPlayer("a", { position: { x, y: 4 } });
    g.command("a", start());
    expect(g.rejections()).toEqual([]);
    expect(g.work()?.standX).toBeCloseTo(12 - 11 / 16);
    g.untilHot();
  });

  it("steht auch am Amboss, wenn links davon nur ein Feld frei ist", () => {
    const wall = `${".".repeat(10)}#${".".repeat(29)}`;
    const g = smithy(undefined, forgeContent([wall, wall, wall, wall, YARD[4] ?? ""]));
    g.patchPlayer("a", { position: { x: 16.5, y: 4 } });
    g.command("a", start());
    g.untilHot();
    expect(g.player().position.x).toBeCloseTo(11.4);
    expect(isAtAnvil(forgeContent(), FORGE, g.player())).toBe(true);
  });

  it.each<[string, number, readonly string[]]>([
    ["höher", 3, [YARD[0] ?? "", YARD[0] ?? "", YARD[0] ?? "", `${"#".repeat(12)}${".".repeat(28)}`, YARD[4] ?? "", YARD[4] ?? ""]],
    ["tiefer", 5, [YARD[0] ?? "", YARD[0] ?? "", YARD[0] ?? "", YARD[0] ?? "", `${".".repeat(12)}${"#".repeat(28)}`, YARD[4] ?? ""]],
  ])("steht vor der Esse, wenn der Boden links davon ein Feld %s liegt", (_, floor, rows) => {
    const g = smithy(undefined, forgeContent(rows));
    g.patchPlayer("a", floor < 4 ? { position: { x: 10.5, y: floor } } : { position: { x: 16.5, y: 4 } });
    g.command("a", start());
    g.untilHot();
    expect(g.player().position).toMatchObject({ x: 12.5, y: 4 });
    expect(isAtAnvil(forgeContent(), FORGE, g.player())).toBe(false);
  });

  it("zählt die Truhen von dort, wo sie angefangen hat", () => {
    const chest: PlacedState = { id: "truhe", item: "chest", kind: "storage", x: 20, y: 3, inventory: bagOf({ item: "ore", count: 2 }) };
    const g = smithy([]);
    g.patch({ placed: [FORGE, chest] });
    g.patchPlayer("a", { position: { x: 13, y: 4 } });
    g.forge(start());
    expect(g.heard("workStopped")).toEqual([]);
    expect(g.counts().hook).toBe(1);
    expect(g.state().placed?.[1]).toMatchObject({ inventory: { counts: {} } });
  });

  it("fängt auch im Sprung an", () => {
    const g = smithy();
    g.patchPlayer("a", { position: { x: 12 - 11 / 16, y: 4 } });
    g.step({ a: { jump: true } });
    g.step({ a: { jump: true } }, [{ player: "a", command: start() }]);
    g.untilHot();
    expect(g.heard("workStopped")).toEqual([]);
  });

  it("geht an keiner Esse, an der schon jemand schmiedet", () => {
    const g = smithy(undefined, forgeContent(), ["a", "b"]);
    g.command("a", start());
    g.command("b", start());
    expect(g.rejections()).toEqual(["notReady"]);
    g.patch({ placed: [FORGE, { ...FORGE, id: "zweite", x: 17 }] });
    g.command("b", start());
    expect(g.work("b")?.placed).toBe("zweite");
  });

  it("kennt nur, was es gibt", () => {
    const g = smithy([{ item: "hook", count: 1 }, { item: "chalk", count: 1 }]);
    g.command("a", { type: "startWork", work: { kind: "quatsch", item: "hook", at: slot(0) } as unknown as WorkTarget });
    expect([g.rejections(), g.work()]).toEqual([["unknownId"], null]);
  });

  it.each<[string, WorkTarget, string]>([
    ["Material", { kind: "recipe", recipe: "hook" }, "missingItems"],
    ["ein Rezept", { kind: "recipe", recipe: "unbekannt" }, "unknownId"],
    ["einen Handgriff", { kind: "recipe", recipe: "ladder" }, "unknownId"],
    ["die Stufe der Esse", { kind: "recipe", recipe: "harpoon" }, "notReady"],
    ["das Stück", { kind: "upgrade", upgrade: "hook-1", at: { at: "bag", slot: 1 } }, "missingItems"],
  ])("braucht %s", (_, work, reason) => {
    const g = smithy([{ item: "ore", count: 1 }]);
    g.command("a", start(work));
    expect(g.rejections()).toEqual([reason]);
    expect(g.work()).toBeNull();
  });

  it("braucht eine Esse, zu der man hinkommt", () => {
    const g = smithy();
    g.patchPlayer("a", { position: { x: 30.5, y: 4 } });
    g.command("a", start());
    const wall = `${".".repeat(11)}#${".".repeat(28)}`;
    const behind = smithy(undefined, forgeContent([wall, wall, wall, wall, YARD[4] ?? ""]));
    behind.patchPlayer("a", { position: { x: 8.5, y: 4 } });
    behind.command("a", start());
    expect([g.rejections(), behind.rejections()]).toEqual([["wrongPlace"], ["wrongPlace"]]);
  });

  it("braucht vorher schon einen Platz in der Tasche", () => {
    const full = [{ item: "ore", count: 5 }, ...["bottle", "tank", "pickaxe", "oar", "bucket"].map((item) => ({ item, count: 1 }))];
    const g = smithy(full);
    g.command("a", start());
    expect(g.rejections()).toEqual(["noSpace"]);
  });
});

describe("Schlagen", () => {
  it("sitzt nur nah am richtigen Moment, und das entscheidet der Kern", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    for (const off of [0, 0.3, -0.3, 0.05]) g.strike(off);
    expect(g.heard("workStruck")).toEqual([
      { player: "a", result: "good", left: 3 },
      { player: "a", result: "early", left: 2 },
      { player: "a", result: "late", left: 1 },
      { player: "a", result: "good", left: 0 },
    ]);
  });

  it("geht im Feuer nicht", () => {
    const g = smithy();
    g.command("a", start());
    g.command("a", { type: "strikeWork" });
    expect(g.rejections()).toEqual(["notReady"]);
    expect(g.work()?.blows).toEqual([]);
  });

  it("bringt nach einem verpassten Moment wieder einen", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.run(testForge.beatSeconds * 1.6);
    expect(g.work()?.momentInSeconds).toBeGreaterThan(0);
    g.strike();
    expect(g.work()?.blows).toEqual(["good"]);
  });

  it("kommt kalt von selbst zurück ins Feuer und behält die Schläge", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.strike();
    g.runUntil(() => g.work()?.phase === "heating");
    expect(g.work()).toMatchObject({ heat: 0, momentInSeconds: null, blows: ["good"] });
    expect(g.heard("workCooled")).toHaveLength(1);
    g.untilHot();
    expect(g.work()).toMatchObject({ heat: 1, blows: ["good"] });
  });

  it("lässt es früher zurücklegen, dann dauert das Erhitzen kürzer", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.run(testForge.coolSeconds / 2);
    g.command("a", { type: "heatWork" });
    expect(g.work()?.phase).toBe("heating");
    expect(g.untilHot() * STEP_SECONDS).toBeCloseTo(testForge.heatSeconds / 2, 1);
  });
});

describe("Fertig geschmiedet", () => {
  it("bezahlt mit dem letzten Schlag und gibt ein gut gelungenes Stück", () => {
    const g = smithy();
    g.forge(start());
    expect(g.counts()).toEqual({ ore: 3, claw: 2, chalk: 3, hook: 1 });
    expect(g.player().inventory.slots).toContainEqual({ item: "hook", count: 1, piece: { isFine: true } });
    expect(g.player().skill).toEqual({ made: ["hook"], fine: ["hook"], byButton: false });
    expect(g.player().fighter?.equipment.melee).toBe("hook");
    const names = g.events().map(({ name }) => name).filter((name) => name === "workFinished" || name === "itemCrafted");
    expect(names).toEqual(["workFinished", "itemCrafted"]);
    expect(g.heard("workFinished")).toEqual([{ player: "a", work: HOOK, isFine: true }]);
    expect(g.heard("itemCrafted")).toEqual([{ player: "a", recipe: "hook", result: { item: "hook", count: 1 }, isFine: true }]);
  });

  it("gibt ein gewöhnliches Stück, wenn zu wenige Schläge saßen", () => {
    const g = smithy();
    g.forge(start(), 0.4);
    expect(g.player().inventory.slots).toContainEqual({ item: "hook", count: 1 });
    expect(g.player().skill).toEqual({ made: ["hook"], fine: [], byButton: false });
    expect(g.heard("workFinished")).toEqual([{ player: "a", work: HOOK, isFine: false }]);
  });

  it("nimmt nichts, wenn das Material inzwischen weg ist", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.patchPlayer("a", { inventory: bagOf({ item: "ore", count: 1 }) });
    g.finish();
    expect(g.counts()).toEqual({ ore: 1 });
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "missingItems" }]);
    expect(g.player().skill).toBeUndefined();
  });

  it("nimmt nichts, wenn inzwischen kein Platz mehr ist", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    const full = [{ item: "ore", count: 5 }, ...["bottle", "tank", "pickaxe", "oar", "bucket"].map((item) => ({ item, count: 1 }))];
    g.patchPlayer("a", { inventory: bagOf(...full) });
    g.finish();
    expect(g.counts().ore).toBe(5);
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "noSpace" }]);
  });
});

describe("Aufhören", () => {
  it.each<[string, Parameters<ReturnType<typeof smithy>["step"]>[0]]>([
    ["Gehen", { a: { moveX: -1 } }],
    ["Klettern", { a: { moveY: -1 } }],
    ["Springen", { a: { jump: true } }],
    ["Ausweichen", { a: { dodge: true } }],
  ])("geht mit %s, das Material bleibt", (_, input) => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.strike();
    g.step(input);
    expect(g.work()).toBeNull();
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "left" }]);
    expect(g.counts().ore).toBe(5);
  });

  it("geht nicht von selbst, wenn die Taste vom Herlaufen noch gedrückt ist oder man klickt", () => {
    const g = smithy();
    g.step({ a: { moveX: 1 } });
    g.step({ a: { moveX: 1 } }, [{ player: "a", command: start() }]);
    g.untilHot("a", { a: { moveX: 1 } });
    g.step({ a: { mine: true, interact: true } });
    expect(g.work()).not.toBeNull();
  });

  it("geht mit dem Befehl", () => {
    const g = smithy();
    g.command("a", { type: "stopWork" });
    g.command("a", start());
    g.command("a", { type: "stopWork" });
    expect(g.work()).toBeNull();
    expect(g.rejections()).toEqual(["notReady"]);
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "left" }]);
  });

  it("geschieht bei jedem Treffer und bei Ohnmacht", () => {
    const g = smithy(undefined, forgeContent(), ["a", "b"]);
    g.patch({ placed: [FORGE, { ...FORGE, id: "zweite", x: 17 }] });
    for (const id of ["a", "b"]) g.command(id, start());
    const step: Step = { content: forgeContent(), state: g.state(), events: [], worldOf: () => g.world() };
    hurtPlayer(step, "a", { by: "crab", attacker: "crab-1", damage: 5, from: { x: 5, y: 3 }, knockback: 0 });
    blackOut(step, "b", "air");
    expect(step.events.filter(({ name }) => name === "workStopped").map(({ payload }) => payload)).toEqual([
      { player: "a", reason: "hurt" },
      { player: "b", reason: "hurt" },
    ]);
    expect(step.state.players.map(({ handiwork, inventory }) => [handiwork, inventory.counts.ore])).toEqual([[null, 5], [null, 5]]);
  });

  it("geschieht, wenn die Esse verschwindet", () => {
    const g = smithy();
    g.command("a", start());
    g.untilHot();
    g.patch({ placed: [] });
    g.step();
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "left" }]);
  });
});

describe("Die Hände nach dem Schmieden", () => {
  it.each(["mine", "interact", "build"] as const)("tun nichts mit der Taste des letzten Schlags (%s), bis man sie loslässt", (key) => {
    const g = smithy([{ item: "ore", count: 5 }, { item: "hammer", count: 1 }]);
    g.command("a", { type: "equip", item: "hammer" });
    g.command("a", { type: "takeInHand", hand: "melee" });
    g.command("a", start());
    while (g.work()) {
      g.step();
      if ((g.work()?.momentInSeconds ?? 1) <= 0) g.step({ a: { [key]: true } }, [{ player: "a", command: { type: "strikeWork" } }]);
    }
    for (let i = 0; i < 20; i++) g.step({ a: { [key]: true } });
    expect([g.heard("itemCrafted").length, g.heard("attackWoundUp").length, g.heard("stationOpened").length, g.player().control.mining]).toEqual([1, 0, 0, null]);
    g.step();
    g.press("a", { interact: true });
    expect(g.heard("stationOpened")).toHaveLength(1);
  });
});

describe("Was sich nicht verträgt", () => {
  it("wer sich schlafen legt, hört auf", () => {
    const base = forgeContent();
    const content = { ...base, map: { ...base.map, objects: [...base.map.objects, { id: "bett", kind: "bed", x: 10, y: 3 } as const] }, tuning: { ...base.tuning, time: { ...base.tuning.time, sleep: { morning: 360, evening: 1110, dutyEnds: 1200, fallAsleepSeconds: 2 } } } };
    const g = smithy(undefined, content);
    g.command("a", start());
    g.untilHot();
    g.command("a", { type: "sleep", until: "morning" });
    expect([g.rejections(), g.work()]).toEqual([[], null]);
    expect(g.player().sleep).not.toBeNull();
  });

  it("wem der Boden weggegraben wird, der hört auf", () => {
    const floor = "#".repeat(40);
    const soft = `${"#".repeat(10)}kk${"#".repeat(28)}`;
    const g = smithy(undefined, forgeContent([...YARD.slice(0, 4), soft, floor, floor]), ["a", "b"]);
    g.patchPlayer("b", { position: { x: 9.3, y: 4 } });
    g.command("a", start());
    g.untilHot();
    for (const x of [10.5, 11.5]) g.runUntil(() => g.world().tileAt(Math.floor(x), 4) === null, { b: { mine: true, aim: { x, y: 4.5 } } });
    g.run(0.3);
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "left" }]);
    expect(g.counts().ore).toBe(5);
  });
});

describe("Das Stück während der Arbeit", () => {
  it("wer es verlegt, hört gleich auf und behält alles", () => {
    const g = smithy([{ item: "hook", count: 1 }, { item: "ore", count: 5 }, { item: "claw", count: 2 }]);
    g.command("a", start({ kind: "upgrade", upgrade: "hook-1", at: slot(0) }));
    g.untilHot();
    g.command("a", { type: "moveItem", item: "hook", count: 1, from: slot(0), to: slot(5) });
    g.step();
    expect(g.rejections()).toEqual([]);
    expect(g.heard("workStopped")).toEqual([{ player: "a", reason: "left" }]);
    expect(g.counts()).toMatchObject({ hook: 1, ore: 5 });
  });
});

describe("Per Knopf", () => {
  const craft: GameCommand = { type: "craft", recipe: "hook" };
  it("geht erst, wenn man es einmal selbst gemacht hat", () => {
    const g = smithy();
    g.command("a", craft);
    expect(g.rejections()).toEqual(["notReady"]);
    g.patchPlayer("a", { skill: { made: ["hook"], fine: [], byButton: false } });
    g.command("a", craft);
    expect(g.player().inventory.slots).toContainEqual({ item: "hook", count: 1 });
  });

  it("gelingt gut, was einmal gut gelungen ist", () => {
    const g = smithy();
    g.patchPlayer("a", { skill: { made: ["hook"], fine: ["hook"], byButton: false } });
    g.command("a", craft);
    expect(g.player().inventory.slots).toContainEqual({ item: "hook", count: 1, piece: { isFine: true } });
    expect(g.heard("itemCrafted")).toMatchObject([{ isFine: true }]);
  });

  it("geht mit dem Schalter immer und wird das gewöhnliche Stück", () => {
    const g = smithy();
    g.command("a", { type: "craftByButton", isOn: true });
    expect(g.player().skill).toEqual({ made: [], fine: [], byButton: true });
    g.command("a", craft);
    expect(g.player().inventory.slots).toContainEqual({ item: "hook", count: 1 });
  });

  it("geht immer, solange es keine Werte fürs Handwerk gibt", () => {
    const { handiwork: _handiwork, ...tuning } = forgeContent().tuning;
    const g = smithy(undefined, { ...forgeContent(), tuning });
    g.command("a", start());
    g.command("a", craft);
    expect(g.rejections()).toEqual(["notImplemented"]);
    expect(g.counts().hook).toBe(1);
  });
});

describe("Verbessern", () => {
  const upgrade = (id: string, at = 0) => ({ kind: "upgrade", upgrade: id, at: slot(at) }) as const;
  const KIT = [{ item: "hook", count: 1, isStarred: true }, { item: "ore", count: 5 }, { item: "claw", count: 2 }, { item: "hammer", count: 1 }] as const;

  it("bessert das Stück an seinem Platz auf", () => {
    const g = smithy(KIT);
    g.forge(start(upgrade("hook-1")));
    expect(g.player().inventory.slots?.[0]).toEqual({ item: "hook", count: 1, isStarred: true, piece: { upgrades: 1, isFine: true } });
    expect(g.counts()).toEqual({ hook: 1, ore: 4, claw: 1, hammer: 1 });
    expect(g.heard("itemUpgraded")).toEqual([{ player: "a", item: "hook", upgrades: 1, isFine: true }]);
    expect(g.player().skill?.made).toEqual(["hook-1"]);
  });

  it("lässt ein gut gelungenes Stück gut gelungen, auch wenn diesmal nichts saß", () => {
    const g = smithy([{ ...KIT[0], piece: { isFine: true } }, ...KIT.slice(1)]);
    g.forge(start(upgrade("hook-1")), 0.4);
    expect(g.player().inventory.slots?.[0]?.piece).toEqual({ upgrades: 1, isFine: true });
  });

  it("geht per Knopf, wo es keinen Handgriff gibt, und sonst erst nach dem ersten Mal", () => {
    const g = smithy(KIT);
    g.command("a", { type: "upgradeItem", upgrade: "hammer-1", at: slot(3) });
    g.command("a", { type: "upgradeItem", upgrade: "hook-1", at: slot(0) });
    expect(g.rejections()).toEqual(["notReady"]);
    expect(g.player().inventory.slots?.[3]).toEqual({ item: "hammer", count: 1, piece: { upgrades: 1 } });
    expect(g.heard("itemUpgraded")).toEqual([{ player: "a", item: "hammer", upgrades: 1, isFine: false }]);
  });

  it("geht der Reihe nach und jedes nur einmal", () => {
    const g = smithy(KIT);
    g.patchPlayer("a", { skill: { made: ["hook-1"], fine: [], byButton: false } });
    for (const id of ["hook-2", "hook-1", "hook-1", "hook-2", "unbekannt"]) g.command("a", { type: "upgradeItem", upgrade: id, at: slot(0) });
    expect(g.rejections()).toEqual(["notReady", "alreadyDone", "unknownId"]);
    expect(g.player().inventory.slots?.[0]?.piece).toEqual({ upgrades: 2 });
  });

  it("geht auch an Dingen in einer Truhe, die mitzählt", () => {
    const g = smithy(KIT);
    const inventory = { counts: { hammer: 1 }, slots: [null, { item: "hammer", count: 1 }, null, null], aside: [] };
    g.patch({ placed: [FORGE, { id: "truhe", item: "chest", kind: "storage", x: 8, y: 3, inventory }] });
    g.command("a", { type: "upgradeItem", upgrade: "hammer-1", at: { at: "storage", storage: "truhe", slot: 1 } });
    expect(g.state().placed?.[1]).toMatchObject({ inventory: { slots: [null, { item: "hammer", count: 1, piece: { upgrades: 1 } }, null, null] } });
  });

  it("kostet den Zweiten beim ersten Mal keine Tierbeute", () => {
    const g = smithy(KIT, forgeContent(), ["a", "b"]);
    for (const id of ["a", "b"]) {
      g.command(id, { type: "craftByButton", isOn: true });
      g.command(id, { type: "upgradeItem", upgrade: "hook-1", at: slot(0) });
    }
    expect([g.counts("a").claw, g.counts("b").claw]).toEqual([1, 2]);
  });
});

describe("Nachbessern", () => {
  const refine = { kind: "refine", item: "hook", at: slot(0) } as const;
  const KIT = [{ item: "hook", count: 1, piece: { upgrades: 1 } }, { item: "chalk", count: 2 }] as const;

  it("macht das Stück gut, kostet wenig und verliert keine Verbesserung", () => {
    const g = smithy(KIT);
    g.forge(start(refine));
    expect(g.player().inventory.slots?.[0]).toEqual({ item: "hook", count: 1, piece: { upgrades: 1, isFine: true } });
    expect(g.counts().chalk).toBe(1);
    expect(g.heard("itemRefined")).toEqual([{ player: "a", item: "hook" }]);
    g.command("a", start(refine));
    expect(g.rejections()).toEqual(["alreadyDone"]);
  });

  it("kostet nichts, wenn es diesmal nicht gelingt", () => {
    const g = smithy(KIT);
    g.forge(start(refine), 0.4);
    expect(g.counts()).toEqual({ hook: 1, chalk: 2 });
    expect(g.heard("workFinished")).toEqual([{ player: "a", work: refine, isFine: false }]);
    expect(g.heard("itemRefined")).toEqual([]);
  });

  it("gibt es nur bei Dingen, die gut gelingen können", () => {
    const g = smithy([{ item: "hammer", count: 1 }, { item: "chalk", count: 2 }]);
    g.command("a", start({ kind: "refine", item: "hammer", at: slot(0) }));
    expect(g.rejections()).toEqual(["unknownId"]);
  });
});

describe("Nichts geht verloren", () => {
  it("lädt mitten in der Arbeit denselben Stand", () => {
    const content = forgeContent();
    const g = smithy(undefined, content, [SOLO_PLAYER]);
    g.command(SOLO_PLAYER, start());
    g.untilHot(SOLO_PLAYER);
    g.strike(0, SOLO_PLAYER);
    const loaded = readSave(writeSave(g.state(), "2027-01-01T12:00:00.000Z"), content);
    expect(loaded).toMatchObject({ state: { players: [{ handiwork: g.work(SOLO_PLAYER) }] } });
  });

  it("vergisst beim Laden die Arbeit, wenn die Figur festsaß und anderswo aufwacht", () => {
    const g = smithy(undefined, forgeContent(), [SOLO_PLAYER]);
    g.command(SOLO_PLAYER, start());
    g.untilHot(SOLO_PLAYER);
    const solid = forgeContent([...YARD.slice(0, 2), `${".".repeat(11)}#${".".repeat(28)}`, `${".".repeat(11)}#${".".repeat(28)}`, YARD[4] ?? ""]);
    const loaded = readSave(writeSave(g.state(), "2027-01-01T12:00:00.000Z"), solid);
    expect(loaded).toMatchObject({ state: { players: [{ handiwork: null }] } });
  });

  it("vergisst beim Laden Arbeit an etwas, das es nicht mehr gibt", () => {
    const content = forgeContent();
    const g = smithy(undefined, content, [SOLO_PLAYER]);
    g.command(SOLO_PLAYER, start());
    const save = writeSave(g.state(), "2027-01-01T12:00:00.000Z");
    const loaded = readSave(save, { ...content, recipes: [] });
    expect(loaded).toMatchObject({ state: { players: [{ handiwork: null }] } });
  });

  it("kostet in keinem Ablauf Material, ohne etwas zu geben", () => {
    const worth: Readonly<Record<string, number>> = { ore: 1, claw: 1, chalk: 1 };
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      let drawn = 0;
      const random = () => randomAt({ seed, tick: drawn++ }, "smithy");
      const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
      const g = smithy([{ item: "ore", count: 8 }, { item: "claw", count: 2 }, { item: "chalk", count: 4 }]);
      const amount = () => Object.entries(g.counts()).reduce((sum, [item, count]) => sum + (worth[item] ?? 0) * count, 0);
      const pieces = () => JSON.stringify((g.player().inventory.slots ?? []).filter((stack) => stack?.item === "hook"));
      const at = () => slot(Math.max(0, g.player().inventory.slots?.findIndex((stack) => stack?.item === "hook") ?? 0));
      const deeds: readonly (() => void)[] = [
        () => g.command("a", start()),
        () => g.command("a", start({ kind: "upgrade", upgrade: "hook-1", at: at() })),
        () => g.command("a", start({ kind: "refine", item: "hook", at: at() })),
        () => g.command("a", { type: "strikeWork" }),
        ...Array.from({ length: 8 }, () => () => {
          // Manchmal mit Geduld, sonst gelänge nie etwas gut.
          if (g.work()) g.runUntil(() => Math.abs(g.work()?.momentInSeconds ?? 1) < 0.05);
          g.command("a", { type: "strikeWork" });
        }),
        () => g.command("a", { type: "heatWork" }),
        () => g.command("a", { type: "stopWork" }),
        () => g.command("a", { type: "craftByButton", isOn: random() < 0.5 }),
        () => g.command("a", { type: "craft", recipe: "hook" }),
        () => g.command("a", { type: "sortItems", in: { at: "bag" } }),
        () => g.step({ a: { moveX: pick([-1, 1]) } }),
      ];
      for (let i = 0; i < 60; i++) {
        const [had, held] = [amount(), pieces()];
        pick(deeds)();
        g.run(random() * 0.6);
        // Weniger Material heißt: Das Stück ist neu, verbessert oder nachgebessert.
        expect(amount() === had || pieces() !== held).toBe(true);
      }
      for (const { name } of g.events()) seen.add(name);
    }
    // Sonst bewiese der Ablauf nichts.
    expect([...seen]).toEqual(expect.arrayContaining(["workFinished", "itemCrafted", "itemUpgraded", "itemRefined", "workCooled", "workStopped"]));
  });
});
