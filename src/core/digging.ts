import {
  STEP_SECONDS,
  type BuildPreview,
  type BuildProblem,
  type FixtureDef,
  type GameContent,
  type GameState,
  type InputFrame,
  type PlacedState,
  type PlayerId,
  type PlayerState,
  type TileDef,
  type TilePos,
  type TiltDef,
} from "../contracts";
import { stationAt } from "./benches";
import { builderOf } from "./bossArena";
import { isBossContested } from "./bossState";
import { emptyStorage } from "./bag";
import { find, give, lessFresh, useUp, withBag } from "./carrying";
import { holdsLoose } from "./falling";
import { baseOf, holdsPlayer, partsOf, reachesInto } from "./fittings";
import { EPSILON, firstTile, lastTile, stickDirection } from "./geometry";
import { bestTool, lift, sourcesOf, stackAt, worthOf } from "./inventory";
import { occupiesTile, spawnPoint } from "./objects";
import { miningSpeedOf } from "./pieces";
import { benchOf, holdsPlaced, placedAt, reachesPlaced, spread, standingOn, takingSeconds } from "./placed";
import { holdsStranded, isContested } from "./stranded";
import { holdsTiltStep, tiltStepsOf } from "./ramps";
import { canReachTo } from "./sight";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { stoneAt, stoneBefore } from "./lureStones";
import { stepProblem, stepTo } from "./tiltSteps";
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

function isNear(content: GameContent, player: PlayerState, at: TilePos, tiles: number): boolean {
  const { column, headRow, footRow, reach } = aimOf(content, player, tiles);
  return Math.abs(at.x - column) <= reach && at.y >= headRow - reach && at.y <= footRow + reach;
}

/** Das Feld unter dem freien Zielpunkt, soweit die Figur hinkommt. `undefined`, wenn die Logik selbst zielen soll. */
function aimedTile(content: GameContent, world: World, player: PlayerState, tiles: number): TilePos | null | undefined {
  const { aim } = player.control.lastInput;
  if (!aim) return undefined;
  const at = { x: Math.floor(aim.x), y: Math.floor(aim.y) };
  return isNear(content, player, at, tiles) && world.isInside(at.x, at.y) && canReachTo(world, player, at, content.tuning.player) ? at : null;
}

interface MineTarget {
  readonly at: TilePos;
  /** Das nimmt man nur mit einem neuen Druck, nie im Vorbeiarbeiten. */
  readonly needsPress: boolean;
}

