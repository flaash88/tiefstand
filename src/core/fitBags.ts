/** Passt Taschen, Truhen und Getragenes eines geladenen Stands an die heutigen Inhalte an. Was nicht mehr hineinpasst, steht am Hafen. */
import type { FixtureDef, GameContent, GameState, InventoryState, ItemId, PlayerState, SlotStack, StorageState, TilePos, WornSlot, WornState } from "../contracts";
import { bagSize, emptyStorage, isImportant, onto, putIn, shelved, stackLimit, storageSize } from "./bag";
import { withBag } from "./carrying";
import { formerlyWorn, slotOf } from "./clothes";
import { composed, unstarred } from "./inventory";
import { isInHarborAt, occupiesTile, spawnPoint } from "./objects";
import { reachesPlaced } from "./placed";
import type { World } from "./world";

interface Fitted {
  readonly player: PlayerState;
  readonly left: readonly SlotStack[];
}

/** `loose`: Das lag bisher woanders und gehört jetzt der ersten Figur. */
export function fitBags(content: GameContent, state: GameState, world: World, loose: readonly SlotStack[]): GameState {
  const isKnown = ({ item, count }: SlotStack) => count > 0 && content.items.some(({ id, kind }) => id === item && kind !== "bag");
  const important: SlotStack[] = [];
  const placed = state.placed?.map((thing) => {
    if (thing.kind !== "storage") return thing;
    const shelf = fitShelf(content, thing.inventory, isKnown);
    important.push(...shelf.important);
    return { ...thing, inventory: shelf.inventory };
  });
  const fitted = state.players.map((player, index) => fitPlayer(content, player, index === 0 ? [...loose, ...important].filter(isKnown) : [], isKnown));
  const next = { ...state, ...(placed && { placed }), players: fitted.map(({ player }) => player) };
  return keepAtHarbor(content, next, world, fitted.flatMap(({ left }) => left));
}

/** Eine Truhe behält alles, auch wenn es mehr Fächer braucht als heute erlaubt. Nur Wichtiges kommt heraus, das gehört zur Figur. */
function fitShelf(content: GameContent, inventory: InventoryState, isKnown: (stack: SlotStack) => boolean) {
  const stacks = (shelved(content, inventory).slots ?? []).map((stack) => (stack && isKnown(stack) ? stack : null));
  const isOut = (stack: SlotStack | null) => stack !== null && isImportant(content, stack.item);
  const { slots, over } = trimmed(content, stacks.map((stack) => (isOut(stack) ? null : stack)), emptyStorage(content).slots?.length ?? 0, Infinity);
  const shelf = over.reduce((chest, stack) => putIn(content, chest, stack, Infinity).inventory, composed({ counts: {} }, slots));
  return { inventory: shelf, important: stacks.filter((stack) => stack !== null && isOut(stack)).map((stack) => stack as SlotStack) };
}

/** Bringt Fächer auf heutige Zahl und Höhe. `over`: Das braucht einen neuen Platz. */
function trimmed(content: GameContent, slots: readonly (SlotStack | null)[], size: number, most: number) {
  const over: SlotStack[] = [];
  const kept = slots.map((stack, index) => {
    if (!stack) return null;
    if (index >= most) {
      over.push(stack);
      return null;
    }
    const limit = stackLimit(content, stack.item);
    if (stack.count <= limit) return stack;
    over.push({ ...stack, count: stack.count - limit });
    return { ...stack, count: limit };
  });
  const last = kept.findLastIndex((stack) => stack !== null);
  const length = Math.min(most, Math.max(size, last + 1));
  return { slots: Array.from({ length }, (_, index) => kept[index] ?? null), over };
}

function fitPlayer(content: GameContent, before: PlayerState, more: readonly SlotStack[], isKnown: (stack: SlotStack) => boolean): Fitted {
  const { bag, worn: _, ...rest } = before;
  const hasBag = bag !== undefined && content.items.some(({ id, kind }) => id === bag && kind === "bag");
  const player: PlayerState = { ...rest, ...(hasBag && { bag }) };
  const size = bagSize(content, player);
  const isOld = !before.inventory.slots;
  // Vor den Fächern trug die Figur von selbst das Beste. Das behält sie an.
  const wanted = isOld ? formerlyWorn(content, before) : (before.worn ?? {});
  // Zuerst, was man in die Hand nimmt: Reicht der Platz nicht, kommt Material in die Truhe und nicht der Haken.
  const all = isOld ? (shelved(content, before.inventory, 0).slots ?? []) : (before.inventory.slots ?? []);
  const aside: SlotStack[] = [];
  const open: SlotStack[] = [];
  const worn: Partial<Record<WornSlot, ItemId>> = {};
  const beside = [...(isOld ? [] : (before.inventory.aside ?? [])), ...more].filter(isKnown);
  const slots = all.map((stack) => (stack && isKnown(stack) ? stack : null));

  const putOn = (from: readonly (SlotStack | null)[]) =>
    from.map((stack) => {
      const slot = stack && slotOf(content.items.find(({ id }) => id === stack.item));
      if (!stack || !slot || wanted[slot] !== stack.item || worn[slot]) return stack;
      worn[slot] = stack.item;
      aside.push({ ...unstarred(stack), count: 1 });
      return stack.count > 1 ? { ...stack, count: stack.count - 1 } : null;
    });
  const dressed = putOn(beside);
  // Nur in alten Ständen liegt das Getragene noch bei den anderen Dingen.
  const packed = isOld ? putOn(slots) : slots;
  for (const stack of dressed) if (stack) (isImportant(content, stack.item) ? aside : open).push(stack);
  const inSlots = packed.map((stack) => {
    if (!stack || !isImportant(content, stack.item)) return stack;
    aside.push(stack);
    return null;
  });
  const { slots: kept, over } = trimmed(content, isOld ? [] : inSlots, size === Infinity ? 0 : size, size);
  const left: SlotStack[] = [];
  let inventory = aside.reduce((sum, stack) => composed(sum, kept, onto(sum.aside ?? [], stack)), composed({ counts: before.inventory.counts }, kept));
  for (const stack of [...(isOld ? inSlots : []), ...over, ...open]) {
    if (!stack) continue;
    const result = putIn(content, inventory, stack, size);
    inventory = result.inventory;
    if (result.left > 0) left.push({ ...stack, count: result.left });
  }
  const fitted: PlayerState = { ...player, inventory, ...((before.worn || Object.keys(worn).length > 0) && { worn: worn as WornState }) };
  return { player: left.length > 0 ? withBag(fitted, inventory) : fitted, left };
}

