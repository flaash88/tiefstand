import { describe, expect, it } from "vitest";
import type { GameCommand, InventoryState, ItemDef, ItemId, PlayerState, SlotStack, StorageState } from "../contracts";
import { fight, fightContent } from "./testCombat";
import { testItems, testRecipes } from "./testContent";

const jacket: ItemDef = { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} };
const coat: ItemDef = { ...jacket, id: "coat", protectionPercent: 8 };
const extra: readonly ItemDef[] = [jacket, coat, { id: "key", kind: "material", isImportant: true }, { id: "sack", kind: "bag", slots: 6 }, { id: "rack", kind: "bag", slots: 8 }, { id: "chest", kind: "fixture", sets: "storage" }];
const YARD = ["............", "............", "............", "kkkkkkkkkkkk"];
const bag = { slots: 4, storageSlots: 3, stacks: { material: 5, placeable: 5 } } as const;

const base = fightContent(YARD, { x: 2, y: 2 });
const content = {
  ...base,
  items: [...base.items, ...testItems.filter(({ id }) => !base.items.some((item) => item.id === id)), ...extra],
  recipes: [...testRecipes, { id: "sack", station: "anywhere" as const, cost: [{ item: "chalk", count: 1 }], result: { item: "sack", count: 1 } }, { id: "rack", station: "anywhere" as const, cost: [{ item: "chalk", count: 1 }], result: { item: "rack", count: 1 } }],
  tuning: { ...base.tuning, bag },
};
const s = (item: ItemId, count: number, more: Partial<SlotStack> = {}): SlotStack => ({ item, count, ...more });
const holding = (slots: readonly (SlotStack | null)[], aside: readonly SlotStack[] = []): InventoryState => {
  const counts: Record<ItemId, number> = {};
  for (const stack of [...slots, ...aside]) if (stack) counts[stack.item] = (counts[stack.item] ?? 0) + stack.count;
  return { counts, slots, aside };
};

function yard(slots: readonly (SlotStack | null)[], shelf: readonly (SlotStack | null)[] = [null, null, null], change: Partial<PlayerState> = {}, aside: readonly SlotStack[] = []) {
  const g = fight([], content);
  g.command("a", { type: "takeInHand", hand: "tool" });
  const chest: StorageState = { id: "t", kind: "storage", item: "chest", x: 3, y: 2, inventory: holding(shelf) };
  g.patch({ placed: [chest] });
  g.patchPlayer("a", { inventory: holding(slots, aside), ...change });
  return {
    ...g,
    send: (command: GameCommand) => g.command("a", command),
    bag: () => g.player().inventory.slots,
    shelf: () => g.state().placed?.flatMap((thing) => (thing.kind === "storage" ? [thing.inventory.slots] : []))[0],
  };
}
/** Zwei mit leeren Händen am selben Platz. */
function pair() {
  const g = fight([], content, ["a", "b"]);
  for (const id of ["a", "b"]) g.patchPlayer(id, { inventory: holding([null, null, null, null]) });
  return g;
}
const inBag = (slot: number) => ({ at: "bag", slot }) as const;
const inChest = (slot: number) => ({ at: "storage", storage: "t", slot }) as const;
const CHEST = { at: "storage", storage: "t" } as const;

