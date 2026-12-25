import { MINUTES_PER_DAY, STEP_SECONDS } from "../contracts";
import { emit, type Step } from "./step";

const MINUTES_PER_HOUR = 60;

/** Stellt die Uhr der Spielwelt weiter und meldet jede volle Stunde. */
export function advanceClock(step: Step): void {
  const { day, minuteOfDay } = step.state.clock;
  const later = minuteOfDay + (MINUTES_PER_DAY / step.content.tuning.time.dayLengthSeconds) * STEP_SECONDS;
  const clock = later < MINUTES_PER_DAY ? { day, minuteOfDay: later } : { day: day + 1, minuteOfDay: later - MINUTES_PER_DAY };
  step.state = { ...step.state, clock };
  const hour = Math.floor(clock.minuteOfDay / MINUTES_PER_HOUR);
  if (hour !== Math.floor(minuteOfDay / MINUTES_PER_HOUR)) emit(step, "hourStruck", { day: clock.day, hour });
}
