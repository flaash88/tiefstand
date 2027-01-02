import { describe, expect, it } from "vitest";
import type { ItemPlace, PlacedState, PlayerState, SlotStack, WorkTarget } from "../contracts";
import { bagOf, forgeContent, FORGE, smithy } from "../core/testForge";
import { gainsOf, factsOf } from "./facts";
import { bestOf, commandFor, improved, isUnderWay, itemOfWork, pieceAfter, pieceFrom, pieceUnder, pieceWords, pinnedAs, waysFor, withImprovements, type Listed } from "./improving";
import { benchesFor } from "./benches";
import { recipeView } from "./views";

const content = forgeContent();
const hookRecipe = content.recipes.find(({ id }) => id === "hook")!;
const stuff: readonly SlotStack[] = [{ item: "ore", count: 5 }, { item: "claw", count: 2 }, { item: "chalk", count: 3 }];
const yard = (...pieces: readonly (SlotStack | null)[]) => smithy([...pieces, ...stuff], content);
const chestWith = (stack: SlotStack): PlacedState => ({ id: "truhe", item: "chest", kind: "storage", x: 8, y: 3, inventory: { counts: { [stack.item]: 1 }, slots: [stack, null, null, null] } });
const hook = (piece?: SlotStack["piece"]): SlotStack => ({ item: "hook", count: 1, ...(piece && { piece }) });
const listedFor = (g: ReturnType<typeof yard>, wanted?: "upgrade" | "refine"): Listed => improved(content, g.state(), g.player("a"), hookRecipe, wanted);

describe("Was sich an einem Ding noch machen lässt", () => {
  it("bleibt das Rezept, solange man es nicht hat", () => {
    expect(listedFor(yard())).toBe(hookRecipe);
  });

  it("wird zur nächsten Verbesserung mit deren Preis", () => {
    const listed = listedFor(yard(hook()));
    expect(listed).toMatchObject({ id: "hook", needs: "forge", improves: { step: "upgrade", upgrade: { id: "hook-1" }, at: { at: "bag", slot: 0 }, hasOther: true } });
    expect(listed.cost).toEqual([{ item: "ore", count: 1 }, { item: "claw", count: 1 }]);
    expect(listedFor(yard(hook({ upgrades: 1 }))).improves?.upgrade?.id).toBe("hook-2");
  });

  it("wird auf Wunsch zum Nachbessern, und von selbst, wenn sonst nichts mehr geht", () => {
    expect(listedFor(yard(hook()), "refine")).toMatchObject({ cost: [{ item: "chalk", count: 1 }], improves: { step: "refine", hasOther: true } });
    expect(listedFor(yard(hook({ upgrades: 2 }))).improves).toMatchObject({ step: "refine", hasOther: false });
    expect(listedFor(yard(hook({ isFine: true })), "refine").improves).toMatchObject({ step: "upgrade", hasOther: false });
  });

  it("ist fertig, wenn nichts mehr zu machen ist", () => {
    expect(listedFor(yard(hook({ upgrades: 2, isFine: true })))).toBe(hookRecipe);
  });

  it("meint das beste eigene Stück, erst in der Tasche, dann in der Truhe", () => {
    const g = yard(hook(), hook({ upgrades: 1 }));
    expect(bestOf(content, g.state(), g.player("a"), "hook")?.at).toEqual({ at: "bag", slot: 1 });
    const far = yard();
    far.patch({ placed: [FORGE, chestWith(hook({ upgrades: 1 }))] });
    expect(bestOf(content, far.state(), far.player("a"), "hook")).toEqual({ at: { at: "storage", storage: "truhe", slot: 0 }, piece: { upgrades: 1 } });
  });

  it("zählt im Fenster nicht als „schon da“", () => {
    const g = yard(hook());
    const benches = benchesFor({ content, state: g.state() }, { inHarbor: true, stations: [{ station: "forge", level: 1, placed: "esse" }] });
    expect(recipeView(content, hookRecipe, g.player("a"), benches).status).toBe("owned");
    expect(recipeView(content, listedFor(g), g.player("a"), benches).status).toBe("ready");
  });

  it("lässt die Inhalte, wie sie sind, wenn es nichts zu verbessern gibt", () => {
    const g = yard();
    expect(withImprovements(content, g.state(), g.player("a"))).toBe(content);
    expect(withImprovements(content, yard(hook()).state(), yard(hook()).player("a"))).not.toBe(content);
  });
});