/** Das nächste abbaubare Feld in Zielrichtung. Fels dazwischen versperrt den Weg. */
function mineTarget(content: GameContent, state: GameState, world: World, player: PlayerState): MineTarget | null {
  const { column, headRow, footRow, forward, vertical, lean, reach } = aimOf(content, player);
  const steps = tiltStepsOf(state.placed);
  const carriesObject = ({ x, y }: TilePos) =>
    holdsTiltStep(steps, { x, y }) ||
    holdsPlaced(state, { x, y: y - 1 }) ||
    content.map.objects.some((object) => object.x === x && object.y === y - 1 && occupiesTile(state, object));
  const isLadder = ({ x, y }: TilePos) => world.isClimbable(x, y);
  // Leitern aus der Karte sind fest. Ohne sie wäre mancher Ort nicht mehr zu erreichen.
  const isFixed = (at: TilePos) => isLadder(at) && world.originalAt(at.x, at.y) === world.tileAt(at.x, at.y);
  /** Leitern, Türen, Laternen: Das hat jemand mit Absicht hingestellt. Im Vorbeiarbeiten nimmt es keiner mit. */
  const isFitted = ({ x, y }: TilePos) => {
    if (holdsPlaced(state, { x, y })) return true;
    const def = world.defAt(x, y);
    return def !== undefined && (def.climbable || def.turnsTo !== undefined || (!def.solid && !def.growth && world.originalAt(x, y) !== def.id));
  };
  const isMineable = (hit: TilePos) => {
    if (takingSeconds(content, state, hit) !== null) return true;
    const at = baseOf(world, hit);
    const def = world.defAt(at.x, at.y);
    if (!def?.mining || at.y >= world.saltY || carriesObject(at) || isFixed(at)) return false;
    // Mit dem Boden geht auch der Bewuchs, also darf er ebenfalls nicht geschützt sein.
    return [{ at, def }, ...growthOn(world, at)].every((loosened) => mayChange(content.map, loosened.at, loosened.def.id));
  };
  /** Was mehrere Felder breit ist, gilt überall als dasselbe Ziel. Liegt vorn noch ein Stein darauf, zählt das gezeigte Feld. */
  const wholeOf = (at: TilePos): TilePos => {
    const thing = placedAt(state, at);
    if (thing?.kind !== "station") return baseOf(world, at);
    return placedAt(state, thing) === thing ? { x: thing.x, y: thing.y } : at;
  };
  const aimed = aimedTile(content, world, player, content.tuning.player.reach);
  if (aimed !== undefined) return aimed && isMineable(aimed) ? { at: wholeOf(aimed), needsPress: isFitted(aimed) } : null;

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
  const work = [...reached, ...own].find((at) => !isFitted(at));
  if (work) return { at: work, needsPress: false };

  // Vorne ist nichts: dann der Boden, zuerst der unter der Mitte. Leitern zuletzt, die eigene ganz am Schluss.
  const { x } = player.position;
  const halfWidth = content.tuning.player.width / 2;
  const ground = vertical === 0 ? [column, firstTile(x - halfWidth), lastTile(x + halfWidth)].map((at) => ({ x: at, y: footRow + 1 })) : [];
  const rest = [...ground.filter((at) => isMineable(at) && !isFitted(at)), ...reached, ...own][0];
  return rest ? { at: wholeOf(rest), needsPress: true } : null;
}

/** Wo das gewählte Bauteil landen würde. */
export function buildTarget(content: GameContent, state: GameState, world: World, player: PlayerState): TilePos | null {
  const preview = buildPreview(content, state, world, player);
  return preview && !preview.problem ? preview.at : null;
}

/** Was mit dem gewählten Bauteil gerade entstünde, oder warum es nicht geht. `null`: Nichts gewählt, oder dort steht schon eine Kachel. */
export function buildPreview(content: GameContent, state: GameState, world: World, player: PlayerState): BuildPreview | null {
  const { selectedPlaceable: item } = player;
  if (item === null) return null;
  const problemAt = problemsOf(content, state, world, player);
  if (!problemAt) return null;
  const tile = placedTile(content, player);
  const tilt = tiltOf(content, item);
  const width = benchOf(content, item)?.width ?? 1;
  const shownAt = (at: TilePos, problem: BuildProblem | null): BuildPreview => {
    const step = tilt && stepTo(world, tilt, at);
    return { at, item, problem, ...(tile && { tiles: partsOf(tile, at) }), ...(width > 1 && { width }), ...(step && { step }) };
  };
  const { aim } = player.control.lastInput;
  const { buildReach = content.tuning.player.reach } = content.tuning.player;
  if (aim) {
    const pointed = { x: Math.floor(aim.x), y: Math.floor(aim.y) };
    if (!world.isInside(pointed.x, pointed.y) || world.tileAt(pointed.x, pointed.y) !== null) return null;
    // Bei etwas Hohem darf man auch auf die obere Hälfte zeigen.
    const below = { x: pointed.x, y: pointed.y + 1 };
    const at = tile?.carries !== undefined && world.tileAt(below.x, below.y) === null && world.isSolid(below.x, below.y + 1) && !world.isSolid(below.x, below.y) ? below : pointed;
    // Breites liegt mit der Mitte unter dem Zeiger und weicht zur Seite aus, wenn es nur so passt.
    const offCenter = ({ x }: TilePos) => Math.abs(at.x - x - (width - 1) / 2);
    const spots = spread({ x: at.x - width + 1, y: at.y }, width).toReversed().toSorted((a, b) => offCenter(a) - offCenter(b));
    const spot = spots.find((candidate) => problemAt(candidate) === null) ?? spots[0] ?? at;
    return shownAt(spot, isNear(content, player, at, buildReach) ? problemAt(spot) : "tooFar");
  }
  // Nach links reicht es von der Figur weg, nicht durch sie hindurch.
  const shift = player.facing === "left" ? width - 1 : 0;
  const open = ownChoices(content, player, buildReach)
    .filter((at) => world.isInside(at.x, at.y) && world.tileAt(at.x, at.y) === null)
    .map(({ x, y }) => ({ x: x - shift, y }));
  const line = player.control.building ? open.filter((at) => continues(player, at)) : open;
  // Ein Steg geht von der Wand unter den Füßen aus. Erst wenn dort keiner hält, nimmt man die gegenüber.
  const ahead = player.facing === "left" ? -1 : 1;
  const starts = tilt ? line.toSorted((a, b) => Number(stepTo(world, tilt, b)?.side === ahead) - Number(stepTo(world, tilt, a)?.side === ahead)) : line;
  const at = starts.find((candidate) => problemAt(candidate) === null) ?? (tilt && starts.find((candidate) => stepTo(world, tilt, candidate))) ?? starts[0];
  return at ? shownAt(at, problemAt(at)) : null;
}