describe("Umräumen", () => {
  it("legt in ein leeres Fach, ganz oder geteilt", () => {
    const g = yard([s("ore", 4), null, null, null]);
    g.send({ type: "moveItem", from: inBag(0), to: inBag(2), item: "ore", count: 2 });
    expect(g.bag()).toEqual([s("ore", 2), null, s("ore", 2), null]);
    g.send({ type: "moveItem", from: inBag(0), to: inChest(1), item: "ore", count: 2 });
    expect([g.bag(), g.shelf()]).toEqual([[null, null, s("ore", 2), null], [null, s("ore", 2), null]]);
    expect(g.heard("itemMoved")).toHaveLength(2);
  });

  it("stapelt Gleiches, bis das Fach voll ist, der Rest bleibt", () => {
    const g = yard([s("ore", 4), s("ore", 3), null, null]);
    g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item: "ore", count: 4 });
    expect(g.bag()).toEqual([s("ore", 2), s("ore", 5), null, null]);
    g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item: "ore", count: 2 });
    expect(g.rejections()).toEqual(["noSpace"]);
  });

  it("tauscht Verschiedenes, aber nur im Ganzen", () => {
    const g = yard([s("ore", 4), s("chalk", 3), null, null], [s("fiber", 1), null, null]);
    g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item: "ore", count: 4 });
    g.send({ type: "moveItem", from: inBag(0), to: inChest(0), item: "chalk", count: 3 });
    expect([g.bag(), g.shelf()]).toEqual([[s("fiber", 1), s("ore", 4), null, null], [s("chalk", 3), null, null]]);
    g.send({ type: "moveItem", from: inBag(1), to: inBag(0), item: "ore", count: 1 });
    expect(g.rejections()).toEqual(["noSpace"]);
  });

  it("legt Stücke, die nicht gleich sind, nicht aufeinander", () => {
    const g = yard([s("hook", 1), s("hook", 1, { piece: { upgrades: 1 } }), null, null]);
    g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item: "hook", count: 1 });
    expect(g.bag()?.slice(0, 2)).toEqual([s("hook", 1, { piece: { upgrades: 1 } }), s("hook", 1)]);
  });

  it("zieht an, was dorthin gehört, und gibt das Alte zurück", () => {
    const g = yard([s("jacket", 1), s("coat", 1, { isStarred: true }), s("ore", 1), null]);
    const chest = { at: "worn", slot: "chest" } as const;
    g.send({ type: "moveItem", from: inBag(0), to: chest, item: "jacket", count: 1 });
    g.send({ type: "moveItem", from: inBag(1), to: chest, item: "coat", count: 1 });
    expect(g.player()).toMatchObject({ worn: { chest: "coat" }, inventory: { slots: [null, s("jacket", 1), s("ore", 1), null], aside: [s("coat", 1)] } });
    for (const to of [chest, { at: "worn", slot: "head" } as const]) g.send({ type: "moveItem", from: inBag(2), to, item: "ore", count: 1 });
    g.send({ type: "moveItem", from: chest, to: inBag(2), item: "coat", count: 1 });
    expect(g.rejections()).toEqual(["wrongPlace", "wrongPlace", "wrongPlace"]);
    g.send({ type: "moveItem", from: chest, to: inChest(0), item: "coat", count: 1 });
    expect([g.player().worn?.chest ?? null, g.shelf()?.[0]]).toEqual([null, s("coat", 1)]);
  });

  it("tut nichts, wenn dort inzwischen etwas anderes oder weniger liegt", () => {
    const g = yard([s("ore", 2), null, null, null]);
    for (const [item, count] of [["chalk", 1], ["ore", 3]] as const) g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item, count });
    g.send({ type: "moveItem", from: inBag(1), to: inBag(0), item: "ore", count: 1 });
    for (const slot of [-1, 4, 0.5, NaN]) g.send({ type: "moveItem", from: inBag(0), to: inBag(slot), item: "ore", count: 1 });
    for (const count of [0, -1, 0.5, NaN, Infinity]) g.send({ type: "moveItem", from: inBag(0), to: inBag(1), item: "ore", count });
    g.send({ type: "moveItem", from: inBag(0), to: { at: "storage", storage: "fehlt", slot: 0 }, item: "ore", count: 1 });
    expect(g.rejections()).toEqual(["missingItems", "missingItems", "missingItems", ...Array.from({ length: 10 }, () => "unknownId")]);
    expect(g.bag()).toEqual([s("ore", 2), null, null, null]);
  });

  it("lehnt ab, was die Oberfläche nie schickt, und ändert dabei nichts", () => {
    const g = yard([s("ore", 4), null, null, null], [s("fiber", 1), null, null]);
    const before = g.state();
    const wrong: readonly unknown[] = [
      // Ein Platz, den es nicht gibt, wäre sonst wie einer an der Figur und verdoppelte den Stapel.
      { type: "moveItem", from: inBag(0), to: { at: "x", slot: "s" }, item: "ore", count: 2 },
      { type: "moveItem", from: { at: "x", slot: "s" }, to: { at: "y", slot: "s" }, item: "ore", count: 2 },
      { type: "moveItem", from: inBag(0), to: { at: "worn", slot: "__proto__" }, item: "ore", count: 1 },
      { type: "sendItem", from: inBag(0), to: { at: "x" }, item: "ore", count: 2 },
      // Ohne `item` ist ein leeres Fach nicht „genau das“.
      { type: "moveItem", from: inBag(1), to: inBag(2), count: 1 },
      { type: "sendItem", from: inBag(1), to: CHEST, count: 1 },
      { type: "dropItem", from: inBag(1), count: 1 },
      { type: "starItem", slot: 1, isStarred: true },
      { type: "starItem", slot: 99, isStarred: true },
      { type: "takeItem", storage: "t", count: 1 },
      ...[Number.NaN, Infinity, -1, 0, 0.5].map((count) => ({ type: "moveItem", from: inBag(0), to: inBag(1), item: "ore", count })),
    ];
    for (const command of wrong) g.send(command as GameCommand);
    expect(g.rejections()).toHaveLength(wrong.length);
    expect([g.state().players[0]?.inventory, g.state().players[0]?.worn, g.state().placed, g.state().drops]).toEqual([before.players[0]?.inventory, before.players[0]?.worn, before.placed, before.drops]);
  });

  it("zu zweit bekommt ein Fach nur einer", () => {
    const g = pair();
    g.patch({ placed: [{ id: "t", kind: "storage", item: "chest", x: 3, y: 2, inventory: holding([s("ore", 3), null, null]) }] });
    const take: GameCommand = { type: "moveItem", from: inChest(0), to: inBag(0), item: "ore", count: 3 };
    g.step({}, [{ player: "a", command: take }, { player: "b", command: take }]);
    expect([g.counts("a"), g.counts("b"), g.rejections()]).toEqual([{ ore: 3 }, {}, ["missingItems"]]);
  });
});

