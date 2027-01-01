import { IDLE_INPUT, STEP_SECONDS, type GameContent, type InputFrame, type PlacedId, type PlayerId, type PlayerState } from "../contracts";
import { blackOut, comeRound } from "./blackout";
import { emptyBag, putInBag } from "./bag";
import { secure } from "./bundles";
import { find, sayFull } from "./carrying";
import { slide } from "./clamp";
import { keepBuilding, mine } from "./digging";
import { airBonusOf, effectsOf } from "./clothes";
import { airFactorOf, boostOf, createFighter, worksWithTool } from "./fighter";
import { act, paceOf, prepareFighter } from "./fighting";
import { look } from "./looking";
import { isHeadUnderWater, isSwimming, movePlayer } from "./movement";
import { nearbyUsable, turnFitting } from "./fittings";
import { advanceWork, keepWorking, workInput } from "./handiwork";
import { copyBlueprint } from "./learning";
import { isInHarbor, spawnPoint } from "./objects";
import { isThreatened } from "./stranded";
import { keepResting, nearbyRestPlace, rest } from "./resting";
import { lieDown, sleepsUntil } from "./sleeping";
import { emit, findPlayer, updatePlayer, updateProgress, type Step } from "./step";
import { leaveTrail } from "./unstick";
import { facePartner, startTalk, talkInput } from "./talks";
import { isStepAimed, nearbyStep, raiseStep } from "./tiltSteps";
import { turnWheel } from "./wheels";

export function createPlayer({ map, tuning, items }: GameContent, id: PlayerId): PlayerState {
  return {
    id,
    presence: "here",
    position: spawnPoint(map),
    velocity: { x: 0, y: 0 },
    facing: "right",
    pose: "idle",
    airSeconds: tuning.air.baseSeconds,
    maxAirSeconds: tuning.air.baseSeconds,
    inventory: emptyBag({ tuning, items }, {}),
    gathered: { counts: {} },
    blackout: null,
    ...(tuning.combat && { fighter: createFighter(tuning.combat) }),
    trail: [spawnPoint(map)],
    selectedPlaceable: null,
    control: { lastInput: IDLE_INPUT, airborneSeconds: 0, jumpBufferSeconds: 0, mining: null },
  };
}

/** Mit der Taste des letzten Schlags am Amboss geschieht sonst nichts, bis sie losgelassen ist. */
function handsOf(step: Step, { id, control }: PlayerState, input: InputFrame): InputFrame {
  if (!control.untilReleased) return input;
  if (input.mine || input.build || input.interact) return { ...input, mine: false, build: false, interact: false };
  updatePlayer(step, id, { control: { ...control, untilReleased: false } });
  return input;
}

/** Alles, was ein Spieler in einem Schritt mit seiner Eingabe tut. Spieler sind nacheinander dran, so bekommt jedes Ding nur einer. */
export function stepPlayer(step: Step, before: PlayerState, given: InputFrame): void {
  const { id } = before;
  const input = handsOf(step, before, given);
  const { player: tuning } = step.content.tuning;
  const world = step.worldOf(step.state);

  const isOut = Boolean(before.blackout);
  // Wer redet oder am Amboss steht, geht von selbst und lässt die Hände unten. Ein Stoß schiebt ihn trotzdem.
  keepWorking(step, id, input);
  const walk = isOut ? null : (talkInput(step, id) ?? workInput(step, id));
  const wanted = walk ?? input;
  keepResting(step, before, wanted);
  const drive = isOut ? null : prepareFighter(step, id, wanted);
  const hanging = slide(step, id, wanted);
  const ready = findPlayer(step.state, id) ?? before;
  // Bremst das Tempo, nicht die Eingabe: Sonst hielte sich auf der Leiter niemand mehr fest.
  const pace = paceOf(step.content, ready);
  const { climbSpeedFactor, swimSpeedFactor } = effectsOf(step.content, ready, isSwimming(ready, world, tuning));
  const paced = { ...tuning, runSpeed: tuning.runSpeed * pace, climbSpeed: tuning.climbSpeed * pace * climbSpeedFactor, swimSpeed: tuning.swimSpeed * swimSpeedFactor };
  const move = hanging ?? movePlayer(ready, isOut ? IDLE_INPUT : wanted, world, paced, STEP_SECONDS, drive);
  // Die echte Eingabe merken: Wer beim Aufwachen noch eine Taste hält, hat sie nicht neu gedrückt.
  updatePlayer(step, id, { ...move.player, control: { ...move.player.control, lastInput: given } });
  if (move.jumped) emit(step, "playerJumped", { player: id });
  if (move.landingSpeed !== null) emit(step, "playerLanded", { player: id, speed: move.landingSpeed });

  if (isOut) comeRound(step, id);
  else {
    if (!walk) look(step, ready, input);
    act(step, id);
    if (walk) {
      facePartner(step, id);
      advanceWork(step, id, before.position.x);
    }
    breathe(step, id);
  }

  const swimsNow = findPlayer(step.state, id);
  const wasSwimming = isSwimming(before, world, tuning);
  if (swimsNow && isSwimming(swimsNow, world, tuning) !== wasSwimming) {
    emit(step, wasSwimming ? "playerLeftWater" : "playerEnteredWater", { player: id });
  }

  if (isOut || walk || swimsNow?.blackout) return;
  const { lastInput } = before.control;
  // Wer liegt, steht mit derselben Taste auf.
  if (input.interact && !lastInput.interact && !before.sleep) interact(step, id, before.resting ?? null);
  // Wer kämpft oder ausweicht, hat die Hände nicht frei.
  const isFree = worksWithTool(swimsNow ?? before) && !swimsNow?.fighter?.action;
  mine(step, id, isFree ? input : { ...input, mine: false }, !lastInput.mine);
  keepBuilding(step, id, isFree ? input : { ...input, build: false }, !lastInput.build);
  leaveTrail(step, id);
}

