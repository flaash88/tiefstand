import { IDLE_INPUT, STEP_SECONDS, type GameContent, type InputFrame, type PlayerId, type PlayerState } from "../contracts";
import { blackOut, comeRound } from "./blackout";
import { gather, secure } from "./bundles";
import { build, mine } from "./digging";
import { bestTool } from "./inventory";
import { airFactorOf, boostOf, createFighter, worksWithTool } from "./fighter";
import { act, paceOf, prepareFighter } from "./fighting";
import { isHeadUnderWater, isSwimming, movePlayer } from "./movement";
import { isInHarbor, nearbyObject, spawnPoint } from "./objects";
import { emit, findPlayer, updatePlayer, updateProgress, type Step } from "./step";
import { facePartner, startTalk, talkInput } from "./talks";

export function createPlayer({ map, tuning }: GameContent, id: PlayerId): PlayerState {
  return {
    id,
    presence: "here",
    position: spawnPoint(map),
    velocity: { x: 0, y: 0 },
    facing: "right",
    pose: "idle",
    airSeconds: tuning.air.baseSeconds,
    maxAirSeconds: tuning.air.baseSeconds,
    inventory: { counts: {} },
    gathered: { counts: {} },
    blackout: null,
    ...(tuning.combat && { fighter: createFighter(tuning.combat) }),
    selectedPlaceable: null,
    control: { lastInput: IDLE_INPUT, airborneSeconds: 0, jumpBufferSeconds: 0, mining: null },
  };
}

/** Alles, was ein Spieler in einem Schritt mit seiner Eingabe tut. Spieler sind nacheinander dran, so bekommt jedes Ding nur einer. */
export function stepPlayer(step: Step, before: PlayerState, input: InputFrame): void {
  const { id } = before;
  const { player: tuning } = step.content.tuning;
  const world = step.worldOf(step.state);

  const isOut = Boolean(before.blackout);
  // Wer redet, geht von selbst und lässt die Hände unten. Ein Stoß schiebt ihn trotzdem.
  const walk = isOut ? null : talkInput(step, id);
  const wanted = walk ?? input;
  const drive = isOut ? null : prepareFighter(step, id, wanted);
  const ready = findPlayer(step.state, id) ?? before;
  const steering = isOut ? IDLE_INPUT : { ...wanted, moveX: wanted.moveX * paceOf(step.content, ready) };
  const move = movePlayer(ready, steering, world, tuning, STEP_SECONDS, drive);
  // Die echte Eingabe merken: Wer beim Aufwachen noch eine Taste hält, hat sie nicht neu gedrückt.
  updatePlayer(step, id, { ...move.player, control: { ...move.player.control, lastInput: input } });
  if (move.jumped) emit(step, "playerJumped", { player: id });
  if (move.landingSpeed !== null) emit(step, "playerLanded", { player: id, speed: move.landingSpeed });

  if (isOut) comeRound(step, id);
  else {
    if (!walk && worksWithTool(ready)) faceAim(step, id, input);
    act(step, id);
    if (walk) facePartner(step, id);
    breathe(step, id);
  }

  const swimsNow = findPlayer(step.state, id);
  const wasSwimming = isSwimming(before, world, tuning);
  if (swimsNow && isSwimming(swimsNow, world, tuning) !== wasSwimming) {
    emit(step, wasSwimming ? "playerLeftWater" : "playerEnteredWater", { player: id });
  }

  if (isOut || walk || swimsNow?.blackout) return;
  const { lastInput } = before.control;
  if (input.interact && !lastInput.interact) interact(step, id);
  // Wer kämpft oder ausweicht, hat die Hände nicht frei.
  const isFree = worksWithTool(swimsNow ?? before) && !swimsNow?.fighter?.action;
  mine(step, id, isFree ? input : { ...input, mine: false }, !lastInput.mine);
  // Mit freiem Zielpunkt zieht man beim Halten ganze Reihen. Ohne ihn wüsste niemand, wo die nächste Planke landet.
  if (isFree && input.build && (!lastInput.build || input.aim)) build(step, id);
}

/** Wer an einem Zielpunkt arbeitet, schaut hin. Direkt über oder unter der Figur bleibt die Blickrichtung. */
function faceAim(step: Step, id: PlayerId, { aim, mine: isMining, build: isBuilding }: InputFrame): void {
  const player = findPlayer(step.state, id);
  if (!player || player.presence !== "here" || !aim || !(isMining || isBuilding)) return;
  const side = aim.x - player.position.x;
  if (Math.abs(side) > step.content.tuning.player.width / 2) updatePlayer(step, id, { facing: side > 0 ? "right" : "left" });
}

function breathe(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const { air, player: tuning } = step.content.tuning;
  if (isInHarbor(step.content, step.state, player)) secure(step, player);
  const bonusSeconds = bestTool(step.content, player.inventory, "airBonusSeconds") + (boostOf(step.content, player)?.airBonusSeconds ?? 0);
  const maxAirSeconds = (air.baseSeconds + bonusSeconds) * airFactorOf(step.content, player);

  if (!isHeadUnderWater(player, step.worldOf(step.state), tuning)) {
    const refilled = player.airSeconds + (maxAirSeconds / air.refillSeconds) * STEP_SECONDS;
    updatePlayer(step, id, { maxAirSeconds, airSeconds: Math.min(maxAirSeconds, refilled) });
    // Sobald es Gegner gibt, darf dafür auch keiner in der Nähe sein.
    if (player.airSeconds >= maxAirSeconds) secure(step, player);
    return;
  }
  if (player.presence !== "here") return;

  const airSeconds = player.airSeconds - STEP_SECONDS;
  if (airSeconds > 0) {
    updatePlayer(step, id, { maxAirSeconds, airSeconds });
    if (player.airSeconds >= air.warningSeconds && airSeconds < air.warningSeconds) emit(step, "airLow", { player: id, airSeconds });
    return;
  }
  updatePlayer(step, id, { maxAirSeconds, airSeconds: 0 });
  blackOut(step, id, "air");
}

function interact(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  // Wer gerade ein Gespräch führt, tippt sich durch den Text und will nichts anderes auslösen.
  if (!player || step.state.dialogs.some(({ startedBy }) => startedBy === id)) return;
  const object = nearbyObject(step.content, step.state, step.worldOf(step.state), player);
  if (!object) return;
  emit(step, "objectUsed", { player: id, object: object.id });

  const { collectedPickups, foundVoices } = step.state.progress;
  if (object.kind === "pickup") {
    updateProgress(step, { collectedPickups: [...collectedPickups, object.id] });
    gather(step, id, object.contents);
    emit(step, "itemCollected", { player: id, ...object.contents, source: "pickup" });
  }
  if (object.kind === "voice") startTalk(step, id, object);
  if (object.kind === "voice" && !foundVoices.includes(object.voice)) {
    updateProgress(step, { foundVoices: [...foundVoices, object.voice] });
    emit(step, "voiceFound", { player: id, voice: object.voice });
  }
}
