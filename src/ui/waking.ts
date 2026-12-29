import texts from "../../content/texte/oberflaeche.json";

const { waking } = texts;
const DAY = { from: 5 * 60, to: 21 * 60 };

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
