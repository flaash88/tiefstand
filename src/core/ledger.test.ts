import { describe, expect, it } from "vitest";
import { WORN_SLOTS, type GameCommand, type GameContent, type GameState, type InputFrame, type ItemDef, type ItemId, type ItemPlace, type ItemStack, type ItemTarget, type PlayerState, type RecipeDef, type SlotStack, type StorageState } from "../contracts";
import { bagSize, stackLimit } from "./bag";
import { readSave, writeSave } from "./saves";
import { fightContent } from "./testCombat";
import { testRecipes } from "./testContent";
import { testGame } from "./testGame";

/** Kein Ding geht verloren, keines verdoppelt sich: Gezählt wird nach jedem Schritt alles, was es in der Welt gibt. */

const extra: readonly ItemDef[] = [
  { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} },
  { id: "coat", kind: "clothing", slot: "chest", protectionPercent: 8, effect: {} },
  { id: "boots", kind: "clothing", slot: "feet", protectionPercent: 2, effect: {} },
  { id: "key", kind: "material", isImportant: true },
  { id: "sack", kind: "bag", slots: 8 },
  { id: "rack", kind: "bag", slots: 10 },
  { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.2 },
];
/** Links ein Hafen aus lauter Kreide und Erz, rechts tiefes Wasser, in dem die Luft schnell ausgeht. */
const ROWS = [
  "....................",
  "....................",
  "....................",
  "kokokkkk............",
  "kkkkkkkk............",
  "kokkokkk............",
  "########kk..........",
  "########kkkk........",
  "####################",
];
const base = fightContent(ROWS, { x: 3, y: 2 }, [{ id: "h", kind: "harbor", x: 0, y: 0, width: 7, height: 3 }], 3);
const items = [...base.items, ...extra];
const made = (item: ItemId, cost: readonly ItemStack[], count = 1): RecipeDef => ({ id: item, station: "anywhere", cost, result: { item, count } });
const world: GameContent = {
  ...base,
  items,
  recipes: [...testRecipes, made("sack", [{ item: "ore", count: 1 }]), made("rack", [{ item: "ore", count: 2 }]), made("coat", [{ item: "chalk", count: 2 }]), made("chest", [{ item: "chalk", count: 1 }]), made("key", [{ item: "ore", count: 1 }]), made("hook", [{ item: "chalk", count: 1 }])],
  tuning: { ...base.tuning, air: { ...base.tuning.air, baseSeconds: 1.5 }, bag: { slots: 6, storageSlots: 4, stacks: { material: 4, placeable: 4, fixture: 2, food: 3 } } },
};

type Totals = Map<string, number>;
const keyOf = ({ item, piece }: SlotStack) => `${item}${piece?.upgrades ? `+${piece.upgrades}` : ""}${piece?.isFine ? "*" : ""}`;
function add(totals: Totals, key: string, count: number) {
  const sum = (totals.get(key) ?? 0) + count;
  if (sum === 0) totals.delete(key);
  else totals.set(key, sum);
}
const inside = ({ slots = [], aside = [] }: PlayerState["inventory"]) => [...slots, ...aside].filter((stack) => stack !== null);

function totalsOf(state: GameState): Totals {
  const totals: Totals = new Map();
  const shelves = (state.placed ?? []).flatMap((thing) => (thing.kind === "storage" ? [thing] : []));
  const stacks: readonly SlotStack[] = [
    ...state.players.flatMap(({ inventory }) => inside(inventory)),
    ...shelves.flatMap(({ inventory }) => inside(inventory)),
    ...(state.drops ?? []).map(({ stack }) => stack),
    ...(state.bundles ?? []).flatMap((bundle) => bundle.items),
    ...(state.placed ?? []).map(({ item }) => ({ item, count: 1 })),
  ];
  for (const stack of stacks) add(totals, keyOf(stack), stack.count);
  return totals;
}

