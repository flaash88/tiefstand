/** Wichtiges macht man beim ersten Mal selbst, siehe SPIELBUCH.md, Abschnitt 9. Ob ein Schlag sitzt, entscheidet sich hier. */
import {
  STEP_SECONDS,
  type BlowResult,
  type CommandFailure,
  type ForgeTuning,
  type GameCommand,
  type GameContent,
  type GameState,
  type HandiworkState,
  type InputFrame,
  type ItemPlace,
  type PieceState,
  type PlayerId,
  type PlayerState,
  type RecipeDef,
  type StationState,
  type UpgradeDef,
  type WorkTarget,
} from "../contracts";
import { benchesOf, gapToThing, isAround, nearbyBench } from "./benches";
import { give } from "./carrying";
import { craftProblem, jobOf, pieceAt, upgradeProblem, workProblem, type Job } from "./craftable";
import { costFor, isMastered, noteCrafted, skillOf } from "./crafting";
import { fillEmptySlot } from "./fighting";
import { EPSILON } from "./geometry";
import { composed } from "./inventory";
import { isSwimming } from "./movement";
import { slotAt, withSlot } from "./moving";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { countedFor, pay, setStorage } from "./storage";
import { canWalkTo, walkTo } from "./talks";
import { endWork, layDown } from "./workEnd";

/** Hier steht sie am Amboss, von der linken Kante der Esse aus in Feldern. So ist es auch gemalt. */
const AT_ANVIL = -11 / 16;
/** Steht gleich daneben eine Wand, rückt sie ein Haar näher, dann genügt ein freies Feld. */
const anvilSpots = ({ tuning }: GameContent, { x }: Pick<StationState, "x">): readonly number[] => [x + AT_ANVIL, x - 1 + tuning.player.width / 2];
/** Steht sie so, wie sie an der Esse gemalt ist? */
export const isAtAnvil = (content: GameContent, bench: Pick<StationState, "x" | "y">, { position }: Pick<PlayerState, "position">): boolean =>
  Math.abs(position.y - (bench.y + 1)) <= SAME_LEVEL && anvilSpots(content, bench).some((x) => Math.abs(position.x - x) <= CLOSE_ENOUGH);
/** Ist links kein Platz, stellt sie sich davor. */
const IN_FRONT = 0.5;
/** So genau muss sie dort stehen. */
const CLOSE_ENOUGH = 0.01;
/** Und so genau auf derselben Höhe, sonst schwebte sie neben der Esse oder steckte im Boden. */
const SAME_LEVEL = 0.05;
/** So viele Schritte darf der Weg dauern. Das reicht von überall, wo der Werkplatz zählt. */
const LONGEST_WALK_STEPS = 300;
/** So lange nach dem richtigen Moment kommt ein neuer, als Anteil am Takt. */
const MISSED = 0.5;

// ---- Befehle ----

export function startWork(step: Step, player: PlayerState, work: WorkTarget): CommandFailure | null {
  const { content, state } = step;
  const { handiwork: tuning } = content.tuning;
  if (!tuning) return "notImplemented";
  const job = jobOf(content, work);
  if (!job) return "unknownId";
  if (player.talk) return "notReady";
  const problem = workProblem(content, state, player, work);
  if (problem) return problem;
  const benches = benchesFor(step, player, job);
  // Zu zweit an einem Amboss stünde man ineinander.
  const free = benches.filter((bench) => state.players.every(({ id, presence, handiwork: other }) => id === player.id || presence === "gone" || other?.placed !== bench.id));
  if (benches.length > 0 && free.length === 0) return "notReady";
  const place = placeAt(step, player, free);
  if (!place) return "wrongPlace";
  const from = player.handiwork?.from ?? player.position;
  endWork(step, player.id, "left");
  const handiwork: HandiworkState = { kind: job.kind, work, placed: place.bench.id, standX: place.standX, from, phase: "heating", heat: 0, momentInSeconds: null, blows: [], blowsNeeded: tuning[job.kind].blows };
  updatePlayer(step, player.id, { handiwork, resting: null, sleep: null });
  emit(step, "workStarted", { player: player.id, work, placed: place.bench.id });
  return null;
}

