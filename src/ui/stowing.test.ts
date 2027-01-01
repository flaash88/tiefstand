import { describe, expect, it } from "vitest";
import type { ItemDef, ItemPlace, SlotStack } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadWorld } from "../engine/content";
import { accepts, halfOf, holdsAll, isSpare, keyOf, nearStorages, sending, sentTo, stackIn, timesFitting, toBar, wornPlace, wouldStore } from "./stowing";
import { ownPlayer } from "./views";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const bag = (slot: number): ItemPlace => ({ at: "bag", slot });
const chest = (slot: number): ItemPlace => ({ at: "storage", storage: "t", slot });
const load = (item: string, count = 1, from = bag(0)) => ({ item, count, from });
const stack = (item: string, count: number): SlotStack => ({ item, count });
/** Lauter volle Fächer, `free` bleiben übrig. */
const crammed = (free: number) => Array.from({ length: (content.tuning.bag?.slots ?? 0) - free }, () => stack("bucket", 1));

describe("Was wohin passt", () => {
  it("nimmt ein leeres Fach alles, auch die Hälfte", () => {
    expect([accepts(content, load("driftwood", 8), 8, bag(3), null), accepts(content, load("driftwood", 4), 8, bag(3), null)]).toEqual([true, true]);
  });
  it("legt man nichts auf sich selbst", () => {
    expect(accepts(content, load("driftwood", 4), 8, bag(0), stack("driftwood", 8))).toBe(false);
  });
  it("stapelt Gleiches, bis das Fach voll ist", () => {
    expect([accepts(content, load("ladder", 5), 5, bag(1), stack("ladder", 3)), accepts(content, load("ladder", 5), 5, bag(1), stack("ladder", 20))]).toEqual([true, false]);
  });
  it("tauscht nur ganze Stapel", () => {
    expect([accepts(content, load("ladder", 6), 6, bag(1), stack("driftwood", 3)), accepts(content, load("ladder", 3), 6, bag(1), stack("driftwood", 3))]).toEqual([true, false]);
  });
  it("nimmt ein Platz an der Figur nur, was dorthin gehört", () => {
    const head: ItemPlace = { at: "worn", slot: "head" };
    expect([accepts(content, load("sailcloth-cap"), 1, head, null), accepts(content, load("sailcloth-boots"), 1, head, null), accepts(content, load("ladder", 3), 3, head, null)]).toEqual([true, false, false]);
  });
  it("tauscht Getragenes nicht gegen etwas, das man nicht anziehen kann", () => {
    const head: ItemPlace = { at: "worn", slot: "head" };
    expect(accepts(content, load("sailcloth-cap", 1, head), 1, bag(2), stack("driftwood", 3))).toBe(false);
  });
});

describe("Umschalt-Klick", () => {
  it("führt dorthin, wo es hingehört", () => {
    expect([
      sentTo(content, start, bag(0), "sailcloth-cap", null),
      sentTo(content, start, { at: "worn", slot: "head" }, "sailcloth-cap", null),
      sentTo(content, start, bag(0), "driftwood", "t"),
      sentTo(content, start, chest(0), "driftwood", "t"),
      sentTo(content, start, bag(0), "driftwood", null),
    ]).toEqual(["worn", "bag", "storage", "bag", null]);
  });
  it("wird zu einem Befehl, und an die Figur geht immer nur eines", () => {
    expect(sending(content, start, load("driftwood", 7), "t")).toEqual([{ type: "sendItem", from: bag(0), to: { at: "storage", storage: "t" }, item: "driftwood", count: 7 }]);
    expect(sending(content, start, load("sailcloth-cap", 2), null)).toMatchObject([{ type: "sendItem", to: { at: "worn" }, count: 1 }]);
    expect(sending(content, start, load("driftwood", 7), null)).toEqual([]);
  });
});

describe("Plätze", () => {
  it("haben je einen eigenen Namen", () => {
    expect(new Set([bag(1), chest(1), { at: "worn", slot: "head" } as const].map(keyOf)).size).toBe(3);
  });
  it("teilen sich Flossen und Stiefel", () => {
    const boots = content.items.find(({ id }) => id === "sailcloth-boots");
    const fins = { ...boots, id: "test-fins", slot: "fins" } as ItemDef;
    const wet = { ...content, items: [...content.items, fins] };
    expect([wornPlace(wet, "feet", "sailcloth-boots"), wornPlace(wet, "feet", fins.id)]).toEqual([{ at: "worn", slot: "feet" }, { at: "worn", slot: "fins" }]);
  });
  it("teilen auf, und der größere Teil kommt mit", () => {
    expect([1, 2, 7].map(halfOf)).toEqual([1, 1, 4]);
  });
  it("zeigen, was darin liegt, auch an der Figur", () => {
    const player = { ...start, worn: { head: "sailcloth-cap" }, inventory: { counts: {}, slots: [stack("driftwood", 2), null], aside: [stack("sailcloth-cap", 1)] } } as typeof start;
    const storage = { id: "t", inventory: { counts: {}, slots: [null, stack("ladder", 4)] } };
    expect([bag(0), bag(1), chest(1), chest(0), { at: "worn", slot: "head" } as const, { at: "worn", slot: "legs" } as const].map((place) => stackIn(player, storage, place)?.item ?? null)).toEqual(["driftwood", null, "ladder", null, "sailcloth-cap", null]);
  });
  it("findet nur Truhen in Reichweite", () => {
    const { x, y } = start.position;
    const at = (id: string, dx: number) => ({ id, kind: "storage" as const, item: "chest", x: Math.floor(x) + dx, y: Math.floor(y), inventory: { counts: {} } });
    const near = (isSolid: boolean) => nearStorages(content, { placed: [at("nah", 2), at("fern", 40)] }, { isSolid: () => isSolid }, start).map(({ id }) => id);
    // Hinter einer Wand kommt man nicht heran, auch wenn sie nah ist.
    expect([near(false), near(true)]).toEqual([["nah"], []]);
  });
});