/** Stellt so viele Truhen an den Hafen, wie es braucht. Gibt es keinen Platz dafür, liegt es dort, wo man aufwacht. */
function keepAtHarbor(content: GameContent, before: GameState, world: World, left: readonly SlotStack[]): GameState {
  const def = content.items.find((item): item is FixtureDef => item.kind === "fixture" && item.sets === "storage");
  let state = before;
  let open = left;
  while (open.length > 0) {
    const at = def && harborTile(content, state, world);
    if (!at) {
      const filled = fillChests(content, state, open);
      return layAtSpawn(content, filled.state, filled.left);
    }
    let inventory = emptyStorage(content);
    const size = inventory.slots?.length || Infinity;
    const rest: SlotStack[] = [];
    for (const stack of open) {
      const put = putIn(content, inventory, unstarred(stack), size);
      inventory = put.inventory;
      if (put.left > 0) rest.push({ ...stack, count: put.left });
    }
    const chest: StorageState = { id: unusedId(`kept-${state.tick}`, state.placed ?? []), kind: "storage", item: def.id, ...at, inventory };
    state = { ...state, placed: [...(state.placed ?? []), chest] };
    open = rest;
  }
  return state;
}

/** Ist für keine neue Truhe Platz, kommt es in die, die schon im Hafen stehen. */
function fillChests(content: GameContent, state: GameState, open: readonly SlotStack[]): { readonly state: GameState; readonly left: readonly SlotStack[] } {
  let left = open;
  const placed = (state.placed ?? []).map((thing) => {
    if (thing.kind !== "storage" || left.length === 0 || !isInHarborAt(content, state, { x: thing.x + 0.5, y: thing.y + 0.5 })) return thing;
    const size = storageSize(content, thing.inventory);
    let { inventory } = thing;
    left = left.flatMap((stack) => {
      const put = putIn(content, inventory, unstarred(stack), size);
      inventory = put.inventory;
      return put.left > 0 ? [{ ...stack, count: put.left }] : [];
    });
    return { ...thing, inventory };
  });
  return { state: { ...state, placed }, left };
}

function unusedId(name: string, others: readonly { readonly id: string }[]): string {
  let number = 0;
  while (others.some(({ id }) => id === `${name}-${number}`)) number++;
  return `${name}-${number}`;
}

/** Ein freies Feld auf festem Boden im Hafen, so nah wie möglich an der Stelle, an der man aufwacht. */
function harborTile(content: GameContent, state: GameState, world: World): TilePos | null {
  const spawn = spawnPoint(content.map);
  const tiles: TilePos[] = [];
  for (const harbor of content.map.objects) {
    if (harbor.kind !== "harbor") continue;
    for (let y = harbor.y; y < harbor.y + harbor.height; y++) for (let x = harbor.x; x < harbor.x + harbor.width; x++) tiles.push({ x, y });
  }
  const isFree = ({ x, y }: TilePos) =>
    isInHarborAt(content, state, { x: x + 0.5, y: y + 0.5 }) &&
    world.isInside(x, y) &&
    world.tileAt(x, y) === null &&
    world.isSolid(x, y + 1) &&
    !reachesPlaced(state, { x, y }) &&
    !content.map.objects.some((object) => object.x === x && object.y === y && occupiesTile(state, object));
  // Bett und Werkbank sind breiter als ihr Feld. Dazwischen steht eine Truhe nur, wenn sonst nirgends Platz ist.
  const neighbors = ({ x, y }: TilePos) =>
    [x - 1, x + 1].filter((side) => content.map.objects.some((object) => object.y === y && object.x === side && occupiesTile(state, object))).length;
  const distance = (at: TilePos) => Math.abs(at.x + 0.5 - spawn.x) + 3 * Math.abs(at.y + 1 - spawn.y) + 1000 * neighbors(at);
  return tiles.filter(isFree).toSorted((a, b) => distance(a) - distance(b))[0] ?? null;
}

function layAtSpawn(content: GameContent, state: GameState, left: readonly SlotStack[]): GameState {
  let drops = state.drops ?? [];
  // Gleiches zusammen, wie jeder Haufen in der Welt.
  for (const stack of left.reduce<readonly SlotStack[]>(onto, [])) drops = [...drops, { id: unusedId(`kept-${state.tick}`, drops), position: spawnPoint(content.map), stack }];
  return { ...state, drops };
}
