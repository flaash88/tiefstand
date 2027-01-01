import { MINUTES_PER_DAY, STEP_SECONDS, type BedObject, type ClockState, type CommandFailure, type GameContent, type GameState, type PlayerId, type PlayerState, type SleepState, type SleepTuning, type SleepUntil } from "../contracts";
import { isClockHeld } from "./bossFate";
import { rested } from "./fighter";
import { EPSILON } from "./geometry";
import { isInReach, isPresent } from "./objects";
import { nearbyRestPlace } from "./resting";
import { emit, updatePlayer, type Step } from "./step";
import { isThreatened } from "./stranded";
import type { World } from "./world";
import { endWork } from "./workEnd";

/** So viel vom ganzen Leben bringt eine Nacht am Rastplatz. */
const DOZE_SHARE = 0.5;

/** Schläft jetzt niemand ein, weil die Welt gerade etwas vorhat? */
const isBusy = (state: GameState, id: PlayerId) =>
  isThreatened(state, id) || state.water.lowering !== null || isClockHeld(state) || state.dialogs.some(({ startedBy }) => startedBy === id) || Boolean(state.players.find((player) => player.id === id)?.rope);

/**
 * Was ohne eigene Wahl als Nächstes kommt. Während des Pegeldienstes nichts: Den verschläft man nie aus Versehen. Am Rastplatz geht es
 * nur bis zum Morgen, darum tagsüber gar nicht.
 */
function nextWaking({ morning, evening, dutyEnds }: SleepTuning, { minuteOfDay }: ClockState, isBed: boolean): SleepUntil | null {
  if (minuteOfDay >= dutyEnds || minuteOfDay < morning) return "morning";
  return isBed && minuteOfDay < evening ? "evening" : null;
}

/** Was `interact` hier bewirkt, siehe `PlayerFocus.sleepsUntil`. */
export function sleepsUntil(content: GameContent, state: GameState, player: PlayerState, bed: boolean): SleepUntil | null {
  const { sleep } = content.tuning.time;
  if (!sleep || isBusy(state, player.id) || !(bed || player.resting)) return null;
  return nextWaking(sleep, state.clock, bed);
}

export function lieDown(step: Step, id: PlayerId, place: SleepState["in"], isBed: boolean, until?: SleepUntil): void {
  if (!step.content.tuning.time.sleep || isBusy(step.state, id)) return;
  updatePlayer(step, id, { sleep: { in: place, isBed, seconds: 0, ...(until && { until }) }, resting: isBed ? null : place });
  emit(step, "playerLayDown", { player: id, isBed });
}

/** Der Befehl `sleep`: hinlegen, oder im Liegen noch umentscheiden. */
export function chooseSleep(step: Step, player: PlayerState, until: SleepUntil): CommandFailure | null {
  if (until !== "morning" && until !== "evening") return "unknownId";
  if (!step.content.tuning.time.sleep) return "notReady";
  if (player.sleep) {
    if (until === "evening" && !player.sleep.isBed) return "wrongPlace";
    updatePlayer(step, player.id, { sleep: { ...player.sleep, until } });
    return null;
  }
  if (isBusy(step.state, player.id)) return "notReady";
  const world = step.worldOf(step.state);
  const bed = nearbyBed(step.content, step.state, world, player);
  if (bed) {
    endWork(step, player.id, "left");
    lieDown(step, player.id, bed.id, true, until);
    return null;
  }
  const place = until === "morning" ? nearbyRestPlace(step.content, step.state, world, player) : null;
  if (!place) return "wrongPlace";
  endWork(step, player.id, "left");
  updatePlayer(step, player.id, { restPlace: place.id });
  lieDown(step, player.id, place.id, false, until);
  return null;
}

const nearbyBed = (content: GameContent, state: GameState, world: World, player: PlayerState): BedObject | undefined =>
  content.map.objects.find((object): object is BedObject => object.kind === "bed" && isPresent(state, object) && isInReach(content, world, player, object));

/** Wer gerade zählt: alle, die nicht ausgestiegen sind. */
const sleepersOf = ({ players }: GameState) => players.filter(({ presence }) => presence !== "gone");

/** Die Uhrzeit, zu der alle aufwachen. `null`: Noch ist jemand auf, oder es ist Pegeldienst. */
function wakingTime(content: GameContent, state: GameState): ClockState | null {
  const { sleep: tuning } = content.tuning.time;
  if (!tuning || state.water.lowering || isClockHeld(state)) return null;
  const { day, minuteOfDay } = state.clock;
  const minutes = sleepersOf(state).map(({ sleep }) => {
    const until = sleep && (sleep.until ?? nextWaking(tuning, state.clock, sleep.isBed));
    if (!until) return null;
    const target = tuning[until];
    return target > minuteOfDay ? target : target + MINUTES_PER_DAY;
  });
  const known = minutes.filter((minute) => minute !== null);
  if (known.length === 0 || known.length < minutes.length) return null;
  const earliest = Math.min(...known);
  return earliest < MINUTES_PER_DAY ? { day, minuteOfDay: earliest } : { day: day + 1, minuteOfDay: earliest - MINUTES_PER_DAY };
}

/** Wie weit alle schon eingeschlafen sind, 0 bis 1. Bei 1 springt die Zeit. Danach wird das Bild dunkel. */
export function drowsiness(content: GameContent, state: GameState): number {
  const { sleep } = content.tuning.time;
  if (!sleep || !wakingTime(content, state)) return 0;
  return Math.min(1, ...sleepersOf(state).map((player) => (player.sleep?.seconds ?? 0) / sleep.fallAsleepSeconds));
}

/** Lässt alle Liegenden tiefer schlafen. Schlafen alle, springt die Zeit und jeder steht ausgeruht auf. Liefert, ob das eben geschehen ist. */
export function advanceSleep(step: Step): boolean {
  const { content } = step;
  const { sleep: tuning } = content.tuning.time;
  if (!tuning) return false;
  const to = wakingTime(content, step.state);
  for (const { id, sleep } of step.state.players) {
    // Wer noch auf den anderen oder das Ende des Pegeldienstes wartet, liegt wach. So wird es für beide gleichzeitig dunkel.
    if (sleep && to) updatePlayer(step, id, { sleep: { ...sleep, seconds: sleep.seconds + STEP_SECONDS } });
  }
  if (!to || drowsiness(content, step.state) < 1 - EPSILON) return false;
  const from = step.state.clock;
  step.state = { ...step.state, clock: to };
  for (const { id, fighter, sleep } of step.state.players) {
    if (!sleep) continue;
    const health = fighter && Math.min(fighter.maxHealth, fighter.health + fighter.maxHealth * DOZE_SHARE);
    updatePlayer(step, id, { sleep: null, resting: null, ...(fighter && { fighter: sleep.isBed ? rested(fighter) : { ...fighter, health: health ?? fighter.health } }) });
  }
  emit(step, "timeSlept", { from, to });
  return true;
}