/** Was an diesem Zustand nicht stimmen kann, ohne dass die Summe es merkt. */
function flawsOf(content: GameContent, state: GameState): string[] {
  const flaws: string[] = [];
  const check = (isFine: boolean, flaw: string) => {
    if (!isFine) flaws.push(flaw);
  };
  const checkCounts = (name: string, { inventory }: { readonly inventory: PlayerState["inventory"] }) => {
    const sums: Record<ItemId, number> = {};
    for (const { item, count } of inside(inventory)) sums[item] = (sums[item] ?? 0) + count;
    check(Object.keys({ ...sums, ...inventory.counts }).every((item) => sums[item] === inventory.counts[item]), `${name}: counts passt nicht zu den Fächern`);
    check(inside(inventory).every(({ count }) => Number.isInteger(count) && count > 0), `${name}: leerer Stapel`);
    check((inventory.slots ?? []).every((stack) => !stack || stack.count <= stackLimit(content, stack.item)), `${name}: Stapel zu hoch`);
  };
  for (const player of state.players) {
    const { id, inventory, worn = {}, fighter, selectedPlaceable, gathered } = player;
    checkCounts(id, player);
    check(inventory.slots?.length === bagSize(content, player), `${id}: ${inventory.slots?.length} Fächer`);
    const wearing = Object.values(worn).filter((item) => item !== null);
    const important = new Set(content.items.filter((item) => item.isImportant).map((item) => item.id));
    const aside = inventory.aside ?? [];
    check(wearing.every((item) => aside.filter((stack) => stack.item === item).length === 1), `${id}: trägt, was nicht da ist`);
    check(aside.every(({ item }) => important.has(item) || wearing.includes(item)), `${id}: etwas braucht keinen Platz und müsste`);
    check((inventory.slots ?? []).every((stack) => !stack || !important.has(stack.item)), `${id}: Wichtiges im Fach`);
    check(Object.values(fighter?.equipment ?? {}).every((item) => item === null || (inventory.counts[item] ?? 0) > 0), `${id}: hält, was sie nicht hat`);
    check(selectedPlaceable === null || (inventory.counts[selectedPlaceable] ?? 0) > 0, `${id}: baut, was sie nicht hat`);
    check(Object.entries(gathered?.counts ?? {}).every(([item, count]) => count <= (inventory.counts[item] ?? 0)), `${id}: mehr Frisches als überhaupt`);
  }
  for (const thing of state.placed ?? []) if (thing.kind === "storage") checkCounts(thing.id, thing);
  for (const list of [state.drops ?? [], state.placed ?? [], state.bundles ?? []]) check(new Set(list.map(({ id }) => id)).size === list.length, "Kennung doppelt");
  const loose = [...(state.drops ?? []).map(({ stack }) => stack), ...(state.bundles ?? []).flatMap((bundle) => bundle.items)];
  check(loose.every(({ item }) => !content.items.find(({ id }) => id === item)?.isImportant), "Wichtiges liegt herum");
  return flaws;
}

/** Zufall aus einem Startwert, damit ein Fehler wiederkommt. */
function dice(seed: number) {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return ((state ^ (state >>> 15)) >>> 0) / 2 ** 32;
  };
  const below = (count: number) => Math.floor(next() * count);
  return { next, below, oneOf: <T>(options: readonly T[]): T => options[below(options.length)] as T };
}
type Dice = ReturnType<typeof dice>;

