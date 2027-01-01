import type { GameContent, GameState, MapObject, PlayerState, TilePos, TuningFile, Vec2 } from "../contracts";
import { allHold } from "./conditions";
import { canReachTo, type Solid } from "./sight";
import type { World } from "./world";

/** Hier beginnt jeder, und hier wacht man auf, wenn die Luft ausgeht. */
export function spawnPoint(map: GameContent["map"]): PlayerState["position"] {
  const spawns = map.objects.filter((object) => object.kind === "spawn");
  const [spawn] = spawns;
  if (spawn === undefined || spawns.length > 1) {
    throw new Error(`Karte ${map.id}: genau ein Objekt "spawn" nötig, gefunden: ${spawns.length}`);
  }
  return { x: spawn.x + 0.5, y: spawn.y + 1 };
}

/** Ist das Objekt gerade da? Aufgehobenes ist weg, alles andere richtet sich nach `when`. */
export function isPresent(state: GameState, object: MapObject): boolean {
  if (object.kind === "pickup" && !object.forEach && state.progress.collectedPickups.includes(object.id)) return false;
  return allHold(state, object.when, null);
}

/** Ist es für diesen Spieler da? Einen Fund, den er schon hat, sieht nur er nicht mehr. */
export const isPresentFor = (state: GameState, player: PlayerState | undefined, object: MapObject): boolean =>
  isPresent(state, object) && !player?.finds?.includes(object.id);

/**
 * Steht als Ding auf einem Feld, das deshalb frei und dessen Boden stehen bleiben muss. Gilt auch, solange es noch nicht da ist. Nur was
 * jeder für sich findet, sperrt erst dann: Vorher sähe man nicht, warum hier nichts hingeht.
 */
export function occupiesTile(state: GameState, object: MapObject): boolean {
  if (object.kind === "spawn" || object.kind === "harbor" || object.kind === "stranded" || object.kind === "boss") return false;
  if (object.kind === "pickup" && object.forEach) return allHold(state, object.when, null);
  return !(object.kind === "pickup" && state.progress.collectedPickups.includes(object.id));
}

const isUsable = (object: MapObject) =>
  object.kind !== "spawn" && object.kind !== "harbor" && object.kind !== "stranded" && object.kind !== "boss" && (object.kind !== "prop" || object.usable);

/** Abstand zwischen Figur und Feld, 0 bei Berührung. */
export function gapTo({ position: { x, y } }: PlayerState, object: TilePos, { width, height }: TuningFile["player"]): number {
  const dx = Math.max(0, object.x - (x + width / 2), x - width / 2 - (object.x + 1));
  const dy = Math.max(0, object.y - y, y - height - (object.y + 1));
  return Math.hypot(dx, dy);
}

/** Abstand von der Mitte der Figur zur Mitte des Felds. Danach richtet sich, was näher ist. */
export const middleDistance = ({ position }: PlayerState, at: TilePos, { height }: TuningFile["player"]): number =>
  Math.hypot(at.x + 0.5 - position.x, at.y + 0.5 - (position.y - height / 2));

/** Nah genug, und kein Fels dazwischen. */
export const isInReach = ({ tuning }: GameContent, world: Solid, player: PlayerState, object: MapObject) =>
  gapTo(player, object, tuning.player) <= tuning.player.reach && canReachTo(world, player, object, tuning.player);

/** Hat dieser Bauplan noch etwas zu zeigen? */
const isUnread = ({ recipes }: GameContent, { progress }: GameState, { id: plan }: MapObject): boolean =>
  recipes.some(({ id, learnedBy }) => learnedBy?.by === "blueprint" && learnedBy.object === plan && !progress.learned?.includes(id));

const canUse = (content: GameContent, state: GameState, world: World, player: PlayerState, object: MapObject) =>
  isUsable(object) && isInReach(content, world, player, object) && isPresentFor(state, player, object) && (object.kind !== "blueprint" || isUnread(content, state, object));

/** Das benutzbare Objekt unter dem freien Zielpunkt. */
export function aimedObject(content: GameContent, state: GameState, world: World, player: PlayerState): MapObject | null {
  const { aim } = player.control.lastInput;
  if (!aim) return null;
  const at = { x: Math.floor(aim.x), y: Math.floor(aim.y) };
  return (
    content.map.objects.find(
      (object) => object.x === at.x && object.y === at.y && canUse(content, state, world, player, object),
    ) ?? null
  );
}

/** Das nächste benutzbare Objekt, auf Wunsch nur von dieser Art. */
export function nearestObject(content: GameContent, state: GameState, world: World, player: PlayerState, kind?: MapObject["kind"]): MapObject | null {
  return nearestOf(content, player, content.map.objects.filter((object) => (kind === undefined || object.kind === kind) && canUse(content, state, world, player, object)));
}

function nearestOf(content: GameContent, player: PlayerState, objects: readonly MapObject[]): MapObject | null {
  let nearest: MapObject | null = null;
  let best = Infinity;
  for (const object of objects) {
    const distance = middleDistance(player, object, content.tuning.player);
    if (distance < best) [best, nearest] = [distance, object];
  }
  return nearest;
}

export const isInHarbor = (content: GameContent, state: GameState, { position: { x, y } }: PlayerState): boolean =>
  isInHarborAt(content, state, { x, y: y - content.tuning.player.height / 2 });

export function isInHarborAt(content: GameContent, state: GameState, { x, y }: Vec2): boolean {
  return content.map.objects.some(
    (object) =>
      object.kind === "harbor" &&
      x >= object.x &&
      x < object.x + object.width &&
      y >= object.y &&
      y < object.y + object.height &&
      isPresent(state, object),
  );
}