describe("Von der Truhe auf die Schnellleiste", () => {
  const empty = { ...start, inventory: { counts: {}, slots: [null, null] } };
  it("kommt das Ding zuerst in die Tasche", () => {
    expect(toBar(content, empty, load("algae-soup", 2, chest(4)), 4)).toMatchObject([
      { type: "sendItem", from: chest(4), to: { at: "bag" }, item: "algae-soup", count: 2 },
      { type: "arrangeHotbar", hotbar: { places: [null, "algae-soup", null, null, null, null] } },
    ]);
  });
  it("lässt sich auch eine Waffe gleich tragen", () => {
    expect(toBar(content, empty, load("boat-hook", 1, chest(4)), 1)).toMatchObject([{ type: "sendItem" }, { type: "equip", item: "boat-hook" }]);
  });
  it("bleibt der Platz, wie er war, wenn die Tasche voll ist", () => {
    const full = { ...start, inventory: { counts: {}, slots: crammed(0) } };
    expect(toBar(content, full, load("algae-soup", 2, chest(4)), 4).map(({ type }) => type)).toEqual(["sendItem"]);
  });
  it("geht nichts, was dort nicht hingehört", () => {
    expect(toBar(content, empty, load("driftwood", 2, chest(4)), 4)).toEqual([]);
  });
});

describe("Was man schon trägt", () => {
  const dressed = { ...start, worn: { head: "sailcloth-cap" }, inventory: { counts: {}, slots: [stack("sailcloth-cap", 1), { ...stack("sailcloth-cap", 1), piece: { upgrades: 1 } }], aside: [stack("sailcloth-cap", 1)] } } as typeof start;
  const head: ItemPlace = { at: "worn", slot: "head" };
  it("tauscht man nicht gegen dasselbe Stück, gegen ein besseres schon", () => {
    expect([bag(0), bag(1)].map((from) => isSpare(content, dressed, from))).toEqual([true, false]);
    expect([bag(0), bag(1)].map((from) => sending(content, dressed, load("sailcloth-cap", 1, from), null).length)).toEqual([0, 1]);
    expect([bag(0), bag(1)].map((from) => accepts(content, load("sailcloth-cap", 1, from), 1, head, stackIn(dressed, null, head), stackIn(dressed, null, from)?.piece))).toEqual([false, true]);
  });
});

describe("Was in eine Truhe passt", () => {
  const filledWith = (...slots: (SlotStack | null)[]) => ({ id: "t", item: "chest", kind: "storage" as const, x: 0, y: 0, inventory: { counts: Object.fromEntries(slots.flatMap((each) => (each ? [[each.item, each.count]] : []))), slots } });
  it("zählt alle Stapel zusammen, und was getauscht wird, macht Platz", () => {
    const walls = [stack("limestone-wall", 20), stack("limestone-wall", 3)];
    expect(holdsAll(content, filledWith(null, null), 0, walls)).toBe(true);
    expect(holdsAll(content, filledWith(null, stack("driftwood", 20)), 0, walls)).toBe(false);
    expect(holdsAll(content, filledWith(null, stack("driftwood", 20)), 1, walls)).toBe(true);
  });
  it("gehört hinein, was sie schon kennt, aber nichts mit Stern und nichts in der Hand", () => {
    const carrying = (...slots: SlotStack[]) => ({ ...start, fighter: start.fighter && { ...start.fighter, equipment: { ...start.fighter.equipment, melee: "boat-hook" } }, inventory: { counts: {}, slots } });
    const known = filledWith(stack("driftwood", 20), stack("pickaxe", 1), stack("boat-hook", 1));
    const does = (each: SlotStack) => wouldStore(content, carrying(each), known);
    expect([stack("driftwood", 2), { ...stack("driftwood", 2), isStarred: true }, stack("limestone", 2), stack("pickaxe", 1), stack("boat-hook", 1)].map(does)).toEqual([true, false, false, false, false]);
  });
});

describe("Mehrmals craften", () => {
  const ladder = { id: "l", station: "anywhere" as const, cost: [{ item: "driftwood", count: 1 }], result: { item: "ladder", count: 2 } };
  const carrying = (...own: (SlotStack | null)[]) => {
    const slots = [...own, ...crammed(own.length)];
    return { ...start, inventory: { counts: Object.fromEntries(slots.flatMap((each) => (each ? [[each.item, each.count]] : []))), slots } };
  };
  it("geht nur so oft, wie die Leitern hineinpassen", () => {
    expect(timesFitting(content, carrying(stack("driftwood", 20), null), ladder, 20)).toBe(10);
  });
  it("macht Platz, was dabei verbraucht ist", () => {
    expect(timesFitting(content, carrying(stack("driftwood", 11), null), ladder, 11)).toBe(11);
  });
});