/** Meistens sinnvoll, manchmal Unsinn: falsches Ding, falsche Menge, ein Fach oder eine Truhe, die es nicht gibt. */
function randomCommand({ below, next, oneOf }: Dice, content: GameContent, state: GameState, player: PlayerState): GameCommand {
  const shelves = (state.placed ?? []).filter((thing): thing is StorageState => thing.kind === "storage");
  const storage = oneOf(shelves.length > 0 && next() < 0.95 ? shelves.map(({ id }) => id) : ["fehlt"]);
  const place = (): ItemPlace => {
    const kind = next();
    if (kind < 0.55) return { at: "bag", slot: below(10) };
    return kind < 0.85 ? { at: "storage", storage, slot: below(5) } : { at: "worn", slot: oneOf(WORN_SLOTS) };
  };
  const target = (): ItemTarget => oneOf<ItemTarget>([{ at: "bag" }, { at: "storage", storage }, { at: "worn" }]);
  const seen = (from: ItemPlace): SlotStack | null => {
    if (from.at === "bag") return player.inventory.slots?.[from.slot] ?? null;
    if (from.at === "storage") return shelves.find(({ id }) => id === from.storage)?.inventory.slots?.[from.slot] ?? null;
    const item = player.worn?.[from.slot];
    return item ? { item, count: 1 } : null;
  };
  const anyItem = () => oneOf(content.items).id;
  let from = place();
  for (let tries = 0; tries < 6 && !seen(from); tries++) from = place();
  const there = seen(from);
  const item = there && next() < 0.97 ? there.item : anyItem();
  const count = there && next() < 0.95 ? oneOf([there.count, 1, Math.ceil(there.count / 2)]) : oneOf([0, -1, 0.5, 99]);
  return oneOf<() => GameCommand>([
    () => ({ type: "moveItem", from, to: place(), item, count }),
    () => ({ type: "moveItem", from, to: place(), item, count }),
    () => ({ type: "moveItem", from, to: place(), item, count }),
    () => ({ type: "sendItem", from, to: target(), item, count }),
    () => ({ type: "sendItem", from, to: target(), item, count }),
    () => ({ type: "dropItem", from, item, count }),
    () => ({ type: "sortItems", in: oneOf<Exclude<ItemTarget, { at: "worn" }>>([{ at: "bag" }, { at: "storage", storage }]) }),
    () => ({ type: "starItem", slot: below(7), item, isStarred: next() < 0.7 }),
    () => ({ type: "storeItem", storage, item, count }),
    () => ({ type: "takeItem", storage, item: shelves.find(({ id }) => id === storage)?.inventory.slots?.[below(4)]?.item ?? anyItem(), count: 1 + below(6) }),
    () => ({ type: "storeMatching", storage }),
    () => ({ type: "wear", item }),
    () => ({ type: "takeOff", slot: oneOf(WORN_SLOTS) }),
    () => ({ type: "equip", item }),
    () => ({ type: "takeInHand", hand: oneOf(["tool", "tool", "melee", "ranged"]) }),
    () => ({ type: "selectPlaceable", item: oneOf(["chest", "ladder", "plank"]) }),
    () => ({ type: "craft", recipe: oneOf(content.recipes).id }),
    () => ({ type: "craft", recipe: oneOf(content.recipes).id }),
  ])();
}

/** Alles Material dabei, als hätte sie es eben erst gefunden. Das verliert sie bei einer Ohnmacht. */
const materialsOf = ({ items: known }: GameContent, { inventory: { counts } }: PlayerState) =>
  Object.fromEntries(Object.entries(counts).filter(([item]) => known.some(({ id, kind }) => id === item && kind === "material")));

function randomInput({ next, oneOf }: Dice, { position }: PlayerState): Partial<InputFrame> {
  const aim = { x: position.x + next() * 4 - 2, y: position.y + next() * 3 - 1.8 };
  return { moveX: oneOf([-1, 0, 0, 0, 1]), moveY: oneOf([-1, 0, 0, 1]), jump: next() < 0.1, aim, ...oneOf([{ mine: true }, { mine: true }, { build: true }, {}]) };
}