describe("Hinüberschicken", () => {
  it("sucht selbst den Platz, und was nicht passt, bleibt", () => {
    const g = yard([s("ore", 5), s("chalk", 2), null, null], [s("ore", 3), s("fiber", 1), s("ladder", 1)]);
    g.send({ type: "sendItem", from: inBag(0), to: CHEST, item: "ore", count: 5 });
    expect([g.bag()?.[0], g.shelf()?.[0]]).toEqual([s("ore", 3), s("ore", 5)]);
    g.send({ type: "sendItem", from: inBag(1), to: CHEST, item: "chalk", count: 2 });
    expect(g.rejections()).toEqual(["noSpace"]);
    g.send({ type: "sendItem", from: inChest(1), to: { at: "bag" }, item: "fiber", count: 1 });
    expect(g.bag()).toEqual([s("ore", 3), s("chalk", 2), s("fiber", 1), null]);
  });

  it("zieht Kleidung an und nimmt eine Waffe in die Hand", () => {
    const g = yard([s("jacket", 1), s("hammer", 1), s("ore", 1), null]);
    for (const [slot, item] of [[0, "jacket"], [1, "hammer"], [2, "ore"]] as const) g.send({ type: "sendItem", from: inBag(slot), to: { at: "worn" }, item, count: 1 });
    expect(g.player()).toMatchObject({ worn: { chest: "jacket" }, fighter: { equipment: { melee: "hammer" } } });
    expect(g.bag()).toEqual([null, s("hammer", 1), s("ore", 1), null]);
    expect(g.rejections()).toEqual(["wrongPlace"]);
  });

  it("rüstet nichts aus, was dort nicht mehr liegt", () => {
    const g = yard([s("hook", 1), s("hammer", 1), s("ore", 2), null]);
    const before = g.fighter().equipment;
    const to = { at: "worn" } as const;
    g.send({ type: "sendItem", from: inBag(2), to, item: "hammer", count: 1 });
    g.send({ type: "sendItem", from: inBag(3), to, item: "hammer", count: 1 });
    g.send({ type: "sendItem", from: inBag(9), to, item: "hammer", count: 1 });
    g.send({ type: "sendItem", from: inBag(1), to, item: "hammer", count: 0 });
    expect([g.rejections(), g.fighter().equipment]).toEqual([["missingItems", "missingItems", "unknownId", "unknownId"], before]);
  });

  it("nimmt einem die Waffe aus der Hand, die man weglegt", () => {
    const g = yard([s("hammer", 1), null, null, null]);
    g.send({ type: "equip", item: "hammer" });
    expect(g.fighter().equipment.melee).toBe("hammer");
    g.send({ type: "sendItem", from: inBag(0), to: CHEST, item: "hammer", count: 1 });
    expect(g.fighter()).toMatchObject({ hand: "tool", equipment: { melee: null } });
  });

  it("lässt Getragenes an, wenn in der Tasche kein Fach frei ist", () => {
    const g = yard([s("ore", 1), s("chalk", 1), s("fiber", 1), s("ladder", 1)], undefined, { worn: { chest: "jacket" } }, [s("jacket", 1)]);
    g.send({ type: "takeOff", slot: "chest" });
    expect(g.rejections()).toEqual(["noSpace"]);
    expect(g.player().worn).toEqual({ chest: "jacket" });
  });
});