/** Alle passenden Werkplätze in Reichweite, der nächste zuerst. */
const benchesFor = ({ content, state }: Step, player: PlayerState, { needs, level }: Job): readonly StationState[] =>
  benchesOf(state)
    .filter((bench) => bench.station === needs && bench.level >= level && isAround(content, player, bench))
    .toSorted((a, b) => gapToThing(content, player, a) - gapToThing(content, player, b));

/** Der erste, zu dem sie kommt, und wo sie dort steht. `null`: Sie kommt zu keinem hin. */
function placeAt({ content, state, worldOf }: Step, player: PlayerState, benches: readonly StationState[]): { readonly bench: StationState; readonly standX: number } | null {
  const world = worldOf(state);
  if (player.rope || isSwimming(player, world, content.tuning.player)) return null;
  for (const bench of benches) {
    const standX = [...anvilSpots(content, bench), bench.x + IN_FRONT].find((x) => canWalkTo(content, world, player, x, bench.y + 1, LONGEST_WALK_STEPS, SAME_LEVEL));
    if (standX !== undefined) return { bench, standX };
  }
  // Der Weg ist verstellt, aber er steht in Griffweite.
  const near = nearbyBench(content, state, world, player)?.bench;
  return near && benches.includes(near) ? { bench: near, standX: player.position.x } : null;
}

export function strikeWork(step: Step, player: PlayerState): CommandFailure | null {
  const { handiwork } = player;
  const tuning = handiwork && step.content.tuning.handiwork?.[handiwork.kind];
  if (!tuning || handiwork.phase !== "working" || handiwork.momentInSeconds === null) return "notReady";
  const { momentInSeconds: moment, blowsNeeded } = handiwork;
  const result: BlowResult = Math.abs(moment) <= tuning.windowSeconds + EPSILON ? "good" : moment > 0 ? "early" : "late";
  const blows = [...handiwork.blows, result];
  const struck: HandiworkState = { ...handiwork, blows, momentInSeconds: tuning.beatSeconds };
  updatePlayer(step, player.id, { handiwork: struck });
  emit(step, "workStruck", { player: player.id, result, left: Math.max(0, blowsNeeded - blows.length) });
  if (blows.length >= blowsNeeded) finish(step, player.id, struck, tuning);
  return null;
}

export function heatWork(step: Step, { id, handiwork }: PlayerState): CommandFailure | null {
  if (handiwork?.phase !== "working") return "notReady";
  backToFire(step, id, handiwork);
  return null;
}

export function stopWork(step: Step, { id, handiwork }: PlayerState): CommandFailure | null {
  if (!handiwork) return "notReady";
  endWork(step, id, "left");
  return null;
}

export function craftByButton(step: Step, player: PlayerState, isOn: boolean): CommandFailure | null {
  const skill = skillOf(player);
  if (skill.byButton !== (isOn === true)) updatePlayer(step, player.id, { skill: { ...skill, byButton: isOn === true } });
  return null;
}

// ---- In jedem Schritt ----

const turnsTo = (now: number, was: number) => now !== 0 && Math.sign(now) !== Math.sign(was);
/** Wer beim Anfangen noch eine Taste vom Herlaufen hält, will nicht gleich wieder weg. */
const wantsAway = (now: InputFrame, last: InputFrame) =>
  turnsTo(now.moveX, last.moveX) || turnsTo(now.moveY, last.moveY) || (now.jump && !last.jump) || ((now.dodge ?? false) && !last.dodge);

/** Hört auf, wenn die Figur weg will oder der Werkplatz fort ist. Treffer und Ohnmacht beenden es an ihrer Stelle. */
export function keepWorking(step: Step, id: PlayerId, input: InputFrame): void {
  const player = findPlayer(step.state, id);
  if (!player?.handiwork) return;
  const { handiwork, presence, talk, control } = player;
  const isThere = benchesOf(step.state).some((bench) => bench.id === handiwork.placed);
  const { work } = handiwork;
  // Wer das Stück verlegt, hat es nicht mehr auf dem Amboss.
  const isGone = work.kind !== "recipe" && !pieceAt(step.content, step.state, player, work.at, work.kind === "refine" ? work.item : (jobOf(step.content, work)?.item ?? ""));
  const isWet = isSwimming(player, step.worldOf(step.state), step.content.tuning.player);
  if (!isThere || isGone || isWet || presence !== "here" || talk || wantsAway(input, control.lastInput)) endWork(step, id, "left");
}