/** Wer ohne Maus weiterbaut, setzt nur an: seitwärts eine Reihe, mit dem Stick nach oben oder unten eine Säule. */
function continues({ control: { building, lastInput } }: PlayerState, at: TilePos): boolean {
  if (!building) return true;
  const [dx, dy] = [Math.abs(at.x - building.at.x), Math.abs(at.y - building.at.y)];
  return stickDirection(lastInput.moveY) === 0 ? dy === 0 && dx === 1 : dx === 0 && dy === 1;
}

/** Prüft ein Feld und alle, die das Bauteil sonst noch braucht. `null`: Dort lässt sich bauen. Der wichtigste Grund kommt zuerst. */
function problemsOf(content: GameContent, state: GameState, world: World, player: PlayerState): ((at: TilePos) => BuildProblem | null) | null {
  const item = content.items.find(({ id }) => id === player.selectedPlaceable);
  const tile = placedTile(content, player);
  if (!tile && item?.kind !== "fixture") return null;
  const isSolid = tile?.solid ?? false;
  // Ein Ding mit eigenem Zustand braucht festen Boden und trockene Füße, nur eine Truhe steht auch im Wasser. Eine Kachel braucht nur einen Nachbarn.
  const isDryOnly = item?.kind === "fixture" && item.sets !== "storage";
  // Auch der Rückkehrpunkt bleibt frei, sonst wacht jemand mitten in einer Planke auf.
  const isKeptFree = (at: TilePos) => holdsPlayer(content, state, at) || reachesInto(spawnPoint(content.map), at, content.tuning.player);
  const hasNeighbor = ({ x, y }: TilePos) => [[0, 1], [-1, 0], [1, 0], [0, -1]].some(([dx = 0, dy = 0]) => world.tileAt(x + dx, y + dy) !== null);
  const problemAt = (at: TilePos, part: TileDef | undefined, isInSight = canReachTo(world, player, at, content.tuning.player)): BuildProblem | null => {
    if (!isInSight) return "blocked";
    if (reachesPlaced(state, at) || content.map.objects.some((object) => object.x === at.x && object.y === at.y && occupiesTile(state, object))) return "occupied";
    if (isSolid && holdsLoose(state, at)) return "occupied";
    if (isSolid && (isKeptFree(at) || holdsStranded(content, state, at))) return "someoneThere";
    if (isContested(state, at, CONTESTED) || isBossContested(content, state, at, CONTESTED)) return "enemyNear";
    if (at.y >= world.saltY || (part ? !mayChange(content.map, at, part.id) : isReserved(content.map, at))) return "protected";
    return isDryOnly && world.isWet(at.x, at.y) ? "wet" : null;
  };
  const tilt = item && tiltOf(content, item.id);
  const width = benchOf(content, player.selectedPlaceable)?.width ?? 1;
  const isTaken = ({ x, y }: TilePos) => !world.isInside(x, y) || world.tileAt(x, y) !== null;
  return (at) => {
    if (isTaken(at)) return "occupied";
    const problem = problemAt(at, tile);
    if (problem) return problem;
    // Nur sein Ende muss man sehen, den Rest schiebt man zur Wand.
    if (tilt) return stepProblem(stepTo(world, tilt, at), (part) => problemAt(part, undefined, true));
    const upper = tile?.carries === undefined ? undefined : content.tiles.find(({ id }) => id === tile.carries);
    if (upper) {
      const above = { x: at.x, y: at.y - 1 };
      if (isTaken(above)) return "occupied";
      const obstacle = problemAt(above, upper);
      if (obstacle) return obstacle;
    }
    const fields = spread(at, width);
    for (const field of fields.slice(1)) {
      if (isTaken(field)) return "occupied";
      const obstacle = problemAt(field, undefined, true);
      if (obstacle) return obstacle;
    }
    const isGrounded = fields.every(({ x, y }) => world.isSolid(x, y + 1));
    return hasNeighbor(at) && (isGrounded || (tile && !tile.stands)) ? null : "noSupport";
  };
}