describe("Sortieren und Stern", () => {
  it("räumt zusammen, was keinen Stern hat", () => {
    const g = yard([s("ore", 2), null, s("chalk", 1), s("ore", 4)]);
    g.send({ type: "starItem", slot: 2, item: "chalk", isStarred: true });
    g.send({ type: "sortItems", in: { at: "bag" } });
    expect(g.bag()).toEqual([s("ore", 5), s("ore", 1), s("chalk", 1, { isStarred: true }), null]);
    expect(g.heard("itemsSorted")).toHaveLength(1);
  });

  it("schützt vor „Gleiches einräumen“ und geht in der Truhe verloren", () => {
    const g = yard([s("ore", 2, { isStarred: true }), s("ore", 1), null, null], [s("ore", 1), null, null]);
    g.send({ type: "storeMatching", storage: "t" });
    expect([g.bag(), g.shelf()]).toEqual([[s("ore", 2, { isStarred: true }), null, null, null], [s("ore", 2), null, null]]);
    g.send({ type: "sendItem", from: inBag(0), to: CHEST, item: "ore", count: 2 });
    expect(g.shelf()).toEqual([s("ore", 4), null, null]);
  });

  it("sitzt nur auf dem, was die Oberfläche gesehen hat", () => {
    const g = yard([s("ore", 2), null, null, null]);
    g.send({ type: "starItem", slot: 1, item: "ore", isStarred: true });
    g.send({ type: "starItem", slot: 0, item: "chalk", isStarred: true });
    expect(g.rejections()).toEqual(["missingItems", "missingItems"]);
  });
});

describe("Wegwerfen und Liegenlassen", () => {
  it("legt es vor die Füße, und man hebt es erst wieder auf, wenn man einmal weg war", () => {
    const g = yard([s("ore", 3), null, null, null]);
    g.send({ type: "dropItem", from: inBag(0), item: "ore", count: 2 });
    g.run(1);
    expect(g.counts()).toEqual({ ore: 1 });
    expect(g.state().drops).toMatchObject([{ stack: s("ore", 2), leftBy: "a" }]);
    g.run(0.5, { a: { moveX: 1 } });
    g.run(0.8, { a: { moveX: -1 } });
    expect(g.counts()).toEqual({ ore: 3 });
    expect(g.state().drops).toEqual([]);
    expect(g.heard("dropCollected")).toMatchObject([{ player: "a", item: "ore", count: 2, left: 0 }]);
  });

  it("der andere darf es gleich nehmen", () => {
    const g = pair();
    g.patchPlayer("a", { inventory: holding([s("ore", 3), null, null, null]) });
    g.command("a", { type: "dropItem", from: inBag(0), item: "ore", count: 3 });
    g.run(0.1);
    expect([g.counts("a"), g.counts("b")]).toEqual([{}, { ore: 3 }]);
  });

  it("geht nicht mit Wichtigem, auch nicht in eine Truhe", () => {
    const g = yard([null, null, null, null]);
    g.patchPlayer("a", { inventory: { counts: { key: 2 } } });
    g.step();
    expect(g.player().inventory).toEqual(holding([null, null, null, null], [s("key", 2)]));
    g.send({ type: "dropItem", from: inBag(0), item: "key", count: 1 });
    g.send({ type: "storeItem", storage: "t", item: "key", count: 1 });
    expect(g.rejections()).toEqual(["isImportant", "isImportant"]);
  });
});

