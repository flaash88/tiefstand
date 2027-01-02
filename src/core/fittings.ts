import type { BuiltTile, GameContent, GameState, MapObject, PlayerId, PlayerState, TileDef, TilePos, TuningFile, Vec2 } from "../contracts";
import { nearbyBench, type NearbyBench } from "./benches";
import { builderOf } from "./bossArena";
import { holdsLoose } from "./falling";
import { EPSILON } from "./geometry";
import { aimedObject, gapTo, middleDistance, nearestObject } from "./objects";
import { reachesPlaced } from "./placed";
import { nearbyRestPlace } from "./resting";
import { canReachTo } from "./sight";
import { emit, findPlayer, type Step } from "./step";
import { nearbyStorage, type NearbyStorage } from "./storage";
import { holdsStranded } from "./stranded";
import { isStepAimed } from "./tiltSteps";
import { changeTiles } from "./water";
import type { World } from "./world";

/** Steht dieses Feld auf einem anderen, das zu ihm gehört? Dann ist das untere gemeint. */
export function baseOf(world: World, { x, y }: TilePos): TilePos {
  const tile = world.tileAt(x, y);
  return tile !== null && world.defAt(x, y + 1)?.carries === tile ? { x, y: y + 1 } : { x, y };
}

/** Diese Kachel an diesem Platz, dazu die obere Hälfte, wenn sie eine hat. */
export const partsOf = ({ id, carries }: TileDef, { x, y }: TilePos): BuiltTile[] => [
  { x, y, tile: id },
  ...(carries === undefined ? [] : [{ x, y: y - 1, tile: carries }]),
];

/** Ragt eine Figur, deren Füße hier stehen, in dieses Feld? */
export const reachesInto = ({ x, y }: Vec2, at: TilePos, { width, height }: TuningFile["player"]): boolean =>
  at.x + 1 > x - width / 2 + EPSILON && at.x < x + width / 2 - EPSILON && at.y + 1 > y - height + EPSILON && at.y < y - EPSILON;

/** Steht hier jemand, der noch mitspielt? */
export const holdsPlayer = ({ tuning }: GameContent, { players }: GameState, at: TilePos): boolean =>
  players.some(({ presence, position }) => presence !== "gone" && reachesInto(position, at, tuning.player));

export interface NearbyFitting {
  readonly tile: BuiltTile;
  readonly isAimed: boolean;
  /** Abstand zur Mitte der Figur, damit sich zeigt, ob ein Ding näher ist. */
  readonly distance: number;
}

/**
 * Was `interact` umstellen würde: worauf man zeigt, sonst das nächste. Mit der Maus dreht sich ein Wegzeichen nur, wenn man darauf
 * zeigt, sonst böte jedes auf dem Weg seine Taste an. Türen gehen immer auf.
 */
export function nearbyFitting(content: GameContent, world: World, player: PlayerState): NearbyFitting | null {
  const { player: tuning } = content.tuning;
  const { position, control } = player;
  const { aim } = control.lastInput;
  const pointed = aim ? { x: Math.floor(aim.x), y: Math.floor(aim.y) } : null;
  let nearest: NearbyFitting | null = null;
  for (let y = Math.floor(position.y - tuning.height - tuning.reach); y <= position.y + tuning.reach; y++) {
    for (let x = Math.floor(position.x - tuning.width / 2 - tuning.reach); x <= position.x + tuning.width / 2 + tuning.reach; x++) {
      const def = world.defAt(x, y);
      if (def?.turnsTo === undefined) continue;
      const isAimed = pointed?.x === x && pointed.y === y;
      const isDoor = def.holdsWater ?? def.solid;
      if ((pointed && !isAimed && !isDoor) || gapTo(player, { x, y }, tuning) > tuning.reach || !canReachTo(world, player, { x, y }, tuning)) continue;
      const distance = middleDistance(player, { x, y }, tuning);
      if (nearest && (nearest.isAimed || (!isAimed && nearest.distance <= distance))) continue;
      const base = baseOf(world, { x, y });
      nearest = { tile: { ...base, tile: world.tileAt(base.x, base.y) ?? def.id }, isAimed, distance };
    }
  }
  return nearest;
}

