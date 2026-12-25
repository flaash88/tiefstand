import { IDLE_INPUT, STEP_SECONDS, type GameContent, type InputFrame, type PlayerId, type PlayerState } from "../contracts";
import { build, mine } from "./digging";
import { addItems, bestTool } from "./inventory";
import { isHeadUnderWater, isSwimming, movePlayer } from "./movement";
import { nearbyObject } from "./objects";
import { emit, findPlayer, updatePlayer, updateProgress, type Step } from "./step";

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
    selectedPlaceable: null,
    control: { lastInput: IDLE_INPUT, airborneSeconds: 0, jumpBufferSeconds: 0, mining: null },
  };
}

export function spawnPoint(map: GameContent["map"]): PlayerState["position"] {
  const spawns = map.objects.filter((object) => object.kind === "spawn");
  const [spawn] = spawns;
  if (spawn === undefined || spawns.length > 1) {
    throw new Error(`Karte ${map.id}: genau ein Objekt "spawn" nötig, gefunden: ${spawns.length}`);
  }
  return { x: spawn.x + 0.5, y: spawn.y + 1 };
}

/** Alles, was ein Spieler in einem Schritt mit seiner Eingabe tut. Spieler sind nacheinander dran, so bekommt jedes Ding nur einer. */
export function stepPlayer(step: Step, before: PlayerState, input: InputFrame): void {
  const { id } = before;
  const { player: tuning } = step.content.tuning;
  const world = step.worldOf(step.state);

  const move = movePlayer(before, input, world, tuning, STEP_SECONDS);
  updatePlayer(step, id, move.player);
  if (move.jumped) emit(step, "playerJumped", { player: id });
  if (move.landingSpeed !== null) emit(step, "playerLanded", { player: id, speed: move.landingSpeed });

  breathe(step, id);

  const swimsNow = findPlayer(step.state, id);
  const wasSwimming = isSwimming(before, world, tuning);
  if (swimsNow && isSwimming(swimsNow, world, tuning) !== wasSwimming) {
    emit(step, wasSwimming ? "playerLeftWater" : "playerEnteredWater", { player: id });
  }

  const { lastInput } = before.control;
  if (input.interact && !lastInput.interact) interact(step, id);
  mine(step, id, input);
  if (input.build && !lastInput.build) build(step, id);
}

function breathe(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const { air, player: tuning } = step.content.tuning;
  const maxAirSeconds = air.baseSeconds + bestTool(step.content, player.inventory, "airBonusSeconds");

  if (!isHeadUnderWater(player, step.worldOf(step.state), tuning)) {
    const refilled = player.airSeconds + (maxAirSeconds / air.refillSeconds) * STEP_SECONDS;
    updatePlayer(step, id, { maxAirSeconds, airSeconds: Math.min(maxAirSeconds, refilled) });
    return;
  }
  if (player.presence !== "here") return;

  const airSeconds = player.airSeconds - STEP_SECONDS;
  if (airSeconds > 0) {
    updatePlayer(step, id, { maxAirSeconds, airSeconds });
    if (player.airSeconds >= air.warningSeconds && airSeconds < air.warningSeconds) emit(step, "airLow", { player: id, airSeconds });
    return;
  }
  // Ohnmächtig: Man wacht im Hafen auf und behält alles. Der Weg zurück ist Strafe genug.
  updatePlayer(step, id, {
    maxAirSeconds,
    airSeconds: maxAirSeconds,
    position: spawnPoint(step.content.map),
    velocity: { x: 0, y: 0 },
    pose: "idle",
    control: { ...player.control, mining: null },
  });
  emit(step, "airDepleted", { player: id });
}

function interact(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  // Wer gerade ein Gespräch führt, tippt sich durch den Text und will nichts anderes auslösen.
  if (!player || step.state.dialogs.some(({ startedBy }) => startedBy === id)) return;
  const object = nearbyObject(step.content, step.state, player);
  if (!object) return;
  emit(step, "objectUsed", { player: id, object: object.id });

  const { collectedPickups, foundVoices } = step.state.progress;
  if (object.kind === "pickup") {
    updateProgress(step, { collectedPickups: [...collectedPickups, object.id] });
    updatePlayer(step, id, { inventory: addItems(player.inventory, object.contents) });
    emit(step, "itemCollected", { player: id, ...object.contents, source: "pickup" });
  }
  if (object.kind === "voice" && !foundVoices.includes(object.voice)) {
    updateProgress(step, { foundVoices: [...foundVoices, object.voice] });
    emit(step, "voiceFound", { player: id, voice: object.voice });
  }
}
