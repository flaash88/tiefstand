/** Bündel: was nach einer Ohnmacht am Unglücksort liegen bleibt. */
import type { BundleState, DifficultyTuning, GameContent, InventoryState, ItemStack, PlayerId, PlayerState } from "../contracts";
import { isImportant, putInBag } from "./bag";
import { gather, sayFull, useUp } from "./carrying";
import { canPickUp, fitPosition, landingSpot, sink, touches } from "./falling";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import type { World } from "./world";

const NOTHING: InventoryState = { counts: {} };

/** Ab jetzt gehört der Figur alles sicher, was sie bei sich hat. */
export function secure(step: Step, { id, gathered }: PlayerState): void {
  if (gathered && Object.keys(gathered.counts).length > 0) updatePlayer(step, id, { gathered: NOTHING });
}

/** Lässt alles Ungesicherte dort liegen, wo die Figur gerade ist, je nach Schwierigkeit auch nichts oder alles Material. */
export function dropBundle(step: Step, id: PlayerId, loses: DifficultyTuning["loses"] = "gathered"): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  if (loses === "nothing") return secure(step, player);
  const isMaterial = (name: string) => step.content.items.some((item) => item.id === name && item.kind === "material");
  const lost = loses === "materials" ? Object.entries(player.inventory.counts).filter(([item]) => isMaterial(item)) : Object.entries(player.gathered?.counts ?? {});
  const items = lost
    // Wichtiges bleibt immer bei der Figur.
    .filter(([item]) => !isImportant(step.content, item))
    .map(([item, count]) => ({ item, count: Math.min(count, player.inventory.counts[item] ?? 0) }))
    .filter(({ count }) => count > 0);
  const poorer = useUp(player, items);
  if (!poorer || items.length === 0) return;
  // Je Figur entsteht höchstens eines pro Schritt.
  const bundle: BundleState = { id: `${id}-${step.state.tick}`, owner: id, position: landingSpot(step.content, step.state, player.position), items };
  updatePlayer(step, id, { ...poorer, gathered: NOTHING });
  step.state = { ...step.state, bundles: [...(step.state.bundles ?? []), bundle] };
  emit(step, "bundleDropped", { player: id, bundle: bundle.id, position: bundle.position, items });
}

/** Lässt alle Bündel fallen und gibt sie dem Ersten, der sie berührt. */
export function advanceBundles(step: Step): void {
  const { bundles } = step.state;
  if (!bundles || bundles.length === 0) return;
  const world = step.worldOf(step.state);
  const { surfaceY } = step.state.water;
  const left = bundles.flatMap((bundle) => collect(step, sink(bundle, world, surfaceY)) ?? []);
  // Liegt alles still, bleibt der Zustand derselbe.
  if (left.length < bundles.length || left.some((bundle, i) => bundle !== bundles[i])) step.state = { ...step.state, bundles: left };
}

/** Gibt her, was in die Tasche passt, und liefert, was liegen bleibt. */
function collect(step: Step, bundle: BundleState): BundleState | null {
  const { content } = step;
  const near = step.state.players.filter((player) => canPickUp(player) && touches(content, player, bundle));
  for (const finder of near) {
    const taken: ItemStack[] = [];
    const left: ItemStack[] = [];
    for (const { item, count } of bundle.items) {
      const now = findPlayer(step.state, finder.id) ?? finder;
      const over = putInBag(content, now, { item, count }).left;
      if (over > 0) left.push({ item, count: over });
      if (over === count) continue;
      taken.push({ item, count: count - over });
      gather(step, finder.id, { item, count: count - over });
    }
    const [open] = left;
    if (open) sayFull(step, finder.id, open.item);
    if (taken.length === 0) continue;
    emit(step, "bundleCollected", { player: finder.id, bundle: bundle.id, owner: bundle.owner, items: taken, ...(left.length > 0 && { left }) });
    return left.length > 0 ? { ...bundle, items: left } : null;
  }
  return bundle;
}

/** Passt die Bündel eines alten Stands an die heutige Karte an. Wessen Platz es nicht mehr gibt, das liegt am Hafen. */
export function fitBundles(bundles: readonly BundleState[], world: World, content: GameContent): BundleState[] {
  const known = new Set(content.items.map(({ id }) => id));
  return bundles
    .map((bundle) => ({ ...bundle, position: fitPosition(bundle.position, world, content), items: bundle.items.filter(({ item }) => known.has(item)) }))
    .filter((bundle) => bundle.items.length > 0);
}
