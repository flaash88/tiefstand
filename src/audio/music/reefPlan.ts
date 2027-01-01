import { LAST_NOTE } from "./conductor";
import type { Hour } from "./dayPlan";

/** Wann unterwegs im Riff ein ganzes Stück erklingt: am Tag zwei- bis dreimal. Abends und nachts gehört es den Geräuschen. */

/** Wer aufbricht, hört erst einmal nur das Meer. In Sekunden, gezählt nur, solange man draußen ist. */
const [FIRST_FROM, FIRST_TO] = [30, 60];
/** Zwischen dem Ende eines Stücks und dem Anfang des nächsten. */
const [AGAIN_FROM, AGAIN_TO] = [45, 70];
const DAWN = 5 * 60;
const NEWS_MINUTE = 19 * 60;
const MINUTES_PER_DAY = 24 * 60;
/** So viele Sekunden vorher wird es gerechnet. */
const AHEAD = 30;
/** So viel Luft bleibt zwischen dem letzten Ton und der Stille vor 19 Uhr, in Sekunden. */
const MARGIN = 5;

export interface ReefPlan {
  /** Es ist bald so weit, und bis 19 Uhr reicht die Zeit noch. */
  wants(hour: Hour): boolean;
  /** Lässt draußen Zeit vergehen, in der kein Stück klingt. `true`: Jetzt beginnt es. `silence`: So viele Sekunden Stille stehen mindestens noch aus. */
  advance(seconds: number, silence: number, hour: Hour, isReady: boolean): boolean;
}

/** `length`: So viele Sekunden dauert das Stück. */
export function createReefPlan(random: () => number, length: number): ReefPlan {
  const between = (from: number, to: number) => from + (to - from) * random();
  let wait = between(FIRST_FROM, FIRST_TO);
  const fits = ({ minuteOfDay, dayLengthSeconds }: Hour) =>
    minuteOfDay >= DAWN && ((NEWS_MINUTE - minuteOfDay) / MINUTES_PER_DAY) * dayLengthSeconds > length + LAST_NOTE + MARGIN;
  return {
    wants: (hour) => wait <= AHEAD && fits(hour),
    advance(seconds, silence, hour, isReady) {
      wait = Math.max(wait - seconds, silence);
      if (wait > 0 || !isReady || !fits(hour)) return false;
      wait = between(AGAIN_FROM, AGAIN_TO);
      return true;
    },
  };
}