/** Nur ein Steg an der Wand hat das. */
function tiltOf({ items }: GameContent, item: string): TiltDef | undefined {
  const def = items.find(({ id }) => id === item);
  return def?.kind === "fixture" ? def.tilt : undefined;
}

/** Diese Felder nimmt die Figur ohne freien Zielpunkt, das liebste zuerst. */
function ownChoices(content: GameContent, player: PlayerState, buildReach: number): TilePos[] {
  const isSolid = placedTile(content, player)?.solid ?? false;
  const { width } = content.tuning.player;
  const { column, headRow, footRow, forward, vertical, lean, reach } = aimOf(content, player, buildReach);
  // Festes braucht Platz neben der Figur, Leitern dürfen direkt daneben oder am eigenen Platz stehen.
  const edge = player.position.x + (forward * width) / 2;
  const front = isSolid ? (forward > 0 ? lastTile(edge) + 1 : firstTile(edge) - 1) : column + forward;
  const own = isSolid ? [] : rowsBetween(footRow, headRow).map((y) => ({ x: column, y }));
  const tilt = player.selectedPlaceable !== null && tiltOf(content, player.selectedPlaceable);
  // Ein Steg schließt an den Boden unter den Füßen an, so lang es geht. Bis zur Kante darf noch ein Feld fehlen.
  if (tilt && vertical === 0) return rowsBetween(tilt.fields + 1, 1).map((fields) => ({ x: column + forward * fields, y: footRow + 1 }));

  if (vertical < 0) return [...own, ...rowsBetween(headRow - 1, headRow - reach).map((y) => ({ x: column + lean, y }))];
  if (vertical > 0) return rowsBetween(footRow + 1, footRow + reach).map((y) => ({ x: column + lean, y }));
  // Erst die Lücke im Boden vor den Füßen schließen, dann davor hochbauen.
  return [...rowsBetween(footRow + 1, headRow).map((y) => ({ x: front, y })), ...own];
}

/** Was `InputFrame.mine` oder `build` gerade treffen würde. */
export function currentTarget(content: GameContent, state: GameState, world: World, player: PlayerState): TilePos | null {
  const { aim, mine: isMining } = player.control.lastInput;
  // Unter einem freien Zielpunkt entscheidet, was dort ist. Sonst zeigt das Ziel, was man in der Hand hat.
  const pointed = aim && { x: Math.floor(aim.x), y: Math.floor(aim.y) };
  const building = pointed ? world.tileAt(pointed.x, pointed.y) === null && takingSeconds(content, state, pointed) === null : player.selectedPlaceable !== null && !isMining;
  return building ? buildTarget(content, state, world, player) : (mineTarget(content, state, world, player)?.at ?? null);
}