const standingAt = ({ position, handiwork }: PlayerState) => handiwork?.standX ?? position.x;

/** Solange sie arbeitet, geht sie von selbst an ihren Platz und bleibt dort. `null`: Sie gehorcht der Eingabe. */
export function workInput({ state, content }: Step, id: PlayerId): InputFrame | null {
  const player = findPlayer(state, id);
  return player?.handiwork ? walkTo(player, standingAt(player), content.tuning.player.runSpeed) : null;
}

/** Rechnet Glut und Takt weiter, sobald sie an ihrem Platz steht. `beforeX`: Dort war sie vor diesem Schritt. */
export function advanceWork(step: Step, id: PlayerId, beforeX: number): void {
  const player = findPlayer(step.state, id);
  const { handiwork } = player ?? {};
  const tuning = handiwork && step.content.tuning.handiwork?.[handiwork.kind];
  if (!player || !tuning) return;
  if (Math.abs(player.position.x - standingAt(player)) > CLOSE_ENOUGH) {
    // Jemand hat ihr eben den Weg verbaut.
    if (player.position.x === beforeX) endWork(step, id, "left");
    return;
  }
  // In der Luft. Ist das Eisen schon warm, hat ihr jemand den Boden weggegraben.
  if (player.pose === "jump" || player.pose === "fall") {
    if (handiwork.heat > 0 || handiwork.blows.length > 0) endWork(step, id, "left");
    return;
  }
  // So ist es gemalt: Der Amboss steht immer rechts von ihr.
  if (player.facing !== "right") updatePlayer(step, id, { facing: "right" });
  if (handiwork.phase === "heating") {
    const heat = Math.min(1, handiwork.heat + STEP_SECONDS / tuning.heatSeconds);
    const isHot = heat >= 1 - EPSILON;
    updatePlayer(step, id, { handiwork: isHot ? { ...handiwork, heat: 1, phase: "working", momentInSeconds: tuning.beatSeconds } : { ...handiwork, heat } });
    if (isHot) emit(step, "workHeated", { player: id });
    return;
  }
  const heat = handiwork.heat - STEP_SECONDS / tuning.coolSeconds;
  if (heat <= EPSILON) return backToFire(step, id, { ...handiwork, heat: 0 });
  const moment = (handiwork.momentInSeconds ?? tuning.beatSeconds) - STEP_SECONDS;
  updatePlayer(step, id, { handiwork: { ...handiwork, heat, momentInSeconds: moment <= -tuning.beatSeconds * MISSED + EPSILON ? tuning.beatSeconds : moment } });
}

function backToFire(step: Step, id: PlayerId, handiwork: HandiworkState): void {
  updatePlayer(step, id, { handiwork: { ...handiwork, phase: "heating", momentInSeconds: null } });
  emit(step, "workCooled", { player: id });
}

// ---- Fertig ----

/** Erst jetzt wird bezahlt. Fehlt inzwischen etwas, bleibt alles, wie es ist. */
function finish(step: Step, id: PlayerId, { work, blows }: HandiworkState, { fineBlows }: ForgeTuning): void {
  const player = findPlayer(step.state, id);
  const job = jobOf(step.content, work);
  if (!player) return;
  const problem = job ? workProblem(step.content, step.state, player, work) : "unknownId";
  if (!job || problem) return endWork(step, id, problem === "missingItems" || problem === "noSpace" ? problem : "left");
  const canBeFine = step.content.items.some(({ id: item, fine }) => item === job.item && fine !== undefined);
  const isFine = canBeFine && (isMastered(step.content, player, job.item) || blows.filter((blow) => blow === "good").length >= fineBlows);
  const { made, fine, byButton } = skillOf(player);
  const learned = job.recipe?.id ?? job.upgrade?.id;
  const skill = { made: learned === undefined || made.includes(learned) ? made : [...made, learned], fine: isFine && !fine.includes(job.item) ? [...fine, job.item] : fine, byButton };
  updatePlayer(step, id, { skill });
  emit(step, "workFinished", { player: id, work, isFine });
  if (job.recipe) make(step, id, job.recipe, isFine);
  if (work.kind === "upgrade" && job.upgrade) improve(step, id, job.upgrade, work.at, isFine);
  // Gelingt das Nachbessern diesmal nicht, kostet es auch nichts.
  if (work.kind === "refine" && isFine && pay(step, id, job.cost)) {
    changePiece(step, id, work.at, work.item, (piece) => ({ ...piece, isFine: true }));
    emit(step, "itemRefined", { player: id, item: work.item });
  }
  // Erst jetzt, denn bis hierher zählen die Truhen von dort, wo sie anfing.
  layDown(step, id);
}

