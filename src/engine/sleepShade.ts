/** So lange bleibt es nach dem Sprung mindestens dunkel, sonst wirkt die Nacht wie ein Blinzeln. */
const NIGHT_SECONDS = 0.5;
/** Länger wartet niemand auf den fertig gemalten Morgen. */
const MAX_NIGHT_SECONDS = 2;
const DAWN_SECONDS = 1.2;
/** Wer doch wieder aufsteht, sieht gleich wieder. */
const RISE_SECONDS = 0.3;

export interface SleepShade {
  /** 0: nichts davon zu sehen, 1: ganz dunkel. */
  readonly alpha: number;
  /** Die Zeit ist eben gesprungen. */
  wake(): void;
  /** Einmal je Bild. `drowsiness` ist, wie weit alle schon schlafen, 0 bis 1. */
  update(seconds: number, drowsiness: number, isReady: boolean): void;
}

/** Wird beim Einschlafen dunkel und geht erst am neuen Morgen wieder auf. */
export function createSleepShade(): SleepShade {
  let alpha = 0;
  /** Sekunden seit dem Sprung. `null`: Es ist keiner in der Nähe. */
  let night: number | null = null;
  return {
    get alpha() {
      return alpha;
    },
    wake() {
      alpha = 1;
      night = 0;
    },
    update(seconds, drowsiness, isReady) {
      if (night !== null) {
        night += seconds;
        const isDark = night < NIGHT_SECONDS || (!isReady && night < MAX_NIGHT_SECONDS);
        if (!isDark) alpha = Math.max(0, alpha - seconds / DAWN_SECONDS);
        if (alpha === 0) night = null;
        return;
      }
      // Erst zögernd, dann schnell, wie bei der Ohnmacht.
      alpha = Math.max(drowsiness ** 1.6, alpha - seconds / RISE_SECONDS);
      if (alpha < 0.001) alpha = 0;
    },
  };
}
