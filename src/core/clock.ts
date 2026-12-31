import { MINUTES_PER_DAY, STEP_SECONDS } from "../contracts";
import { isClockHeld } from "./bossFate";
import { regrow } from "./regrowth";
import { advanceSleep } from "./sleeping";
import { emit, type Step } from "./step";
import { refillBasins } from "./water";

const MINUTES_PER_HOUR = 60;

/** Stellt die Uhr der Spielwelt weiter, meldet jede volle Stunde und lässt mit dem neuen Tag nachwachsen, was so weit ist. */
export function advanceClock(step: Step): void {
  if (isClockHeld(step.state)) return;
  const { day } = step.state.clock;
  if (advanceSleep(step)) {
    const { clock } = step.state;
    if (clock.day !== day) dawn(step);
    // Was verschlafen ist, schlägt nicht nach. Wer zur vollen Stunde aufwacht, hört sie.
    if (clock.minuteOfDay % MINUTES_PER_HOUR === 0) emit(step, "hourStruck", { day: clock.day, hour: clock.minuteOfDay / MINUTES_PER_HOUR });
    return;
  }
  const { minuteOfDay } = step.state.clock;
  const later = minuteOfDay + (MINUTES_PER_DAY / step.content.tuning.time.dayLengthSeconds) * STEP_SECONDS;
  const clock = later < MINUTES_PER_DAY ? { day, minuteOfDay: later } : { day: day + 1, minuteOfDay: later - MINUTES_PER_DAY };
  step.state = { ...step.state, clock };
  const hour = Math.floor(clock.minuteOfDay / MINUTES_PER_HOUR);
  if (clock.day !== day) dawn(step);
  if (hour !== Math.floor(minuteOfDay / MINUTES_PER_HOUR)) emit(step, "hourStruck", { day: clock.day, hour });
}

/** Was ein neuer Tag mitbringt. */
function dawn(step: Step): void {
  regrow(step);
  refillBasins(step);
}
