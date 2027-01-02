import { describe, expect, it } from "vitest";
import type { GameContent, GameState, ItemDef, ItemId, MapObject, PlayerState, SlotStack, StorageState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { testContent, testItems, testMap } from "./testContent";
import { testGame } from "./testGame";

const extra: readonly ItemDef[] = [
  { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} },
  { id: "coat", kind: "clothing", slot: "chest", protectionPercent: 8, effect: {} },
  { id: "key", kind: "material", isImportant: true },
  { id: "sack", kind: "bag", slots: 6 },
  { id: "chest", kind: "fixture", sets: "storage" },
];
const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 5, height: 3 };
const withBag = (slots: number, storageSlots = 3, objects: readonly MapObject[] = [harbor]): GameContent => {
  const base = testContent(testMap(["............", "............", "............", "############"], { x: 2, y: 2 }, 100, objects), { items: [...testItems, ...extra] });
  return { ...base, tuning: { ...base.tuning, bag: { slots, storageSlots, stacks: { material: 5, placeable: 5 } } } };
};
const s = (item: ItemId, count: number, more: Partial<SlotStack> = {}): SlotStack => ({ item, count, ...more });

/** Ein Stand, wie er vorher war, und was das Laden daraus macht. */
function reload(content: GameContent, change: Partial<PlayerState>, world: Partial<GameState> = {}): GameState {
  const { state } = testGame(content, ["solo"]);
  const before = state();
  const result = readSave(writeSave({ ...before, ...world, players: before.players.map((player) => ({ ...player, ...change })) }, ""), content);
  if ("problem" in result) throw new Error(result.problem);
  return result.state;
}
const chests = (state: GameState) => (state.placed ?? []).filter((thing): thing is StorageState => thing.kind === "storage");
function everything(state: GameState): Record<ItemId, number> {
  const sums: Record<ItemId, number> = {};
  for (const { inventory } of [...state.players, ...chests(state)]) for (const [item, count] of Object.entries(inventory.counts)) sums[item] = (sums[item] ?? 0) + count;
  for (const { stack } of state.drops ?? []) sums[stack.item] = (sums[stack.item] ?? 0) + stack.count;
  return sums;
}

