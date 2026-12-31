/** Bis zu diesem Teil der Zeit rieselt es nur, dann löst es sich. */
const HANGS_UNTIL = 0.45;

export interface Fall {
  /** Wie viel des Wegs nach unten schon hinter ihm liegt, 0 bis 1. */
  readonly share: number;
  /** Wie deutlich der Boden unter ihm warnt, 0 bis 1. */
  readonly warning: number;
}

/** `total`: So lange dauert es vom Lösen bis zum Aufschlag. */
export function fallAt(secondsLeft: number, total: number): Fall {
  const passed = Math.min(1, Math.max(0, 1 - secondsLeft / total));
  if (passed === 0) return { share: 0, warning: 0 };
  return { share: (Math.max(0, passed - HANGS_UNTIL) / (1 - HANGS_UNTIL)) ** 2, warning: 0.5 + 0.5 * passed };
}

/** Eine Säule kommt aus der Decke. Erst ab dieser Bildzeile ist sie zu sehen, der Rest steckt noch im Fels. */
export const visibleFrom = (height: number, share: number): number => Math.round(height * (1 - share));
