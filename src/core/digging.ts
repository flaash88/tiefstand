import {
  STEP_SECONDS,
  type FixtureDef,
  type GameContent,
  type GameState,
  type InputFrame,
  type PlayerId,
  type PlayerState,
  type TileDef,
  type TilePos,
} from "../contracts";
import { gather, holdsBundle } from "./bundles";
import { EPSILON, firstTile, lastTile, stickDirection } from "./geometry";
import { bestTool, payItems } from "./inventory";
import { occupiesTile, spawnPoint } from "./objects";
import { holdsPlaced } from "./placed";
import { holdsStranded, isContested } from "./stranded";
import { canReachTo } from "./sight";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { changeTiles } from "./water";
import type { World } from "./world";
import { isReserved, mayChange } from "./zones";

/** Näher an einem Angreifenden lässt sich nichts setzen, siehe SPIELBUCH.md, Abschnitt 7. */
const CONTESTED = 3;

interface Aim {
  readonly column: number;
  readonly headRow: number;
  readonly footRow: number;
  /** Blickrichtung, 1 oder -1. */
  readonly forward: number;
  /** Stick: -1 nach oben, 1 nach unten, 0 geradeaus. */
  readonly vertical: number;
  /** Stick schräg: seitlicher Versatz beim Zielen nach oben oder unten. */
  readonly lean: number;
  readonly reach: number;
}

function aimOf(content: GameContent, player: PlayerState, reach = content.tuning.player.reach): Aim {
  const { height } = content.tuning.player;
  const { lastInput } = player.control;
  return {
    column: Math.floor(player.position.x),
    headRow: firstTile(player.position.y - height),
    footRow: lastTile(player.position.y),
    forward: player.facing === "right" ? 1 : -1,
    vertical: stickDirection(lastInput.moveY),
    lean: stickDirection(lastInput.moveX),
    reach: Math.floor(reach),
  };
}

/** Ganze Zahlen von `from` bis `to`, auch abwärts. */
function rowsBetween(from: number, to: number): number[] {
  const direction = to >= from ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + index * direction);
}

/** Das Feld unter dem freien Zielpunkt, soweit die Figur hinkommt. `undefined`, wenn die Logik selbst zielen soll. */
function aimedTile(content: GameContent, world: World, player: PlayerState, tiles: number): TilePos | null | undefined {
  const { aim } = player.control.lastInput;
  if (!aim) return undefined;
  const at = { x: Math.floor(aim.x), y: Math.floor(aim.y) };
  const { column, headRow, footRow, reach } = aimOf(content, player, tiles);
  const isNear = Math.abs(at.x - column) <= reach && at.y >= headRow - reach && at.y <= footRow + reach;
  return isNear && world.isInside(at.x, at.y) && canReachTo(world, player, at, content.tuning.player) ? at : null;
}

interface MineTarget {
  readonly at: TilePos;
  /** Das nimmt man nur mit einem neuen Druck, nie im Vorbeiarbeiten. */
  readonly needsPress: boolean;
}

/** Das nächste abbaubare Feld in Zielrichtung. Fels dazwischen versperrt den Weg. */
function mineTarget(content: GameContent, state: GameState, world: World, player: PlayerState): MineTarget | null {
  const { column, headRow, footRow, forward, vertical, lean, reach } = aimOf(content, player);
  const carriesObject = ({ x, y }: TilePos) =>
    holdsPlaced(state, { x, y: y - 1 }) ||
    content.map.objects.some((object) => object.x === x && object.y === y - 1 && occupiesTile(state, object));
  const isLadder = ({ x, y }: TilePos) => world.isClimbable(x, y);
  // Leitern aus der Karte sind fest. Ohne sie wäre mancher Ort nicht mehr zu erreichen.
  const isFixed = (at: TilePos) => isLadder(at) && world.originalAt(at.x, at.y) === world.tileAt(at.x, at.y);
  const isMineable = (at: TilePos) => {
    const def = world.defAt(at.x, at.y);
    if (!def?.mining || at.y >= world.saltY || carriesObject(at) || isFixed(at)) return false;
    // Mit dem Boden geht auch der Bewuchs, also darf er ebenfalls nicht geschützt sein.
    return [{ at, def }, ...growthOn(world, at)].every((loosened) => mayChange(content.map, loosened.at, loosened.def.id));
  };
  const aimed = aimedTile(content, world, player, content.tuning.player.reach);
  if (aimed !== undefined) return aimed && isMineable(aimed) ? { at: aimed, needsPress: isLadder(aimed) } : null;

  // Jeder Strahl ist eine Reihe von Feldern, die nächsten zuerst.
  const distances = rowsBetween(1, reach);
  const rays: TilePos[][] =
    vertical === 0
      ? rowsBetween(headRow, footRow).map((y) => distances.map((d) => ({ x: column + forward * d, y })))
      : [distances.map((d) => ({ x: column + lean, y: vertical < 0 ? headRow - d : footRow + d }))];

  const reached: TilePos[] = [];
  const closed = new Set<number>();
  for (let d = 0; d < reach; d++) {
    for (const [index, ray] of rays.entries()) {
      const at = ray[d];
      if (!at || closed.has(index)) continue;
      if (isMineable(at)) reached.push(at);
      if (world.isSolid(at.x, at.y)) closed.add(index);
    }
  }
  const own = rowsBetween(headRow, footRow).map((y) => ({ x: column, y })).filter(isMineable);
  const work = [...reached, ...own].find((at) => !isLadder(at));
  if (work) return { at: work, needsPress: false };

  // Vorne ist nichts: dann der Boden, zuerst der unter der Mitte. Leitern zuletzt, die eigene ganz am Schluss.
  const { x } = player.position;
  const halfWidth = content.tuning.player.width / 2;
  const ground = vertical === 0 ? [column, firstTile(x - halfWidth), lastTile(x + halfWidth)].map((at) => ({ x: at, y: footRow + 1 })) : [];
  const rest = [...ground.filter((at) => isMineable(at) && !isLadder(at)), ...reached, ...own][0];
  return rest ? { at: rest, needsPress: true } : null;
}