describe("Ein Stand aus der Zeit vor den Fächern", () => {
  const counts = { chalk: 23, ore: 7, ladder: 6, pickaxe: 1, tank: 1, bottle: 1, jacket: 1, coat: 1, key: 2 };

  it("trägt weiter, was vorher von selbst am Platz war, und behält Werkzeug in der Tasche", () => {
    const state = reload(withBag(5), { inventory: { counts } });
    const [player] = state.players;
    expect(player?.worn).toEqual({ air: "tank", chest: "coat" });
    expect(player?.inventory.aside).toEqual(expect.arrayContaining([s("tank", 1), s("coat", 1), s("key", 2)]));
    expect(player?.inventory.slots).toEqual([s("pickaxe", 1), s("bottle", 1), s("jacket", 1), s("ladder", 5), s("ladder", 1)]);
  });

  it("stellt das Übrige in Truhen in den Hafen, und nichts fehlt", () => {
    const state = reload(withBag(5), { inventory: { counts } });
    expect(everything(state)).toEqual(counts);
    expect(chests(state)).toHaveLength(3);
    const places = chests(state).map(({ x, y }) => `${x},${y}`);
    expect(new Set(places).size).toBe(3);
    for (const { x, y, inventory } of chests(state)) {
      expect([x >= 0 && x < 5, y, inventory.slots?.length]).toEqual([true, 2, 3]);
    }
  });

  it("achtet darauf, was man selbst abgelegt oder gewählt hat", () => {
    const [player] = reload(withBag(9), { inventory: { counts: { jacket: 1, coat: 1, tank: 1 } }, worn: { chest: "jacket", air: null } }).players;
    expect(player?.worn).toEqual({ chest: "jacket" });
    expect(player?.inventory.slots?.filter(Boolean)).toEqual([s("tank", 1), s("coat", 1)]);
  });

  it("legt es am Hafen hin, wenn dort keine Truhe Platz hat", () => {
    const state = reload(withBag(1, 3, []), { inventory: { counts: { chalk: 9 } } });
    expect(everything(state)).toEqual({ chalk: 9 });
    expect([chests(state), state.drops?.length]).toEqual([[], 1]);
  });

  it("füllt die Truhen, die schon dort stehen, wenn für keine neue Platz ist", () => {
    const shelf = (x: number): StorageState => ({ id: `t${x}`, kind: "storage", item: "chest", x, y: 2, inventory: { counts: {}, slots: [null, null, null] } });
    const state = reload(withBag(2, 3, [{ ...harbor, width: 2 }]), { inventory: { counts: { chalk: 32 } } }, { placed: [shelf(0), shelf(1)] });
    expect([chests(state).length, everything(state), state.drops ?? []]).toEqual([2, { chalk: 32 }, []]);
  });

  it("lehnt Mengen ab, die niemand gesammelt haben kann, statt beim Laden hängen zu bleiben", () => {
    const content = withBag(1, 3, []);
    const before = testGame(content, ["solo"]).state();
    const state = { ...before, players: before.players.map((player) => ({ ...player, inventory: { counts: { chalk: 1_000_001 } } })) };
    expect(readSave(writeSave(state, ""), content)).toEqual({ problem: "damaged" });
  });

  it("legt Gleiches zusammen hin, damit auch sehr viel davon schnell geladen ist", () => {
    const state = reload(withBag(1, 3, []), { inventory: { counts: { chalk: 100_005, ore: 7 } } });
    expect(everything(state)).toEqual({ chalk: 100_005, ore: 7 });
    expect(state.drops).toHaveLength(2);
  });

  it("lässt eine volle alte Truhe voll, sie bekommt dafür mehr Fächer", () => {
    const old: StorageState = { id: "t", kind: "storage", item: "chest", x: 4, y: 2, inventory: { counts: { chalk: 18, key: 1, ore: 1 } } };
    const state = reload(withBag(5), { inventory: { counts: {} } }, { placed: [old] });
    expect(chests(state)[0]?.inventory).toMatchObject({ counts: { chalk: 18, ore: 1 }, aside: [] });
    expect(chests(state)[0]?.inventory.slots).toHaveLength(5);
    // Was wichtig geworden ist, kommt zur Figur.
    expect(state.players[0]?.inventory).toMatchObject({ counts: { key: 1 }, aside: [s("key", 1)] });
  });

  it("läuft danach weiter, und beim zweiten Laden ändert sich nichts mehr", () => {
    const content = withBag(5);
    const once = reload(content, { inventory: { counts } });
    const twice = readSave(writeSave(once, ""), content);
    expect("state" in twice && twice.state).toEqual(once);
  });
});

