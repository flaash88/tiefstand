/** Länger wartet niemand auf das fertige Bild, dann beginnt das Spiel mit dem, was da ist. */
const MAX_LOADING_MS = 4000;
const REVEAL_MS = 350;
/** Das erste Bild der Welt dauert oft lang. Der Vorhang soll trotzdem sanft aufgehen. */
const FIRST_STEP_MS = 30;

/** Verdeckt die Welt, bis fertig ist, was man sieht. */
export interface Curtain {
  /** 1: ganz zu, 0: ganz offen. */
  readonly alpha: number;
  /** Von der Welt ist noch nichts zu sehen. */
  readonly isClosed: boolean;
  /** Einmal je Bild. `now` ist die Uhr in Millisekunden, denn die Bildzeit der Engine ist geglättet und geht nach. */
  update(now: number, isReady: boolean): void;
}

export function createCurtain(): Curtain {
  let since: number | null = null;
  let before = 0;
  /** Bilder seit dem Öffnen. */
  let frames = 0;
  let alpha = 1;
  return {
    get alpha() {
      return alpha;
    },
    get isClosed() {
      return frames === 0;
    },
    update(now, isReady) {
      since ??= now;
      const passed = now - before;
      before = now;
      if (frames === 0 && !isReady && now - since < MAX_LOADING_MS) return;
      frames++;
      alpha = Math.max(0, alpha - (frames <= 2 ? FIRST_STEP_MS : passed) / REVEAL_MS);
    },
  };
}