/** So viel Arbeit steckt für diese Figur in diesem Feld. `null`: Hier gibt es nichts abzubauen. */
export function workAt(content: GameContent, state: GameState, world: World, { inventory }: PlayerState, at: TilePos): { readonly seconds: number; readonly power: number } | null {
  const taking = takingSeconds(content, state, at);
  const work = taking === null ? world.defAt(at.x, at.y)?.mining : { seconds: taking, power: 0 };
  return work ? { seconds: work.seconds / miningSpeedOf(content, inventory, work.power), power: work.power } : null;
}

export function miningProgress(content: GameContent, state: GameState, world: World, player: PlayerState): number {
  const { mining } = player.control;
  const seconds = mining && workAt(content, state, world, player, mining.tile)?.seconds;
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
  const work = target && workAt(step.content, step.state, world, player, target);
  if (!target || !work || bestTool(step.content, player.inventory, "miningPower") < work.power) {
    setMining(null);
    return;
  }

  const seconds = (same ? (before?.seconds ?? 0) : 0) + STEP_SECONDS;
  if (seconds + EPSILON < work.seconds) {
    setMining({ tile: target, seconds });
    return;
  }

  setMining(null);
  const thing = placedAt(step.state, target);
  if (thing) return takeDown(step, id, thing);
  const tile = world.defAt(target.x, target.y);
  if (!tile) return;
  const loosened = [{ at: target, def: tile }, ...growthOn(world, target)];
  changeTiles(step, loosened.map(({ at }) => ({ ...at, tile: null, day: step.state.clock.day })));
  for (const { at, def } of loosened) {
    emit(step, "tileMined", { player: id, ...at, tile: def.id });
    for (const drop of def.mining?.drops ?? []) {
      find(step, id, drop, { source: "mined" }, { place: middleOf(at) });
    }
  }
}

function takeDown(step: Step, id: PlayerId, thing: PlacedState): void {
  const { id: placed, item, x, y } = thing;
  const player = findPlayer(step.state, id);
  if (!player) return;
  step.state = { ...step.state, placed: (step.state.placed ?? []).filter((other) => other.id !== placed) };
  // Ein Werkplatz behält seine Stufe.
  const upgrades = thing.kind === "station" ? thing.level - 1 : 0;
  give(step, id, { item, count: 1, ...(upgrades > 0 && { piece: { upgrades } }) }, middleOf({ x: x + (standingOn(thing).length - 1) / 2, y }));
  emit(step, "fixtureTaken", { player: id, x, y, placed, item });
}

/** Hier liegt, was nicht mehr in die Tasche passt: dort, wo es herkam. */
const middleOf = ({ x, y }: TilePos) => ({ x: x + 0.5, y: y + 1 });

/** Bewuchs verliert mit seinem Boden den Halt, auch wenn er mehrere Felder hoch steht. Ebenso eine Tür oder ein Geländer. */
function growthOn(world: World, ground: TilePos): { at: TilePos; def: TileDef }[] {
  const growth: { at: TilePos; def: TileDef }[] = [];
  for (let y = ground.y - 1; ; y--) {
    const def = world.defAt(ground.x, y);
    if (!def?.growth && !def?.stands) return growth;
    growth.push({ at: { x: ground.x, y }, def });
  }
}

/** Halten baut weiter: mit der Maus, wohin man zeigt, ohne sie als Reihe oder Säule. */
export function keepBuilding(step: Step, id: PlayerId, input: InputFrame, isNewPress: boolean): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const { building } = player.control;
  const remember = (next: NonNullable<PlayerState["control"]["building"]> | null) => {
    const now = findPlayer(step.state, id);
    if (now) updatePlayer(step, id, { control: { ...now.control, building: next } });
  };
  if (!input.build) {
    if (building) remember(null);
    return;
  }
  if (!input.aim && !isNewPress) {
    if (!building) return;
    if (building.seconds + EPSILON < BUILD_PACE) return remember({ ...building, seconds: building.seconds + STEP_SECONDS });
  }
  const at = build(step, id);
  if (at) remember({ at, seconds: 0 });
}
/** So schnell geht es ohne Maus weiter. Sonst stünde eine ganze Leiter in einem Augenblick da. */
const BUILD_PACE = 0.08;