/** Ob es geht, ist schon geprüft. */
function make(step: Step, id: PlayerId, recipe: RecipeDef, isFine: boolean): CommandFailure | null {
  const made = step.content.items.find((item) => item.id === recipe.result.item);
  if (!pay(step, id, costFor(step.content, step.state, id, recipe))) return "missingItems";
  noteCrafted(step, id, recipe);
  give(step, id, { ...recipe.result, ...(isFine && { piece: { isFine } }) });
  emit(step, "itemCrafted", { player: id, recipe: recipe.id, result: recipe.result, ...(isFine && { isFine }) });
  if (made?.kind === "weapon" || made?.kind === "gadget") fillEmptySlot(step, id, made);
  return null;
}

function improve(step: Step, id: PlayerId, upgrade: UpgradeDef, at: ItemPlace, isFineNow: boolean): CommandFailure | null {
  if (!pay(step, id, costFor(step.content, step.state, id, upgrade))) return "missingItems";
  noteCrafted(step, id, upgrade);
  const piece = changePiece(step, id, at, upgrade.item, ({ isFine }) => ({ upgrades: upgrade.step, ...((isFine || isFineNow) && { isFine: true }) }));
  emit(step, "itemUpgraded", { player: id, item: upgrade.item, upgrades: upgrade.step, isFine: piece?.isFine ?? false });
  return null;
}

/** Ändert das Stück, ohne dass es seinen Platz verlässt. */
function changePiece(step: Step, id: PlayerId, at: ItemPlace, item: string, change: (piece: PieceState) => PieceState): PieceState | null {
  const player = findPlayer(step.state, id);
  const stack = player && pieceAt(step.content, step.state, player, at, item);
  if (!stack) return null;
  const changed = { ...stack, piece: change(stack.piece ?? {}) };
  const { inventory } = player;
  if (at.at === "bag") updatePlayer(step, id, { inventory: withSlot(inventory, at.slot, changed) });
  else if (at.at === "worn") updatePlayer(step, id, { inventory: composed(inventory, inventory.slots ?? [], (inventory.aside ?? []).map((other) => (other === stack ? changed : other))) });
  else {
    const storage = countedFor(step.content, step.state, player).find((candidate) => candidate.id === at.storage);
    if (storage && slotAt(storage.inventory, at.slot)) setStorage(step, storage.id, withSlot(storage.inventory, at.slot, changed));
  }
  return changed.piece;
}

// ---- Per Knopf ----

export function craft(step: Step, player: PlayerState, { recipe: id }: Extract<GameCommand, { type: "craft" }>): CommandFailure | null {
  const recipe = step.content.recipes.find((candidate) => candidate.id === id);
  if (!recipe) return "unknownId";
  return craftProblem(step.content, step.state, player, recipe) ?? make(step, player.id, recipe, isMastered(step.content, player, recipe.result.item));
}

export function upgradeItem(step: Step, player: PlayerState, { upgrade: id, at }: Extract<GameCommand, { type: "upgradeItem" }>): CommandFailure | null {
  const upgrade = step.content.upgrades?.find((candidate) => candidate.id === id);
  if (!upgrade) return "unknownId";
  return upgradeProblem(step.content, step.state, player, upgrade, at) ?? improve(step, player.id, upgrade, at, isMastered(step.content, player, upgrade.item));
}

/** Passt einen geladenen Stand an: Was es nicht mehr gibt, daran arbeitet auch niemand mehr. */
export function fitWork(content: GameContent, { handiwork }: PlayerState, { placed = [] }: Pick<GameState, "placed">): HandiworkState | null {
  const isKnown = handiwork && content.tuning.handiwork?.[handiwork.kind] && jobOf(content, handiwork.work) && placed.some(({ id }) => id === handiwork.placed);
  return isKnown ? handiwork : null;
}
