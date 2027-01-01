import { describe, expect, it } from "vitest";
import type { GameContent, InventoryState, ItemDef, SlotStack } from "../contracts";
import { bagSize, emptyBag, putIn, putInBag, shelved, sorted, stackLimit } from "./bag";
import { takeOut } from "./inventory";
import { testContent, testItems, testMap, testTuning } from "./testContent";

const extra: readonly ItemDef[] = [
  { id: "club", kind: "gadget", use: { kind: "wedge", reach: 1, raiseSeconds: 1 } },
  { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} },
  { id: "pearl", kind: "material", stack: 3 },
  { id: "bracket", kind: "material", isImportant: true },
  { id: "sack", kind: "bag", slots: 6 },
];
const content: GameContent = testContent(testMap(["....", "kkkk"], { x: 1, y: 0 }), {
  items: [...testItems, ...extra],
  tuning: { ...testTuning, bag: { slots: 4, storageSlots: 3, stacks: { material: 20, placeable: 20, food: 10 } } },
});
const none = emptyBag(content, {});
const ore = (count: number, more: Partial<SlotStack> = {}): SlotStack => ({ item: "ore", count, ...more });
const filled = (...slots: readonly (SlotStack | null)[]): InventoryState =>
  slots.reduce<InventoryState>((bag, stack, index) => ({ ...bag, slots: (bag.slots ?? []).with(index, stack), counts: stack ? { ...bag.counts, [stack.item]: (bag.counts[stack.item] ?? 0) + stack.count } : bag.counts }), none);

describe("Stapel", () => {
  it("richten sich nach der Art, einzelne Dinge dürfen abweichen, der Rest liegt für sich", () => {
    expect(["ore", "ladder", "pearl", "pickaxe", "club"].map((id) => stackLimit(content, id))).toEqual([20, 20, 3, 1, 1]);
    expect(stackLimit(testContent(content.map), "ore")).toBe(Infinity);
  });

  it("füllen sich zuerst, dann kommt das erste freie Fach", () => {
    const { inventory, left } = putIn(content, filled(null, ore(15), null, null), ore(30), 4);
    expect(inventory.slots).toEqual([ore(20), ore(20), ore(5), null]);
    expect(left).toBe(0);
    expect(inventory.counts).toEqual({ ore: 45 });
  });

  it("nehmen nur, was hineinpasst", () => {
    const { inventory, left } = putIn(content, filled(ore(20), ore(20), ore(20), ore(18)), ore(5), 4);
    expect([inventory.counts, left]).toEqual([{ ore: 80 }, 3]);
  });

  it("mischen keine besonderen Stücke unter gewöhnliche", () => {
    const fine = ore(2, { piece: { isFine: true } });
    const { inventory } = putIn(content, filled(ore(1), null, null, null), fine, 4);
    expect(inventory.slots?.slice(0, 2)).toEqual([ore(1), fine]);
    expect(putIn(content, inventory, ore(1, { piece: { upgrades: 0 } }), 4).inventory.slots?.[0]?.count).toBe(2);
  });
});

describe("Tasche", () => {
  it("hat anfangs so viele Fächer wie vorgegeben und wächst mit einer größeren", () => {
    expect([none.slots, bagSize(content, {}), bagSize(content, { bag: "sack" })]).toEqual([[null, null, null, null], 4, 6]);
  });

  it("braucht für Wichtiges keinen Platz", () => {
    const full = filled(ore(20), ore(20), ore(20), ore(20));
    const { inventory, left } = putInBag(content, { inventory: full }, { item: "bracket", count: 3 });
    expect([inventory.aside, left, inventory.counts]).toEqual([[{ item: "bracket", count: 3 }], 0, { ore: 80, bracket: 3 }]);
  });
});

describe("Herausnehmen", () => {
  it("nimmt von hinten, Besonderes später und einen Stern zuletzt", () => {
    const fine = { isFine: true };
    const bag = filled(ore(2, { isStarred: true }), ore(3), ore(1, { piece: fine }), ore(4));
    const first = takeOut(bag, { item: "ore", count: 5 });
    expect(first?.slots).toEqual([ore(2, { isStarred: true }), ore(2), ore(1, { piece: fine }), null]);
    const second = takeOut(bag, { item: "ore", count: 8 });
    expect(second?.slots).toEqual([ore(2, { isStarred: true }), null, null, null]);
    expect(second?.counts).toEqual({ ore: 2 });
    expect(takeOut(bag, { item: "ore", count: 11 })).toBeNull();
  });
});

describe("Sortieren", () => {
  it("fasst zusammen, ordnet nach Gruppen und lässt liegen, was einen Stern hat", () => {
    const bag = filled(ore(12), { item: "ladder", count: 2, isStarred: true }, ore(13), { item: "pickaxe", count: 1 });
    expect(sorted(content, bag).slots).toEqual([{ item: "pickaxe", count: 1 }, { item: "ladder", count: 2, isStarred: true }, ore(20), ore(5)]);
  });

  it("ändert beim zweiten Mal nichts mehr", () => {
    const once = sorted(content, filled(ore(3), null, { item: "chalk", count: 20 }, { item: "chalk", count: 4 }));
    expect(sorted(content, once)).toEqual(once);
    expect(once.counts).toEqual({ ore: 3, chalk: 24 });
  });
});

describe("Alte Truhen", () => {
  it("bekommen Fächer, und nichts fällt heraus, auch wenn es mehr sind als heute erlaubt", () => {
    const { slots, counts } = shelved(content, { counts: { ore: 90, pickaxe: 1 } });
    expect(slots).toHaveLength(6);
    expect(counts).toEqual({ ore: 90, pickaxe: 1 });
  });
});
