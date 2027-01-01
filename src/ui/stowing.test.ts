import { describe, expect, it } from "vitest";
import type { ItemDef, ItemPlace, SlotStack } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadWorld } from "../engine/content";
import { accepts, halfOf, keyOf, nearStorages, sending, sentTo, stackIn, wornPlace } from "./stowing";
import { ownPlayer } from "./views";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const bag = (slot: number): ItemPlace => ({ at: "bag", slot });
const chest = (slot: number): ItemPlace => ({ at: "storage", storage: "t", slot });
const load = (item: string, count = 1, from = bag(0)) => ({ item, count, from });
const stack = (item: string, count: number): SlotStack => ({ item, count });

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
    expect(nearStorages({ placed: [at("nah", 1), at("fern", 40)] }, start, content.tuning.player).map(({ id }) => id)).toEqual(["nah"]);
  });
});
