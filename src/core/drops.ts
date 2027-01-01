/** Was einzeln in der Welt liegt: weggeworfen, oder es war kein Platz dafür. Verschwinden tut es nie. */
import type { DropState, GameContent, GameState, PlayerState } from "../contracts";
import { putInBag } from "./bag";
import { gather, sayFull } from "./carrying";
import { canPickUp, fitPosition, sink, touches } from "./falling";
import { isSameKind } from "./inventory";
import { emit, findPlayer, type Step } from "./step";
import type { World } from "./world";

/** Lässt alles fallen und gibt es dem Ersten, der es berührt und Platz hat. */
export function advanceDrops(step: Step): void {
  const before = step.state.drops;
  if (!before || before.length === 0) return;
  const world = step.worldOf(step.state);
  const { surfaceY } = step.state.water;
  const left = heaped(before.map((drop) => released(step, sink(drop, world, surfaceY)))).flatMap((drop) => collect(step, drop) ?? []);
  // Liegt alles still, bleibt der Zustand derselbe.
  if (left.length !== before.length || left.some((drop, i) => drop !== before[i])) step.state = { ...step.state, drops: left };
}

/** Wer es hingelegt hat, war inzwischen einmal weg und darf es wieder aufheben. */
function released(step: Step, drop: DropState): DropState {
  const { leftBy, ...free } = drop;
  const owner = leftBy === undefined ? undefined : findPlayer(step.state, leftBy);
  return leftBy === undefined || (owner && owner.presence !== "gone" && touches(step.content, owner, drop)) ? drop : free;
}

/** Gleiches am selben Platz wird ein Haufen. Sonst lägen nach einer Stunde Graben mit voller Tasche Hunderte einzeln da. */
function heaped(drops: readonly DropState[]): readonly DropState[] {
  const heaps: DropState[] = [];
  for (const drop of drops) {
    const index = heaps.findIndex(({ position, stack, leftBy }) => position.x === drop.position.x && position.y === drop.position.y && leftBy === drop.leftBy && isSameKind(stack, drop.stack));
    const heap = heaps[index];
    if (heap) heaps[index] = { ...heap, stack: { ...heap.stack, count: heap.stack.count + drop.stack.count } };
    else heaps.push(drop);
  }
  return heaps.length === drops.length ? drops : heaps;
}

const roomFor = (content: GameContent, player: PlayerState, { stack }: DropState) => stack.count - putInBag(content, player, stack).left;

/** Liefert, was liegen bleibt. */
function collect(step: Step, drop: DropState): DropState | null {
  const { content } = step;
  const near = step.state.players.filter((player) => canPickUp(player) && player.id !== drop.leftBy && touches(content, player, drop));
  const finder = near.find((player) => roomFor(content, player, drop) > 0);
  if (!finder) {
    for (const { id } of near) sayFull(step, id, drop.stack.item);
    return drop;
  }
  const count = roomFor(content, finder, drop);
  const left = drop.stack.count - count;
  gather(step, finder.id, { ...drop.stack, count });
  emit(step, "dropCollected", { player: finder.id, item: drop.stack.item, count, drop: drop.id, left });
  return left > 0 ? { ...drop, stack: { ...drop.stack, count: left } } : null;
}

/** Passt an die heutigen Inhalte an, was in einem alten Stand herumliegt. Wo jetzt Fels ist, liegt es am Hafen. */
export function fitDrops(drops: NonNullable<GameState["drops"]>, world: World, content: GameContent): readonly DropState[] {
  const known = new Set(content.items.map(({ id }) => id));
  return drops.filter(({ stack }) => known.has(stack.item)).map((drop) => ({ ...drop, position: fitPosition(drop.position, world, content) }));
}

