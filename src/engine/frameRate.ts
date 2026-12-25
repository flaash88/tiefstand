const WINDOW_MS = 1000;
/** Wer so lange kein Bild zeigt, ist im Hintergrund und ruckelt nicht. */
const AWAY_MS = 2000;

export interface FrameRate {
  /** `now` in Millisekunden, einmal je gezeichnetem Bild. */
  add(now: number): void;
  read(): { readonly perSecond: number; readonly longestMs: number };
}

export function createFrameRate(): FrameRate {
  let times: number[] = [];
  return {
    add(now) {
      if (now - (times.at(-1) ?? now) > AWAY_MS) times = [];
      times.push(now);
      while (now - (times[0] ?? now) > WINDOW_MS + 0.5) times.shift();
    },
    read() {
      const lengths = times.slice(1).map((time, i) => time - (times[i] ?? time));
      const total = lengths.reduce((sum, length) => sum + length, 0);
      return { perSecond: total > 0 ? Math.round((lengths.length * 1000) / total) : 0, longestMs: Math.round(Math.max(0, ...lengths)) };
    },
  };
}