/** Setzt das gewählte Bauteil auf das Zielfeld und liefert es. */
function build(step: Step, id: PlayerId): TilePos | null {
  const player = findPlayer(step.state, id);
  const item = player?.selectedPlaceable;
  if (!player || !item) return null;
  const world = step.worldOf(step.state);
  const target = buildTarget(step.content, step.state, world, player);
  const def = step.content.items.find((candidate) => candidate.id === item);
  if (target && def?.kind === "fixture") {
    setUp(step, player, def, target);
    return target;
  }
  const tile = placedTile(step.content, player);
  const paid = useUp(player, [{ item, count: 1 }]);
  if (!target || !tile || !paid) return null;

  changeTiles(step, partsOf(tile, target).map((part) => ({ ...part, day: step.state.clock.day, ...builderOf(step, part, id) })));
  updatePlayer(step, id, paid);
  emit(step, "tileBuilt", { player: id, ...target, tile: tile.id });
  return target;
}

/** Stellt etwas mit eigenem Zustand auf. Am eigenen Rastplatz wacht man auch auf, ohne sich erst hinzusetzen. */
function setUp(step: Step, player: PlayerState, def: FixtureDef, at: TilePos): void {
  const { id: item, sets } = def;
  // Vom selben Ding zuerst das beste Stück: Wer zwei Werkbänke trägt, will die ausgebaute.
  const [source] = sourcesOf(player.inventory, item).toSorted((a, b) => worthOf(stackAt(player.inventory, b)?.piece) - worthOf(stackAt(player.inventory, a)?.piece));
  if (!source) return;
  const upgrades = stackAt(player.inventory, source)?.piece?.upgrades;
  const paid = { ...withBag(player, lift(player.inventory, source, 1)), ...lessFresh(player.gathered, [{ item, count: 1 }]) };
  // Die Pumpe kommt mit ihrer eigenen Aufgabe.
  const thing = thingFrom(step, player, `${sets}-${player.id}-${step.state.tick}`, def, at, upgrades);
  if (!thing) return;
  const { id } = thing;
  step.state = { ...step.state, placed: [...(step.state.placed ?? []), thing] };
  updatePlayer(step, player.id, { ...paid, ...(sets === "restPlace" && { restPlace: id }) });
  emit(step, "fixtureBuilt", { player: player.id, ...at, placed: id, item });
}

function thingFrom(step: Step, player: PlayerState, id: string, { id: item, sets, tilt, bench }: FixtureDef, at: TilePos, upgrades = 0): PlacedState | null {
  const base = { id, item, ...at };
  switch (sets) {
    case "restPlace":
      return { ...base, kind: sets, isUpgraded: false };
    case "storage":
      return { ...base, kind: sets, inventory: emptyStorage(step.content) };
    case "lureStone":
      return stoneBefore(step, player, { ...base, kind: sets, ...stoneAt(at) });
    case "memento":
      return { ...base, kind: sets };
    case "station":
      return bench ? stationAt({ id, item, bench }, at, upgrades + 1) : null;
    case "tiltStep": {
      const lie = tilt && stepTo(step.worldOf(step.state), tilt, at);
      return lie ? { ...base, ...lie, kind: sets, drop: 0 } : null;
    }
    default:
      return null;
  }
}

function placedTile(content: GameContent, player: PlayerState): TileDef | undefined {
  const item = content.items.find(({ id }) => id === player.selectedPlaceable);
  if (item?.kind !== "placeable") return undefined;
  const wanted = player.facing === "left" ? (item.mirrored ?? item.places) : item.places;
  return content.tiles.find(({ id }) => id === wanted);
}
