import { debris, type Recipe } from "./matter";
import type { Track } from "./synth";

/**
 * Kalkspat. Er klingt wie nichts sonst im Riff: nicht dumpf wie Fels und nicht brüchig wie Koralle, sondern gläsern. So weiß man auch im
 * Dunkeln, dass man die Ader trifft. Die Töne sind schief zueinander, sonst klänge es wie das Zeichen für etwas Gefundenes.
 */
const splinter = (track: Track, hertz: number, seconds: number, at = 0, gain = 1) =>
  track.ring({ at, gain, strike: 0.0008, modes: [[hertz, seconds, 1], [hertz * track.vary(1.52, 0.03), seconds * 0.7, 0.7], [hertz * track.vary(2.63, 0.03), seconds * 0.4, 0.4]] });

export const CALCITE_SOUNDS: Readonly<Record<`${"step" | "hit" | "break"}-crystal`, Recipe>> = {
  // Unter dem Stiefel ist es vor allem Stein, obenauf knirscht es fein.
  "step-crystal": {
    level: 0.25,
    parts: [
      {
        seconds: 0.07,
        level: 0.9,
        paint: (track) => {
          track.tone({ from: track.vary(165), to: 85, decay: 0.035, attack: 0.002, gain: 0.8 });
          track.hiss({ from: 1500, to: 700, decay: 0.022, gain: 0.8 });
        },
      },
      { at: 0.004, seconds: 0.2, level: 0.6, paint: (track) => splinter(track, track.vary(1260, 0.1), 0.11) },
      { at: 0.025, seconds: 0.2, level: 0.35, paint: (track) => track.grains({ over: 0.12, count: 9, low: 2300, high: 5200, decay: 0.008, gain: 1 }) },
    ],
  },
  // Der Pickel trifft Fels, der Kristall darin antwortet.
  "hit-crystal": {
    level: 0.5,
    // Mit jedem Schlag wird es höher. Das hört man nur, wenn der Ton sonst kaum streut.
    tuned: true,
    parts: [
      {
        seconds: 0.09,
        level: 0.9,
        paint: (track) => {
          track.tone({ from: track.vary(230), to: 105, decay: 0.045, attack: 0.0015, gain: 0.8 });
          track.hiss({ from: 2600, to: 1300, decay: 0.014, gain: 0.7 });
        },
      },
      {
        at: 0.002,
        seconds: 1.15,
        level: 0.8,
        paint: (track) => {
          const hertz = track.vary(1390, 0.015);
          splinter(track, hertz, 0.95);
          splinter(track, hertz * track.vary(1.19, 0.03), 0.6, 0.012, 0.6);
        },
      },
      { at: 0.045, seconds: 0.4, level: 0.28, paint: (track) => debris(track, { over: 0.28, count: 7, low: 2100, high: 4700, decay: 0.03 }) },
    ],
  },
  // Die Ader gibt nach, und die Splitter springen hell über den Boden.
  "break-crystal": {
    level: 0.64,
    parts: [
      {
        seconds: 0.24,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 62, decay: 0.13, attack: 0.002, gain: 1 });
          track.hiss({ from: 2900, to: 900, decay: 0.05, gain: 0.8 });
          for (let index = 0; index < 4; index++) splinter(track, track.vary(1050, 0.25), 0.09, index * track.vary(0.014, 0.5), 0.8 - index * 0.13);
        },
      },
      { at: 0.03, seconds: 0.95, level: 0.75, paint: (track) => debris(track, { over: 0.5, count: 15, low: 1150, high: 3900, decay: 0.2 }) },
      { at: 0.18, seconds: 0.95, level: 0.26, paint: (track) => track.grains({ over: 0.75, count: 34, low: 2600, high: 6000, decay: 0.012, gain: 1 }) },
    ],
  },
};