describe("Mit der Hand oder per Knopf", () => {
  it("geht beim ersten Mal nur mit der Hand, danach beides", () => {
    const g = yard();
    expect(waysFor(content, g.player("a"), hookRecipe)).toEqual({ byHand: true, byButton: false });
    g.patchPlayer("a", { skill: { made: ["hook"], fine: [], byButton: false } });
    expect(waysFor(content, g.player("a"), hookRecipe)).toEqual({ byHand: true, byButton: true });
    // Die Verbesserung daran ist wieder etwas Neues.
    g.patchPlayer("a", { inventory: bagOf(hook(), ...stuff) });
    expect(waysFor(content, g.player("a"), listedFor(g))).toEqual({ byHand: true, byButton: false });
  });

  it("geht mit dem Schalter immer per Knopf, nur Nachbessern nicht", () => {
    const g = yard(hook());
    g.command("a", { type: "craftByButton", isOn: true });
    expect(waysFor(content, g.player("a"), listedFor(g)).byButton).toBe(true);
    expect(waysFor(content, g.player("a"), listedFor(g, "refine"))).toEqual({ byHand: true, byButton: false });
  });

  it("bleibt ohne Handgriff beim Knopf", () => {
    const g = yard(hook({ upgrades: 1 }));
    expect(waysFor(content, g.player("a"), listedFor(g))).toEqual({ byHand: false, byButton: true });
  });

  const slot: ItemPlace = { at: "bag", slot: 0 };
  it.each([
    ["Rezept mit der Hand", undefined, undefined, true, { type: "startWork", work: { kind: "recipe", recipe: "hook" } }],
    ["Rezept per Knopf", undefined, undefined, false, { type: "craft", recipe: "hook" }],
    ["Verbessern mit der Hand", hook(), "upgrade", true, { type: "startWork", work: { kind: "upgrade", upgrade: "hook-1", at: slot } }],
    ["Verbessern per Knopf", hook(), "upgrade", false, { type: "upgradeItem", upgrade: "hook-1", at: slot }],
    ["Nachbessern", hook(), "refine", true, { type: "startWork", work: { kind: "refine", item: "hook", at: slot } }],
  ] as const)("schickt den richtigen Befehl: %s", (_, piece, step, isByHand, command) => {
    expect(commandFor(listedFor(piece ? yard(piece) : yard(), step), isByHand)).toEqual(command);
  });

  it("macht mit diesen Befehlen wirklich das Versprochene", () => {
    const g = yard(hook());
    const listed = listedFor(g);
    const command = commandFor(listed, true);
    if (command.type !== "startWork") throw new Error("Hier wird geschmiedet.");
    expect(itemOfWork(content, command.work)).toBe("hook");
    g.forge(command);
    expect(bestOf(content, g.state(), g.player("a"), "hook")?.piece).toEqual({ upgrades: 1, isFine: true });
  });
});

