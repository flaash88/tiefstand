import { debris, type Recipe } from "./matter";
import type { Track } from "./synth";

/**
 * Dünnes Wrackblech. Es scheppert: Viele schiefe Töne liegen eng beisammen und reiben sich, und sie klingen kurz, weil der Rost sie
 * schluckt. So hört man ohne hinzusehen, dass hier kein Holz liegt.
 */
const clatter = (track: Track, hertz: number, seconds: number, at = 0, gain = 1) =>
  track.ring({ at, gain, strike: 0.001, modes: [[hertz, seconds, 1], [hertz * track.vary(1.27, 0.04), seconds * 0.8, 0.85], [hertz * track.vary(1.83, 0.04), seconds * 0.6, 0.7], [hertz * track.vary(2.71, 0.04), seconds * 0.35, 0.4]] });

export const TIN_SOUNDS: Readonly<Record<`${"step" | "hit" | "break"}-metal`, Recipe>> = {
  // Die Platte gibt unter dem Stiefel nach und springt zurück.
  "step-metal": {
    level: 0.22,
    parts: [
      {
        seconds: 0.09,
        level: 0.9,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 90, decay: 0.045, attack: 0.008, gain: 0.9 });
          track.hiss({ from: 900, to: 600, decay: 0.03, attack: 0.006, gain: 0.6 });
        },
      },
      { at: 0.008, seconds: 0.2, level: 0.45, paint: (track) => clatter(track, track.vary(430, 0.08), 0.06) },
      { at: 0.07, seconds: 0.18, level: 0.25, paint: (track) => clatter(track, track.vary(560, 0.08), 0.05) },
    ],
  },
  // Ein Schlag auf die Kante, und die ganze Platte zittert nach.
  "hit-metal": {
    level: 0.4,
    parts: [
      {
        seconds: 0.07,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: 2100, to: 1100, decay: 0.014, gain: 0.8 });
          track.tone({ from: track.vary(420), to: 240, decay: 0.025, attack: 0.001, gain: 0.3 });
        },
      },
      { at: 0.001, seconds: 0.45, level: 1, paint: (track) => clatter(track, track.vary(860, 0.06), 0.15) },
      { at: 0.06, seconds: 0.35, level: 0.3, paint: (track) => debris(track, { over: 0.2, count: 6, low: 700, high: 2200, decay: 0.045 }) },
    ],
  },
  // Der Haufen rutscht auseinander: erst die große Platte, dann was darunter lag.
  "break-metal": {
    level: 0.52,
    parts: [
      {
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(190), to: 90, decay: 0.06, attack: 0.002, gain: 0.3 });
          clatter(track, track.vary(960, 0.06), 0.2);
        },
      },
      { at: 0.09, seconds: 0.5, level: 0.7, paint: (track) => { clatter(track, track.vary(1230, 0.08), 0.12); clatter(track, track.vary(1060, 0.08), 0.1, 0.11, 0.6); } },
      { at: 0.2, seconds: 0.6, level: 0.3, paint: (track) => debris(track, { over: 0.38, count: 10, low: 800, high: 2600, decay: 0.05 }) },
    ],
  },
};