export interface Usable {
  readonly object: MapObject | null;
  readonly fitting: NearbyFitting | null;
  readonly storage: NearbyStorage | null;
  readonly bench: NearbyBench | null;
}

/** Was `interact` gerade benutzt, höchstens eines davon: worauf man zeigt, sonst was am nächsten ist. */
export function nearbyUsable(content: GameContent, state: GameState, world: World, player: PlayerState): Usable {
  const aimed = aimedObject(content, state, world, player);
  const object = aimed ?? nearestObject(content, state, world, player);
  const fitting = nearbyFitting(content, world, player);
  const storage = nearbyStorage(content, state, world, player);
  const bench = nearbyBench(content, state, world, player);
  const none: Usable = { object: null, fitting: null, storage: null, bench: null };
  if (aimed) return { ...none, object: aimed };
  if (storage?.isAimed) return { ...none, storage };
  if (bench?.isAimed) return { ...none, bench };
  if (fitting?.isAimed) return { ...none, fitting };
  // Rastplatz und gekippter Steg kommen dran, wenn sonst nichts zu benutzen ist.
  const place = nearbyRestPlace(content, state, world, player);
  const aim = player.control.lastInput.aim ?? null;
  if (aim && place && Math.floor(aim.x) === place.x && Math.floor(aim.y) === place.y) return none;
  if (isStepAimed(content, state, player)) return none;
  const far = Infinity;
  const [toObject, toFitting, toStorage, toBench] = [object ? middleDistance(player, object, content.tuning.player) : far, fitting?.distance ?? far, storage?.distance ?? far, bench?.distance ?? far];
  const nearest = Math.min(toObject, toFitting, toStorage, toBench);
  if (nearest === far) return none;
  if (toFitting === nearest && toObject !== nearest) return { ...none, fitting };
  const isObject = toObject === nearest;
  if (isObject && object?.kind !== "prop") return { ...none, object };
  // Aufheben geht vor Ansehen: Danach ist es weg, ansehen kann man weiter.
  const pickup = isObject ? nearestObject(content, state, world, player, "pickup") : null;
  if (pickup) return { ...none, object: pickup };
  // Ein Rastplatz gleich neben der Truhe oder etwas zum Ansehen soll erreichbar bleiben, auch ohne Maus.
  if (place && middleDistance(player, place, content.tuning.player) < nearest) return none;
  if (isObject) return { ...none, object };
  return toStorage === nearest ? { ...none, storage } : { ...none, bench };
}

/** Öffnet, schließt oder dreht. Zu geht eine Tür nur, wenn nichts darin steht. */
export function turnFitting(step: Step, id: PlayerId, { x, y, tile }: BuiltTile): void {
  if (!findPlayer(step.state, id)) return;
  const defOf = (name: string | undefined) => step.content.tiles.find((def) => def.id === name);
  const next = defOf(defOf(tile)?.turnsTo);
  if (!next) return;
  const parts = partsOf(next, { x, y });
  const isTaken = (at: TilePos) => holdsPlayer(step.content, step.state, at) || holdsStranded(step.content, step.state, at) || holdsLoose(step.state, at) || reachesPlaced(step.state, at);
  if (parts.some((part) => defOf(part.tile)?.solid && isTaken(part))) {
    emit(step, "tileTurnBlocked", { player: id, x, y, tile });
    return;
  }
  const { day } = step.state.clock;
  changeTiles(step, parts.map((part) => ({ ...part, day, ...builderOf(step, part, id) })));
  emit(step, "tileTurned", { player: id, x, y, from: tile, to: next.id });
}