/** Wo das gewählte Bauteil landen würde. */
export function buildTarget(content: GameContent, state: GameState, world: World, player: PlayerState): TilePos | null {
  const item = content.items.find(({ id }) => id === player.selectedPlaceable);
  const tile = placedTile(content, player);
  if (!tile && item?.kind !== "fixture") return null;
  const isSolid = tile?.solid ?? false;
  const { width, height, reach: usualReach, buildReach = usualReach } = content.tuning.player;
  const { column, headRow, footRow, forward, vertical, lean, reach } = aimOf(content, player, buildReach);

  // Auch der Rückkehrpunkt bleibt frei, sonst wacht jemand mitten in einer Planke auf.
  const keepFree = [spawnPoint(content.map), ...state.players.filter(({ presence }) => presence !== "gone").map(({ position }) => position)];
  const isKeptFree = ({ x, y }: TilePos) =>
    keepFree.some(
      (position) =>
        x + 1 > position.x - width / 2 + EPSILON &&
        x < position.x + width / 2 - EPSILON &&
        y + 1 > position.y - height + EPSILON &&
        y < position.y - EPSILON,
    );
  const isFree = (at: TilePos) =>
    world.isInside(at.x, at.y) &&
    world.tileAt(at.x, at.y) === null &&
    at.y < world.saltY &&
    // Ein Ding mit eigenem Zustand braucht festen Boden und trockene Füße. Eine Kachel braucht nur einen Nachbarn.
    (tile ? mayChange(content.map, at, tile.id) : world.isSolid(at.x, at.y + 1) && !world.isWet(at.x, at.y) && !isReserved(content.map, at)) &&
    !holdsPlaced(state, at) &&
    !isContested(state, at, CONTESTED) &&
    [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx = 0, dy = 0]) => world.tileAt(at.x + dx, at.y + dy) !== null) &&
    !content.map.objects.some((object) => object.x === at.x && object.y === at.y && occupiesTile(state, object)) &&
    !(isSolid && (isKeptFree(at) || holdsBundle(state, at) || holdsStranded(content, state, at))) &&
    canReachTo(world, player, at, content.tuning.player);
  const aimed = aimedTile(content, world, player, buildReach);
  if (aimed !== undefined) return aimed && isFree(aimed) ? aimed : null;

  // Festes braucht Platz neben der Figur, Leitern dürfen direkt daneben oder am eigenen Platz stehen.
  const edge = player.position.x + (forward * width) / 2;
  const front = isSolid ? (forward > 0 ? lastTile(edge) + 1 : firstTile(edge) - 1) : column + forward;
  const own = isSolid ? [] : rowsBetween(footRow, headRow).map((y) => ({ x: column, y }));

  let candidates: TilePos[];
  if (vertical < 0) {
    candidates = [...own, ...rowsBetween(headRow - 1, headRow - reach).map((y) => ({ x: column + lean, y }))];
  } else if (vertical > 0) {
    candidates = rowsBetween(footRow + 1, footRow + reach).map((y) => ({ x: column + lean, y }));
  } else {
    // Erst die Lücke im Boden vor den Füßen schließen, dann davor hochbauen.
    candidates = [...rowsBetween(footRow + 1, headRow).map((y) => ({ x: front, y })), ...own];
  }
  return candidates.find(isFree) ?? null;
}

