import type { BossState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";

const { waking, bossAdvice } = texts;
const DAY = { from: 5 * 60, to: 21 * 60 };

/** Nach so vielen Niederlagen weiß jemand im Riff Rat. */
export const ADVICE_AFTER = 3;

export interface Waking {
  readonly cause: keyof typeof waking;
  /** Es ist etwas unten geblieben. */
  readonly hasBundle: boolean;
  readonly minuteOfDay: number;
  /** Im Hafen und nicht an einem Rastplatz. */
  readonly isHome: boolean;
}

/**
 * Der Satz beim Aufwachen. Erst kommen die, die nur jetzt passen, dann die für immer, und keiner zweimal, bevor nicht alle
 * dran waren. `told` nennt die schon gezeigten, der letzte steht am Ende. `seed` entscheidet unter gleich guten.
 */
export function wakingLine({ cause, hasBundle, minuteOfDay, isHome }: Waking, told: readonly string[], seed: number): string {
  const { always, home, bundle, night } = waking[cause];
  const isNight = minuteOfDay < DAY.from || minuteOfDay >= DAY.to;
  const pools = [...(hasBundle ? [bundle] : []), ...(isNight ? [night] : []), isHome ? [...always, ...home] : always];
  for (const pool of pools) {
    // Der erste sagt am klarsten, was gerade passiert ist.
    if (pool[0] !== undefined && !pool.some((line) => told.includes(line))) return pool[0];
    const fresh = pool.filter((line) => !told.includes(line));
    const line = fresh[seed % fresh.length];
    if (line !== undefined) return line;
  }
  return pools.flat().reduce((oldest, line) => (told.lastIndexOf(line) < told.lastIndexOf(oldest) ? line : oldest));
}

/** Wer zum dritten Mal am selben Boss scheitert, erfährt beim Aufwachen, wen er fragen kann. Danach jedes dritte Mal wieder. */
export function adviceLine(before: readonly BossState[] = [], now: readonly BossState[] = []): string | undefined {
  const advice: Readonly<Record<string, string>> = bossAdvice;
  const beatenBy = now.find(({ id, losses, lost }) => {
    // Gezählt wird, sobald niemand mehr in der Arena liegt. Das kann im selben Moment sein oder gleich danach.
    const times = losses + (lost ? 1 : 0);
    return times > (before.find((boss) => boss.id === id)?.losses ?? 0) && times % ADVICE_AFTER === 0;
  });
  return beatenBy && advice[beatenBy.boss];
}