/** Lässt so viele Befehle auf die Welt los und rechnet nach jedem Schritt nach. */
function play(seed: number, ids: readonly string[], commands: number, content = world) {
  const random = dice(seed);
  const g = testGame(content, ids);
  const pieces = [{ upgrades: 1 }, { isFine: true }, undefined, undefined] as const;
  for (const id of ids) g.give(id, { pickaxe: 1, hook: 1, chalk: 6, ladder: 3, jacket: 1, boots: 1, bottle: 1, chest: 2, soup: 2 });
  g.step();
  // Ein paar besondere Stücke, damit auch sie ihren Weg finden müssen.
  for (const id of ids) {
    const { inventory } = g.player(id);
    g.patchPlayer(id, { inventory: { ...inventory, slots: inventory.slots?.map((stack) => (stack && ["hook", "jacket", "pickaxe"].includes(stack.item) ? { ...stack, ...(random.next() < 0.8 && { piece: random.oneOf(pieces) ?? {} }) } : stack)) ?? [] } });
    // Mit mehr, als hineinpasst, fängt niemand an.
    const room = bagSize(content, g.player(id));
    const packed = g.player(id).inventory.slots?.slice(0, room) ?? [];
    const counts: Record<ItemId, number> = {};
    for (const stack of packed) if (stack) counts[stack.item] = (counts[stack.item] ?? 0) + stack.count;
    g.patchPlayer(id, { inventory: { counts, slots: packed, aside: [] } });
  }

  const chest = (id: string, x: number): StorageState => ({ id, kind: "storage", item: "chest", x, y: 2, inventory: { counts: { chalk: 3, coat: 1 } } });
  g.patch({ placed: [chest("links", 2), chest("rechts", 4)] });
  g.step();

  const totals = totalsOf(g.state());
  let heard = 0;
  const flaws: string[] = [];
  const done = new Map<string, number>();
  const note = (name: string) => done.set(name, (done.get(name) ?? 0) + 1);
  const settle = (what: string) => {
    for (const { name, payload } of g.events().slice(heard)) {
      note(name);
      if (name === "itemCollected") add(totals, payload.item, payload.count);
      // Was nicht hineinpasst, ist auch gefunden. Nur eine abgebaute Truhe gab es vorher schon.
      else if (name === "itemDropped" && payload.noSpace && payload.item !== "chest") add(totals, payload.item, payload.count);
      else if (name === "itemCrafted") {
        // Zahlen kann man auch mit besonderen Stücken, hier kostet aber alles nur Material.
        for (const { item, count } of content.recipes.find(({ id }) => id === payload.recipe)?.cost ?? []) add(totals, item, -count);
        if (content.items.find(({ id }) => id === payload.result.item)?.kind !== "bag") add(totals, payload.result.item, payload.result.count);
      } else if (name === "tileBuilt") add(totals, content.items.find((item) => item.kind === "placeable" && item.places === payload.tile)?.id ?? payload.tile, -1);
    }
    heard = g.events().length;
    const now = totalsOf(g.state());
    for (const key of new Set([...totals.keys(), ...now.keys()])) {
      if (totals.get(key) !== now.get(key)) flaws.push(`${what}: ${key} sollte ${totals.get(key) ?? 0} sein und ist ${now.get(key) ?? 0}`);
    }
    flaws.push(...flawsOf(content, g.state()).map((flaw) => `${what}: ${flaw}`));
  };
  settle("Anfang");

  for (let i = 0; i < commands && flaws.length === 0; i++) {
    // Ab und zu an einen anderen Ort: meistens zu den Truhen, manchmal tief ins Wasser.
    if (i % 10 === 0) {
      for (const id of ids) {
        const isDeep = random.next() < 0.35;
        g.patchPlayer(id, { position: isDeep ? { x: 15.5, y: 7 } : { x: 3.5, y: 3 }, velocity: { x: 0, y: 0 }, ...(isDeep && { airSeconds: 0.5, gathered: { counts: materialsOf(content, g.player(id)) } }) });
      }
    }
    const list = ids.map((id) => ({ player: id, command: randomCommand(random, content, g.state(), g.player(id)) }));
    // Zu zweit wollen manchmal beide im selben Schritt dasselbe.
    if (list[0] && list[1] && random.next() < 0.3) list[1] = { ...list[1], command: list[0].command };
    const input = Object.fromEntries(ids.map((id) => [id, randomInput(random, g.player(id))]));
    g.step(input, list);
    settle(`${i}, ${JSON.stringify(list.map(({ command }) => command))}`);
    for (let more = random.below(random.next() < 0.3 ? 45 : 6); more > 0 && flaws.length === 0; more--) {
      g.step(input);
      settle(`${i}, danach`);
    }
    if (i % 50 === 49) {
      const text = writeSave(g.state(), "");
      const again = ids.length === 1 ? readSave(text, content) : { state: (JSON.parse(text) as { state: GameState }).state };
      if ("problem" in again) flaws.push(`${i}: lädt nicht, ${again.problem}`);
      else g.patch(again.state);
      settle(`${i}, geladen`);
    }
  }
  return { flaws, done, g };
}

describe("Tausend zufällige Befehle", () => {
  /** Wäre davon nichts geschehen, hätte der Test nichts geprüft. */
  const MUST = ["itemMoved", "itemDropped", "dropCollected", "itemsStored", "itemsTaken", "itemsSorted", "itemCrafted", "itemCollected", "tileBuilt", "fixtureBuilt", "bagFull", "bundleDropped", "bundleCollected", "commandRejected"];

  it.each([
    { mode: "allein, auch nach dem Laden", ids: ["solo"], seeds: [1, 2, 3, 4] },
    { mode: "zu zweit", ids: ["a", "b"], seeds: [5, 6, 7] },
  ])("$mode: Nichts fehlt, und nichts ist doppelt", ({ ids, seeds }) => {
    const games = seeds.map((seed) => play(seed, ids, 1000));
    expect(games.flatMap(({ flaws }) => flaws)).toEqual([]);
    const sums = MUST.map((name) => [name, games.reduce((sum, { done }) => sum + (done.get(name) ?? 0), 0)] as const);
    expect(sums.filter(([, count]) => count === 0)).toEqual([]);
  }, 20_000);
});
