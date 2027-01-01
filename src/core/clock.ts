import { MINUTES_PER_DAY, STEP_SECONDS, type ClockState, type GameContent } from "../contracts";
import { isClockHeld } from "./bossFate";
import { regrow } from "./regrowth";
import { advanceSleep } from "./sleeping";
import { emit, type Step } from "./step";
import { refillBasins } from "./water";

const MINUTES_PER_HOUR = 60;

/** So viele Minuten vergehen auf der Uhr in einer echten Sekunde. Am ersten Abend weniger, damit man vor dem Pegeldienst schon etwas erlebt hat. */
function minutesPerSecond({ tuning }: GameContent, { day, minuteOfDay }: ClockState): number {
  const { dayLengthSeconds, startMinuteOfDay, firstEvening } = tuning.time;
  const isSlow = firstEvening && day === 1 && minuteOfDay >= startMinuteOfDay && minuteOfDay < firstEvening.until;
  return isSlow ? (firstEvening.until - startMinuteOfDay) / firstEvening.seconds : MINUTES_PER_DAY / dayLengthSeconds;
}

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
  const later = minuteOfDay + minutesPerSecond(step.content, step.state.clock) * STEP_SECONDS;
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