/** Was `InputFrame.mine` oder `build` gerade treffen würde. */
export function currentTarget(content: GameContent, state: GameState, world: World, player: PlayerState): TilePos | null {
  const { aim, mine: isMining } = player.control.lastInput;
  // Unter einem freien Zielpunkt entscheidet, was dort ist. Sonst zeigt das Ziel, was man in der Hand hat.
  const building = aim ? world.tileAt(Math.floor(aim.x), Math.floor(aim.y)) === null : player.selectedPlaceable !== null && !isMining;
  return building ? buildTarget(content, state, world, player) : (mineTarget(content, state, world, player)?.at ?? null);
}

export function miningProgress(world: World, player: PlayerState): number {
  const { mining } = player.control;
  const seconds = mining && world.defAt(mining.tile.x, mining.tile.y)?.mining?.seconds;
  return mining && seconds ? Math.min(1, mining.seconds / seconds) : 0;
}

/** Halten baut ab. Loslassen oder ein anderes Ziel beginnt von vorn. `isNewPress`: Eben erst gedrückt. */
export function mine(step: Step, id: PlayerId, input: InputFrame, isNewPress: boolean): void {
  const player = findPlayer(step.state, id);
  if (!player || (!input.mine && player.control.mining === null)) return;
  const setMining = (mining: PlayerState["control"]["mining"]) =>
    updatePlayer(step, id, { control: { ...player.control, mining } });

  const world = step.worldOf(step.state);
  const found = input.mine ? mineTarget(step.content, step.state, world, player) : null;
  const before = player.control.mining;
  const same = found !== null && before?.tile.x === found.at.x && before.tile.y === found.at.y;
  const target = found && (same || isNewPress || !found.needsPress) ? found.at : null;
  const tile = target && world.defAt(target.x, target.y);
  if (!target || !tile?.mining || bestTool(step.content, player.inventory, "miningPower") < tile.mining.power) {
    setMining(null);
    return;
  }

  const seconds = (same ? (before?.seconds ?? 0) : 0) + STEP_SECONDS;
  if (seconds + EPSILON < tile.mining.seconds) {
    setMining({ tile: target, seconds });
    return;
  }

  setMining(null);
  const loosened = [{ at: target, def: tile }, ...growthOn(world, target)];
  changeTiles(step, loosened.map(({ at }) => ({ ...at, tile: null, day: step.state.clock.day })));
  for (const { at, def } of loosened) {
    emit(step, "tileMined", { player: id, ...at, tile: def.id });
    for (const drop of def.mining?.drops ?? []) {
      gather(step, id, drop);
      emit(step, "itemCollected", { player: id, ...drop, source: "mined" });
    }
  }
}

/** Bewuchs verliert mit seinem Boden den Halt, auch wenn er mehrere Felder hoch steht. */
function growthOn(world: World, ground: TilePos): { at: TilePos; def: TileDef }[] {
  const growth: { at: TilePos; def: TileDef }[] = [];
  for (let y = ground.y - 1; ; y--) {
    const def = world.defAt(ground.x, y);
    if (!def?.growth) return growth;
    growth.push({ at: { x: ground.x, y }, def });
  }
}

/** Setzt das gewählte Bauteil auf das Zielfeld. */
export function build(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  const item = player?.selectedPlaceable;
  if (!player || !item) return;
  const world = step.worldOf(step.state);
  const target = buildTarget(step.content, step.state, world, player);
  const def = step.content.items.find((candidate) => candidate.id === item);
  if (target && def?.kind === "fixture") return setUp(step, player, def, target);
  const tile = placedTile(step.content, player);
  const inventory = payItems(player.inventory, [{ item, count: 1 }]);
  if (!target || !tile || !inventory) return;

  changeTiles(step, [{ ...target, tile: tile.id, day: step.state.clock.day }]);
  updatePlayer(step, id, { inventory, selectedPlaceable: inventory.counts[item] === undefined ? null : item });
  emit(step, "tileBuilt", { player: id, ...target, tile: tile.id });
}

/** Stellt etwas mit eigenem Zustand auf. Am eigenen Rastplatz wacht man auch auf, ohne sich erst hinzusetzen. */
function setUp(step: Step, player: PlayerState, { id: item, sets }: FixtureDef, at: TilePos): void {
  const paid = payItems(player.inventory, [{ item, count: 1 }]);
  // Pumpe und Lager kommen mit ihren eigenen Aufgaben.
  if (!paid || sets !== "restPlace") return;
  const id = `${sets}-${player.id}-${step.state.tick}`;
  step.state = { ...step.state, placed: [...(step.state.placed ?? []), { id, kind: sets, item, ...at, isUpgraded: false }] };
  updatePlayer(step, player.id, { inventory: paid, restPlace: id, selectedPlaceable: paid.counts[item] === undefined ? null : item });
  emit(step, "fixtureBuilt", { player: player.id, ...at, placed: id, item });
}

function placedTile(content: GameContent, player: PlayerState): TileDef | undefined {
  const item = content.items.find(({ id }) => id === player.selectedPlaceable);
  return item?.kind === "placeable" ? content.tiles.find(({ id }) => id === item.places) : undefined;
}