function breathe(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const { air, player: tuning } = step.content.tuning;
  if (isInHarbor(step.content, step.state, player)) secure(step, player);
  const bonusSeconds = airBonusOf(step.content, player) + (boostOf(step.content, player)?.airBonusSeconds ?? 0);
  const maxAirSeconds = (air.baseSeconds + bonusSeconds) * airFactorOf(step.content, player);

  if (!isHeadUnderWater(player, step.worldOf(step.state), tuning)) {
    const refilled = player.airSeconds + (maxAirSeconds / air.refillSeconds) * STEP_SECONDS;
    updatePlayer(step, id, { maxAirSeconds, airSeconds: Math.min(maxAirSeconds, refilled) });
    if (player.airSeconds >= maxAirSeconds && !isThreatened(step.state, id)) secure(step, player);
    return;
  }
  if (player.presence !== "here") return;

  const airSeconds = player.airSeconds - STEP_SECONDS;
  if (airSeconds > 0) {
    // Was man unter Wasser ablegt oder was dort nachlässt, reicht noch bis zum Auftauchen.
    updatePlayer(step, id, { maxAirSeconds: Math.max(player.maxAirSeconds, maxAirSeconds), airSeconds });
    if (player.airSeconds >= air.warningSeconds && airSeconds < air.warningSeconds) emit(step, "airLow", { player: id, airSeconds });
    return;
  }
  updatePlayer(step, id, { maxAirSeconds, airSeconds: 0 });
  blackOut(step, id, "air");
}

/** `rested`: der Rastplatz, an dem die Figur eben noch saß. */
function interact(step: Step, id: PlayerId, rested: PlacedId | null): void {
  const player = findPlayer(step.state, id);
  // Wer gerade ein Gespräch führt, tippt sich durch den Text und will nichts anderes auslösen.
  if (!player || step.state.dialogs.some(({ startedBy }) => startedBy === id)) return;
  const world = step.worldOf(step.state);
  const { object, fitting, storage, bench } = nearbyUsable(step.content, step.state, world, player);
  if (fitting) return turnFitting(step, id, fitting.tile);
  if (storage) return emit(step, "storageOpened", { player: id, storage: storage.storage.id });
  if (bench) return emit(step, "stationOpened", { player: id, placed: bench.bench.id, station: bench.bench.station });
  if (!object) {
    const place = nearbyRestPlace(step.content, step.state, world, player);
    const tipped = nearbyStep(step.content, step.state, player);
    if (tipped && (!place || isStepAimed(step.content, step.state, player))) return raiseStep(step, id, tipped);
    if (place && place.id === rested && sleepsUntil(step.content, step.state, { ...player, resting: rested }, false)) lieDown(step, id, place.id, false);
    else if (place) rest(step, id, place);
    return;
  }
  // Passt gar nichts davon hinein, bleibt es, wo es ist. Passt ein Teil, liegt der Rest daneben.
  if (object.kind === "pickup" && putInBag(step.content, player, object.contents).left === object.contents.count) return sayFull(step, id, object.contents.item, true);
  emit(step, "objectUsed", { player: id, object: object.id });

  const { collectedPickups, foundVoices } = step.state.progress;
  if (object.kind === "pickup") {
    if (!collectedPickups.includes(object.id)) updateProgress(step, { collectedPickups: [...collectedPickups, object.id] });
    if (object.forEach) updatePlayer(step, id, { finds: [...(player.finds ?? []), object.id] });
    find(step, id, object.contents, { source: "pickup" }, { place: { x: object.x + 0.5, y: object.y + 1 } });
  }
  if (object.kind === "sluice") {
    const { knownSluices = [] } = step.state.progress;
    if (!knownSluices.includes(object.id)) updateProgress(step, { knownSluices: [...knownSluices, object.id] });
  }
  if (object.kind === "blueprint") copyBlueprint(step, id, object.id);
  if (object.kind === "wheel") turnWheel(step, id, object);
  if (object.kind === "bed") lieDown(step, id, object.id, true);
  if (object.kind === "voice") startTalk(step, id, object);
  if (object.kind === "voice" && !foundVoices.includes(object.voice)) {
    updateProgress(step, { foundVoices: [...foundVoices, object.voice] });
    emit(step, "voiceFound", { player: id, voice: object.voice });
  }
}