describe("Was man davon sieht", () => {
  it("zeigt vorher, was es bringt", () => {
    const g = yard(hook());
    const { improves } = listedFor(g);
    const { rows, against } = factsOf(content, g.player("a"), "hook", pieceAfter(improves!), improves!.piece);
    expect(against).toBe("gegen vorher");
    expect(rows.find(({ kind }) => kind === "damage")?.difference?.isBetter).toBe(true);
    expect(rows.find(({ kind }) => kind === "pace")?.difference).toBeNull();
  });

  it("verspricht gut Gelungenes nur, wenn es einem immer gelingt", () => {
    const { improves } = listedFor(yard(hook()));
    expect([pieceAfter(improves!), pieceAfter(improves!, true)]).toEqual([{ upgrades: 1 }, { upgrades: 1, isFine: true }]);
  });

  it("merkt, dass genau das schon auf dem Amboss liegt", () => {
    const g = yard(hook());
    const listed = listedFor(g);
    const command = commandFor(listed, true);
    if (command.type !== "startWork") throw new Error("Hier wird geschmiedet.");
    const at = (work: typeof command.work) => ({ ...g.player("a"), handiwork: { kind: "forge", work, placed: "e", phase: "working", heat: 1 } }) as unknown as PlayerState;
    expect([isUnderWay(listed, g.player("a")), isUnderWay(listed, at(command.work)), isUnderWay(listed, at({ kind: "recipe", recipe: "fitting" }))]).toEqual([false, true, false]);
  });

  it("zeigt auch, was sonst kein Wert ist", () => {
    const g = yard({ item: "pickaxe", count: 1 });
    const row = factsOf(content, g.player("a"), "pickaxe", { upgrades: 1 }, {}).rows.find(({ kind }) => kind === "miningSpeedFactor");
    expect(row).toMatchObject({ label: "Abbauen", text: "×2" });
    expect(factsOf(content, g.player("a"), "pickaxe").rows.some(({ kind }) => kind === "miningSpeedFactor")).toBe(false);
  });

  it("nennt danach nur, was besser wurde", () => {
    const g = yard(hook());
    const gains = gainsOf(content, g.player("a"), "hook", { upgrades: 1 }, {});
    expect(gains).toContain("Reichweite ▲ 1");
    expect(gains.some((gain) => gain.startsWith("Tempo"))).toBe(false);
    expect(gainsOf(content, g.player("a"), "hook", {}, {})).toEqual([]);
  });

  it.each<[string, SlotStack["piece"], WorkTarget]>([
    ["verbessert", undefined, { kind: "upgrade", upgrade: "hook-1", at: { at: "storage", storage: "truhe", slot: 0 } }],
    ["nachgebessert", { upgrades: 2 }, { kind: "refine", item: "hook", at: { at: "storage", storage: "truhe", slot: 0 } }],
  ])("nennt es auch richtig, wenn das Stück aus der Truhe kommt und dort %s wird", (_, piece, work) => {
    const g = yard();
    g.patch({ placed: [...(g.state().placed ?? []), chestWith(hook(piece))] });
    g.command("a", { type: "startWork", work });
    g.untilHot();
    const before = pieceUnder(content, g.state(), g.player("a"), work);
    expect(before).toEqual(piece ?? {});
    g.finish();
    const after = pieceFrom(content, work, before, true);
    expect(g.state().placed?.find(({ id }) => id === "truhe")).toMatchObject({ inventory: { slots: [{ item: "hook", piece: after }, null, null, null] } });
    const gains = gainsOf(content, g.player("a"), "hook", after, before);
    expect(gains.length).toBeGreaterThan(0);
    expect(gains.join()).not.toContain("▼");
  });

  it("weiß nach der zweiten Verbesserung, was die erste schon konnte", () => {
    const work: WorkTarget = { kind: "upgrade", upgrade: "hook-2", at: { at: "storage", storage: "truhe", slot: 0 } };
    const after = pieceFrom(content, work, { upgrades: 1, isFine: true }, false);
    expect(after).toEqual({ upgrades: 2, isFine: true });
    expect(gainsOf(content, yard().player("a"), "hook", after, { upgrades: 1, isFine: true }).join()).not.toMatch(/▼|Reichweite/);
  });

  it("sagt, was für ein Stück es ist", () => {
    expect([pieceWords(), pieceWords({}), pieceWords({ upgrades: 1 }), pieceWords({ isFine: true }), pieceWords({ upgrades: 2, isFine: true })]).toEqual(["", "", "Verbessert.", "Gut gelungen.", "Verbessert und gut gelungen."]);
  });

  it("heftet Rezept und Verbesserung an, bis sie fertig ist", () => {
    const g = yard(hook());
    const at = (pinned: string | null) => pinnedAs(content, g.state(), g.player("a"), pinned);
    expect(at("harpoon")?.id).toBe("harpoon");
    expect(at("hook-1")?.improves?.upgrade?.id).toBe("hook-1");
    expect(at("hook-2")).toBeNull();
    expect(at(null)).toBeNull();
  });
});