describe("Volle Tasche", () => {
  const FULL = [s("ore", 5), s("fiber", 5), s("ladder", 5), s("hook", 1)];

  it("lässt Abgebautes liegen, sagt es einmal und hebt es auf, sobald Platz ist", () => {
    const g = yard(FULL);
    g.run(0.6, { a: { mine: true, aim: { x: 2.5, y: 3.5 } } });
    g.run(0.6, { a: { mine: true, aim: { x: 1.5, y: 3.5 } } });
    g.run(2);
    expect(g.counts().chalk).toBeUndefined();
    expect(g.state().drops?.reduce((sum, { stack }) => sum + stack.count, 0)).toBe(2);
    expect(g.heard("bagFull")).toHaveLength(1);
    g.send({ type: "sendItem", from: inBag(0), to: CHEST, item: "ore", count: 5 });
    g.run(0.3, { a: { moveX: -1 } });
    g.run(0.6, { a: { moveX: 1 } });
    expect(g.counts().chalk).toBeGreaterThan(0);
  });

  it("craftet nichts, was nicht hineinpasst, und kostet dann auch nichts", () => {
    const g = yard([s("chalk", 5), s("fiber", 5), s("ladder", 4), s("hook", 1)]);
    g.send({ type: "craft", recipe: "ladder" });
    expect(g.rejections()).toEqual(["noSpace"]);
    expect(g.counts()).toEqual({ chalk: 5, fiber: 5, ladder: 4, hook: 1 });
    // Wird beim Bezahlen ein Fach frei, geht es doch.
    g.patchPlayer("a", { inventory: holding([s("chalk", 2), s("fiber", 5), s("ladder", 4), s("hook", 1)]) });
    g.send({ type: "craft", recipe: "ladder" });
    expect(g.bag()).toEqual([s("ladder", 2), s("fiber", 5), s("ladder", 5), s("hook", 1)]);
  });

  it("eine größere Tasche trägt man sofort, ein zweites Mal geht sie nicht", () => {
    const g = yard([s("chalk", 5), s("fiber", 5), s("ladder", 5), s("hook", 1)]);
    g.send({ type: "craft", recipe: "sack" });
    expect(g.player().bag).toBe("sack");
    expect(g.bag()).toHaveLength(6);
    expect(g.counts()).toEqual({ chalk: 4, fiber: 5, ladder: 5, hook: 1 });
    g.send({ type: "craft", recipe: "sack" });
    expect(g.rejections()).toEqual(["alreadyDone"]);
  });

  it("trägt nach der zweiten Tasche die größere, und bezahlt wird jede nur einmal", () => {
    const g = yard([s("chalk", 5), null, null, null]);
    for (const recipe of ["sack", "rack", "rack", "sack"]) g.send({ type: "craft", recipe });
    expect([g.player().bag, g.bag()?.length, g.counts(), g.rejections()]).toEqual(["rack", 8, { chalk: 3 }, ["alreadyDone", "alreadyDone"]]);
  });

  it("sagt nach dem Sortieren wieder, dass sie voll ist", () => {
    const g = yard([s("chalk", 2), s("chalk", 3), s("fiber", 5), s("plank", 5)], undefined, { isBagFull: true });
    g.send({ type: "sortItems", in: { at: "bag" } });
    expect([g.bag()?.filter((stack) => stack === null).length, g.player().isBagFull ?? false]).toEqual([1, false]);
  });

  it("sagt es wieder, wenn dazwischen nur ein Stapel kleiner geworden ist", () => {
    const g = yard(FULL);
    const heap = () => g.patch({ drops: [{ id: "d", position: g.player().position, stack: s("ore", 1) }] });
    heap();
    g.run(0.2);
    expect(g.heard("bagFull")).toHaveLength(1);
    g.send({ type: "dropItem", from: inBag(1), item: "fiber", count: 2 });
    g.step();
    expect(g.heard("bagFull")).toHaveLength(2);
    // Umräumen allein schafft keinen Platz.
    g.send({ type: "moveItem", from: inBag(0), to: inBag(2), item: "ore", count: 5 });
    g.run(0.2);
    expect(g.heard("bagFull")).toHaveLength(2);
  });

  it("kommt auch an das heran, was in einer Nische in der Wand liegt", () => {
    const g = yard(FULL);
    // Ein Feld tief und eines hoch: Hinein kommt man nicht.
    g.patchPlayer("a", { position: { x: 8.4, y: 3 } });
    const wall = [[9, 0], [9, 1], [10, 0], [10, 1], [10, 2]].map(([x = 0, y = 0]) => ({ x, y, tile: "chalk" }));
    g.patch({ tileChanges: wall, drops: [{ id: "d", position: { x: 9.5, y: 3 }, stack: s("chalk", 1) }] });
    g.run(0.3, { a: { moveX: 1 } });
    expect(g.counts().chalk).toBeUndefined();
    g.patchPlayer("a", { inventory: holding([null, ...FULL.slice(1)]) });
    g.run(0.3, { a: { moveX: 1 } });
    expect([g.player().position.x < 9, g.counts().chalk]).toEqual([true, 1]);
  });

  it("hebt so viel auf, wie hineinpasst, und sagt, was liegen bleibt", () => {
    const g = yard([s("ore", 3), s("fiber", 5), s("ladder", 5), s("hook", 1)]);
    g.patch({ drops: [{ id: "d", position: g.player().position, stack: s("ore", 4) }] });
    g.run(0.5);
    expect(g.counts().ore).toBe(5);
    expect(g.state().drops).toMatchObject([{ id: "d", stack: s("ore", 2) }]);
    expect(g.heard("dropCollected")).toMatchObject([{ count: 2, left: 2 }]);
    expect(g.heard("bagFull")).toHaveLength(1);
  });

  it("lässt Wichtiges auch bei einer Ohnmacht nicht liegen", () => {
    const g = yard([s("ore", 3), null, null, null], undefined, {}, [s("key", 1)]);
    const fighter = g.fighter();
    for (const difficulty of ["normal", "harsh"] as const) {
      g.patchPlayer("a", { inventory: holding([s("ore", 3), null, null, null], [s("key", 1)]), gathered: { counts: { ore: 3, key: 1 } }, fighter: { ...fighter, difficulty }, position: { x: 9.5, y: 3 }, blackout: { cause: "health", elapsedSeconds: 5, durationSeconds: 1 } });
      g.step();
      expect(g.heard("bundleDropped").at(-1)?.items).toEqual([s("ore", 3)]);
      expect(g.counts()).toEqual({ key: 1 });
    }
  });

  it("nimmt ein Bündel in Teilen auf", () => {
    const g = yard([s("ore", 3), s("fiber", 5), s("ladder", 5), s("hook", 1)]);
    const { position } = g.player();
    g.patch({ bundles: [{ id: "b", owner: "a", position, items: [s("ore", 4), s("chalk", 2)] }] });
    g.run(0.1);
    expect(g.counts().ore).toBe(5);
    expect(g.state().bundles).toMatchObject([{ items: [s("ore", 2), s("chalk", 2)] }]);
    g.send({ type: "dropItem", from: inBag(3), item: "hook", count: 1 });
    g.run(0.1);
    expect(g.counts()).toMatchObject({ ore: 7 });
  });
});
