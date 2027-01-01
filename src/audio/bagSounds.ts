/** Klänge der Tasche. */
import type { Recipe } from "./matter";

export type BagSound = "stow";

export const BAG_SOUNDS: Readonly<Record<BagSound, Recipe>> = {
  // Ablegen in Tasche und Truhe: ein weicher Griff in Tuch, kurz und leise, denn er kommt oft.
  stow: {
    tuned: true,
    level: 0.15,
    parts: [
      { seconds: 0.03, level: 0.35, paint: (track) => track.ring({ gain: 0.5, strike: 0.002, modes: [[track.vary(980), 0.012, 1]] }) },
      { at: 0.004, seconds: 0.11, level: 1, paint: (track) => track.tone({ from: track.vary(210), to: 120, decay: 0.035, gain: 0.7 }) },
      { at: 0.016, seconds: 0.1, level: 0.5, paint: (track) => track.ring({ gain: 0.5, strike: 0.004, modes: [[track.vary(420), 0.03, 1]] }) },
    ],
  },
};
