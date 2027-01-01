import type { GameContent, InventoryState, ItemId, ItemStack, PieceState, SlotStack } from "../contracts";

/** Nur Mengen, ohne Fächer: für `gathered` und alles, was bloß zusammenzählt. */
type Tally = Pick<InventoryState, "counts">;

export const countOf = ({ counts }: Tally, item: ItemId): number => counts[item] ?? 0;
export const hasItems = (inventory: Tally, { item, count }: ItemStack): boolean => countOf(inventory, item) >= count;

/** Zählt dazu. Fächer kennt es nicht, in Taschen und Truhen legt `putIn`. */
export const addItems = (tally: Tally, { item, count }: ItemStack): Tally => ({ counts: { ...tally.counts, [item]: countOf(tally, item) + count } });

/** Zählt ab, höchstens bis 0. */
export function lessItems(tally: Tally, { item, count }: ItemStack): Tally {
  const { [item]: had = 0, ...others } = tally.counts;
  return { counts: had > count ? { ...tally.counts, [item]: had - count } : others };
}

/** Ein gewöhnliches Stück ist dasselbe, ob `piece` fehlt oder nichts Besonderes sagt. */
export const isSamePiece = (a: PieceState | undefined, b: PieceState | undefined): boolean =>
  (a?.upgrades ?? 0) === (b?.upgrades ?? 0) && (a?.isFine ?? false) === (b?.isFine ?? false);

export const isSameKind = (a: SlotStack, b: SlotStack): boolean => a.item === b.item && isSamePiece(a.piece, b.piece);

/** Ohne Stern. Der schützt nur, solange etwas in einem Fach der eigenen Tasche liegt. */
export function unstarred({ item, count, piece }: SlotStack): SlotStack {
  return { item, count, ...(piece && { piece }) };
}

/** Wie besonders ein Stück ist: am öftesten verbessert zuerst, bei Gleichstand das gut gelungene. */
export const worthOf = ({ upgrades = 0, isFine = false }: PieceState = {}): number => upgrades * 2 + Number(isFine);

/** Dasselbe, nur mehr oder weniger davon. `null`, wenn nichts bleibt. */
export const resized = (stack: SlotStack, count: number): SlotStack | null => (count > 0 ? { ...stack, count } : null);

/** Setzt Tasche oder Truhe neu zusammen. Die Reihenfolge in `counts` bleibt, Neues kommt hinten dazu. */
export function composed(before: Tally, slots: readonly (SlotStack | null)[], aside: readonly SlotStack[] = []): InventoryState {
  const sums = new Map<ItemId, number>(Object.keys(before.counts).map((item) => [item, 0]));
  for (const stack of [...slots, ...aside]) if (stack) sums.set(stack.item, (sums.get(stack.item) ?? 0) + stack.count);
  return { counts: Object.fromEntries([...sums].filter(([, count]) => count > 0)), slots, aside };
}

/** Woher etwas kommt: ein Fach oder ein Eintrag in `aside`. */
export interface Source {
  readonly from: "slots" | "aside";
  readonly index: number;
}

const rankOf = ({ piece, isStarred }: SlotStack) => (isStarred ? 2 : isSamePiece(piece, undefined) ? 0 : 1);

/**
 * Wo davon etwas liegt, in der Folge, in der es weggeht: zuerst gewöhnliche Stücke, dann besondere, zuletzt, was einen Stern hat. Erst
 * danach, was keinen Platz braucht, also auch Getragenes. Innerhalb davon von hinten, so bleiben vordere Stapel voll.
 */
export function sourcesOf({ slots = [], aside = [] }: InventoryState, item: ItemId): readonly Source[] {
  const inSlots = slots.flatMap((stack, index) => (stack && stack.item === item ? [{ index, rank: rankOf(stack) }] : [])).toSorted((a, b) => a.rank - b.rank || b.index - a.index);
  const beside = aside.flatMap((stack, index) => (stack.item === item ? [index] : [])).toReversed();
  return [...inSlots.map(({ index }) => ({ from: "slots", index }) as const), ...beside.map((index) => ({ from: "aside", index }) as const)];
}

export const stackAt = ({ slots, aside }: InventoryState, { from, index }: Source): SlotStack | null => (from === "slots" ? slots : aside)?.[index] ?? null;

/** Nimmt genau dort so viel weg. */
export function lift(inventory: InventoryState, source: Source, count: number): InventoryState {
  const stack = stackAt(inventory, source);
  if (!stack || count <= 0) return inventory;
  const { slots = [], aside = [] } = inventory;
  const rest = resized(stack, stack.count - count);
  if (source.from === "slots") return composed(inventory, slots.with(source.index, rest), aside);
  return composed(inventory, slots, aside.flatMap((other, index) => (index === source.index ? (rest ?? []) : other)));
}

/** Nimmt heraus, in der Folge von `sourcesOf`. `null`, wenn zu wenig da ist. */
export function takeOut(inventory: InventoryState, { item, count }: ItemStack): InventoryState | null {
  if (countOf(inventory, item) < count) return null;
  let left = inventory;
  let open = count;
  for (const source of sourcesOf(inventory, item)) {
    const part = Math.min(open, stackAt(left, source)?.count ?? 0);
    left = lift(left, source, part);
    open -= part;
  }
  return left;
}

/** Das beste Stück davon. Das gilt als das, was man in der Hand hat. */
export function bestPiece({ slots = [], aside = [] }: InventoryState, item: ItemId): PieceState | undefined {
  return [...slots, ...aside].flatMap((stack) => (stack && stack.item === item ? [stack.piece] : [])).toSorted((a, b) => worthOf(b) - worthOf(a))[0];
}

/** Bester Wert unter den Werkzeugen, die jemand besitzt. */
export function bestTool(content: GameContent, inventory: InventoryState, value: "miningPower"): number {
  let best = 0;
  for (const item of content.items) {
    if (item.kind === "tool" && countOf(inventory, item.id) > 0) best = Math.max(best, item[value] ?? 0);
  }
  return best;
}