describe("Was beim Laden in den Hafen kam", () => {
  const counts = { chalk: 23, pickaxe: 1 };
  /** Lässt den geladenen Stand weiterlaufen und hört zu. */
  const play = (content: GameContent, state: GameState) => {
    const g = testGame(content, ["solo"]);
    g.patch(state);
    g.step();
    g.step();
    return g;
  };

  it("meldet der erste Schritt danach, genau einmal", () => {
    const content = withBag(3);
    const state = reload(content, { inventory: { counts } });
    const [chest] = chests(state);
    const g = play(content, state);
    expect(chests(state)).toHaveLength(1);
    expect(g.heard("itemsKept")).toEqual([{ storages: [chest?.id], drops: [], items: [{ item: "chalk", count: 13 }] }]);
    expect(g.state().kept).toBeUndefined();
  });

  it("geht auch nicht verloren, wenn der Stand vorher noch einmal gespeichert und geladen wird", () => {
    const content = withBag(3);
    const state = reload(content, { inventory: { counts } });
    const again = readSave(writeSave(state, ""), content);
    expect(again).toMatchObject({ state: { kept: state.kept } });
    expect(state.kept?.items).toEqual([{ item: "chalk", count: 13 }]);
  });

  it("nennt auch, was in eine alte Truhe kam oder am Boden liegt", () => {
    const shelf: StorageState = { id: "t", kind: "storage", item: "chest", x: 0, y: 2, inventory: { counts: {}, slots: [null, null, null] } };
    const state = reload(withBag(1, 3, [{ ...harbor, width: 1 }]), { inventory: { counts } }, { placed: [shelf] });
    expect(state.kept).toEqual({ storages: ["t"], drops: state.drops?.map(({ id }) => id), items: [{ item: "chalk", count: 23 }] });
    expect(state.drops).toHaveLength(1);
  });

  it("sagt nichts, wenn alles in die Tasche passt", () => {
    const content = withBag(9);
    const state = reload(content, { inventory: { counts } });
    expect(state.kept).toBeUndefined();
    expect(play(content, state).heard("itemsKept")).toEqual([]);
  });

  it("vergisst dabei Dinge, die es nicht mehr gibt", () => {
    const state = reload(withBag(9), {}, { kept: { storages: ["t"], drops: [], items: [s("gone", 2)] } });
    expect(state.kept).toBeUndefined();
  });
});

describe("Wenn sich die Inhalte ändern", () => {
  const slots = [s("chalk", 5, { isStarred: true }), null, s("ladder", 5), s("jacket", 1, { piece: { isFine: true } }), s("ore", 2)];
  const inventory = { counts: { chalk: 5, ladder: 5, jacket: 1, ore: 2 }, slots, aside: [] };

  it("bleibt jedes Ding in seinem Fach, solange es passt", () => {
    expect(reload(withBag(5), { inventory, worn: {} }).players[0]?.inventory).toEqual(inventory);
    expect(reload(withBag(7), { inventory, worn: {} }).players[0]?.inventory.slots).toEqual([...slots, null, null]);
  });

  it("rückt zusammen, wenn die Tasche kleiner oder ein Stapel niedriger wird, und der Rest steht im Hafen", () => {
    const state = reload(withBag(3), { inventory, worn: {} });
    expect(state.players[0]?.inventory.slots).toEqual([slots[0], s("jacket", 1, { piece: { isFine: true } }), s("ladder", 5)]);
    expect(everything(state)).toEqual(inventory.counts);
    const low = withBag(5);
    const lower = reload({ ...low, tuning: { ...low.tuning, bag: { slots: 5, storageSlots: 3, stacks: { material: 2, placeable: 5 } } } }, { inventory, worn: {} });
    expect(everything(lower)).toEqual(inventory.counts);
  });

  it("vergisst eine Tasche, die es nicht mehr gibt, aber nicht, was darin war", () => {
    const six = { counts: { chalk: 30 }, slots: Array.from({ length: 6 }, () => s("chalk", 5)), aside: [] };
    expect(reload(withBag(4), { inventory: six, bag: "sack" }).players[0]?.inventory.slots).toHaveLength(6);
    const content = withBag(4);
    const state = reload({ ...content, items: content.items.filter(({ id }) => id !== "sack") }, { inventory: six, bag: "sack" });
    expect(state.players[0]?.bag).toBeUndefined();
    expect([state.players[0]?.inventory.slots?.length, everything(state)]).toEqual([4, { chalk: 30 }]);
  });

  it("holt Getragenes zurück in die Tasche, dessen Platz es nicht mehr gibt", () => {
    const content = withBag(4);
    const items = content.items.map((item) => (item.id === "jacket" ? ({ ...item, slot: "head" } as ItemDef) : item));
    const state = reload({ ...content, items }, { inventory: { counts: { jacket: 1 }, slots: [null, null, null, null], aside: [s("jacket", 1)] }, worn: { chest: "jacket" } });
    expect(state.players[0]).toMatchObject({ worn: {}, inventory: { counts: { jacket: 1 }, slots: [s("jacket", 1), null, null, null], aside: [] } });
  });
});
