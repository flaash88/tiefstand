import {
  STEP_SECONDS,
  type BundleState,
  type DifficultyTuning,
  type GameContent,
  type GameState,
  type InventoryState,
  type ItemStack,
  type PlayerId,
  type PlayerState,
  type TilePos,
  type TuningFile,
} from "../contracts";
import { arenaAt } from "./bossState";
import { firstTile, lastTile } from "./geometry";
import { addItems, payItems } from "./inventory";
import { spawnPoint } from "./objects";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import type { World } from "./world";

/** Kantenlänge in Feldern. */
const SIZE = 0.6;
/** So tief hängt es im Wasser, wenn es an der Oberfläche treibt. */
const DRAFT = SIZE / 2;
/** Felder pro Sekunde. Langsam genug, dass man es fallen sieht. */
const FALL_SPEED = 6;
/** So schnell trägt die Salzschicht es wieder hinauf. */
const RISE_SPEED = 1.5;
/** So nah muss die Figur seiner Mitte kommen. Kleiner als ein halbes Feld, sonst griffe man durch Wände. */
const TOUCH = 0.4;

const NOTHING: InventoryState = { counts: {} };

/** Legt einen Fund ins Inventar. Material kann bei einer Ohnmacht liegen bleiben, bis man damit an einem sicheren Ort war. */
export function gather(step: Step, id: PlayerId, stack: ItemStack): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const isMaterial = step.content.items.some((item) => item.id === stack.item && item.kind === "material");
  updatePlayer(step, id, {
    inventory: addItems(player.inventory, stack),
    ...(isMaterial && { gathered: addItems(player.gathered ?? NOTHING, stack) }),
  });
}

/**
 * Was sich nach dem Bezahlen an der Figur ändert, oder null, wenn etwas fehlt. Frisch Gefundenes geht zuerst weg, so bleibt
 * alles von vorher sicher.
 */
export function useUp(player: PlayerState, cost: readonly ItemStack[]): Pick<PlayerState, "inventory" | "gathered"> | null {
  const inventory = payItems(player.inventory, cost);
  if (!inventory) return null;
  const { gathered } = player;
  if (!gathered) return { inventory };
  const fresh = cost.map(({ item, count }) => ({ item, count: Math.min(count, gathered.counts[item] ?? 0) }));
  return { inventory, gathered: payItems(gathered, fresh.filter(({ count }) => count > 0)) ?? NOTHING };
}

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
    .map(([item, count]) => ({ item, count: Math.min(count, player.inventory.counts[item] ?? 0) }))
    .filter(({ count }) => count > 0);
  const inventory = payItems(player.inventory, items);
  if (!inventory || items.length === 0) return;

  // In einer Boss-Arena soll niemand für seine Sachen noch einmal hineinmüssen.
  const arena = arenaAt(step.content, step.state, { x: player.position.x, y: player.position.y - 0.01 });
  const { x, y } = arena ? { x: arena.outside.x, y: arena.outside.y + 1 } : player.position;
  // Mitten im Feld, damit es nirgends in einer Wand steckt. Je Figur entsteht höchstens eines pro Schritt.
  const bundle: BundleState = { id: `${id}-${step.state.tick}`, owner: id, position: { x: Math.floor(x) + 0.5, y }, items };
  updatePlayer(step, id, { inventory, gathered: NOTHING });
  step.state = { ...step.state, bundles: [...(step.state.bundles ?? []), bundle] };
  emit(step, "bundleDropped", { player: id, bundle: bundle.id, position: bundle.position, items });
}

/** Lässt alle Bündel fallen und gibt sie dem Ersten, der sie berührt. */
export function advanceBundles(step: Step): void {
  const { bundles } = step.state;
  if (!bundles || bundles.length === 0) return;
  const world = step.worldOf(step.state);
  const { surfaceY } = step.state.water;
  const sunk = bundles.map((bundle) => sink(bundle, world, surfaceY));
  const left = sunk.filter((bundle) => !collect(step, bundle));
  // Liegt alles still, bleibt der Zustand derselbe.
  if (left.length < bundles.length || sunk.some((bundle, i) => bundle !== bundles[i])) step.state = { ...step.state, bundles: left };
}

function sink(bundle: BundleState, world: World, surfaceY: number): BundleState {
  const { x, y } = bundle.position;
  if (world.isUnderWater(x, y - DRAFT)) {
    const depth = y - DRAFT - world.saltY;
    const isUnderRoof = world.isSolid(Math.floor(x), firstTile(y - SIZE) - 1);
    return depth <= 0 || isUnderRoof ? bundle : { ...bundle, position: { x, y: y - Math.min(depth, RISE_SPEED * STEP_SECONDS) } };
  }
  const edge = lastTile(y) + 1;
  let next = y + FALL_SPEED * STEP_SECONDS;
  if (world.isSolid(Math.floor(x), edge)) next = Math.min(next, edge);
  // Auf dem Meer treibt es, statt bei jedem Schritt ein Stück einzutauchen.
  if (y - DRAFT <= surfaceY && next - DRAFT > surfaceY && world.isUnderWater(x, next - DRAFT)) next = surfaceY + DRAFT;
  return next === y ? bundle : { ...bundle, position: { x, y: next } };
}

function collect(step: Step, bundle: BundleState): boolean {
  const { player: tuning } = step.content.tuning;
  const finder = step.state.players.find(
    (player) => player.presence === "here" && !player.blackout && touches(player, bundle, tuning),
  );
  if (!finder) return false;
  for (const stack of bundle.items) gather(step, finder.id, stack);
  emit(step, "bundleCollected", { player: finder.id, bundle: bundle.id, owner: bundle.owner, items: bundle.items });
  return true;
}

function touches({ position }: PlayerState, bundle: BundleState, { width, height }: TuningFile["player"]): boolean {
  const middle = { x: bundle.position.x, y: bundle.position.y - SIZE / 2 };
  const dx = Math.max(0, Math.abs(middle.x - position.x) - width / 2);
  const dy = Math.max(0, middle.y - position.y, position.y - height - middle.y);
  return Math.hypot(dx, dy) <= TOUCH;
}

/** Hier liegt ein Bündel, also darf nichts Festes hin. */
export const holdsBundle = ({ bundles = [] }: GameState, { x, y }: TilePos): boolean =>
  bundles.some(({ position }) => Math.floor(position.x) === x && y >= firstTile(position.y - SIZE) && y <= lastTile(position.y));

/** Passt die Bündel eines alten Stands an die heutige Karte an. Wessen Platz es nicht mehr gibt, das liegt am Hafen. */
export function fitBundles(bundles: readonly BundleState[], world: World, { items, map }: GameContent): BundleState[] {
  const known = new Set(items.map(({ id }) => id));
  const isOpen = ({ x, y }: BundleState["position"]) => world.isInside(Math.floor(x), lastTile(y)) && !world.isSolid(Math.floor(x), lastTile(y));
  return bundles
    .map((bundle) => ({
      ...bundle,
      position: isOpen(bundle.position) ? bundle.position : spawnPoint(map),
      items: bundle.items.filter(({ item }) => known.has(item)),
    }))
    .filter((bundle) => bundle.items.length > 0);
}
