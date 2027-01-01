import { clink, debris, groanWood, type Recipe } from "./matter";
import type { Track } from "./synth";

/**
 * Werkbank und Esse zum Hinstellen. Die Bank ist Holz und kleines Eisen, trocken und nah. Die Esse ist Stein, Luft und Feuer: Sie
 * atmet, und wer danebensteht, hört sie auch, wenn niemand arbeitet.
 */
export type BenchSound =
  | "bench-set"
  | "bench-open"
  | "bench-work"
  | "bench-grown"
  | "forge-set"
  | "forge-open"
  | "forge-work"
  | "forge-grown"
  | "forge-crackle";

type Modes = readonly (readonly [hertz: number, seconds: number, gain: number])[];
const wood = (hertz: number, seconds: number): Modes => [[hertz, seconds, 1], [hertz * 1.62, seconds * 0.7, 0.6], [hertz * 2.71, seconds * 0.35, 0.4]];
const stone = (hertz: number, seconds: number): Modes => [[hertz, seconds, 1], [hertz * 1.83, seconds * 0.6, 0.7], [hertz * 3.1, seconds * 0.3, 0.35]];
/** Ein Amboss singt, aber kurz: Auf ihm liegt noch das Werkstück. */
const anvil = (hertz: number, seconds: number): Modes => [[hertz, seconds, 1], [hertz * 2.32, seconds * 0.7, 0.55], [hertz * 3.74, seconds * 0.4, 0.3]];
const tool: Modes = [[1180, 0.03, 1], [1735, 0.02, 0.7], [2750, 0.013, 0.4]];

/** Ein Zug mit der Säge: viele kleine Zähne. */
const saw = (track: Track, at: number, low: number, high: number) => {
  for (let tooth = 0; tooth < 22; tooth++) track.grains({ at: at + tooth * 0.0085, over: 0.006, count: 2, low, high, decay: 0.006, gain: Math.sin(((tooth + 1) / 23) * Math.PI) });
  track.hiss({ at, from: low, to: high, decay: 0.16, attack: 0.05, gain: 0.35, sharpness: 0.9 });
};

/** Das Feuer bekommt Luft: erst der Balg, dann die Flamme. */
const surge = (at: number, level: number, seconds: number): Recipe["parts"][number] => ({
  at,
  seconds: seconds + 0.25,
  level,
  paint: (track) => {
    track.hiss({ from: 210, to: 620, decay: seconds, attack: seconds * 0.35, gain: 1, sharpness: 0.7 });
    track.hiss({ at: seconds * 0.25, from: 90, to: 150, decay: seconds * 0.8, attack: seconds * 0.3, gain: 0.8, sharpness: 1.2 });
  },
});

export const BENCH_SOUNDS: Readonly<Record<BenchSound, Recipe>> = {
  // Erst die eine Seite, dann die andere, und das Werkzeug rutscht nach.
  "bench-set": {
    takes: 2,
    level: 0.44,
    parts: [
      {
        seconds: 0.45,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(124), to: 62, decay: 0.16, attack: 0.002, gain: 0.7 });
          track.ring({ gain: 0.8, strike: 0.0025, modes: wood(track.vary(190), 0.1) });
          track.ring({ at: 0.15, gain: 1, strike: 0.0025, modes: wood(track.vary(168), 0.12) });
        },
      },
      { at: 0.17, seconds: 0.35, level: 0.45, paint: (track) => debris(track, { over: 0.22, count: 7, low: 700, high: 2200, decay: 0.03 }) },
      { at: 0.3, seconds: 0.3, level: 0.3, paint: (track) => groanWood(track, 0.16, [60, 30], [[track.vary(340), 0.03, 1], [track.vary(700), 0.02, 0.5]]) },
    ],
  },
  // Ein Werkzeug vom Haken, einmal auf die Platte geklopft.
  "bench-open": {
    takes: 3,
    level: 0.28,
    parts: [
      { seconds: 0.12, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: tool.map(([hertz, seconds, gain]) => [track.vary(hertz), seconds, gain]) }) },
      { at: 0.12, seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: wood(track.vary(285), 0.065) }) },
      { at: 0.17, seconds: 0.22, level: 0.3, paint: (track) => track.hiss({ from: 760, to: 380, decay: 0.1, attack: 0.02, gain: 1, sharpness: 0.9 }) },
    ],
  },
  // Zwei Züge mit der Säge, dann sitzt es mit zwei Schlägen.
  "bench-work": {
    takes: 3,
    level: 0.34,
    parts: [
      {
        seconds: 0.48,
        level: 0.5,
        paint: (track) => {
          // Hin heller als zurück.
          saw(track, 0, 1100, 2100);
          saw(track, 0.2, 800, 1500);
        },
      },
      {
        at: 0.45,
        seconds: 0.4,
        level: 1,
        paint: (track) => {
          for (const [at, gain, hertz] of [[0, 0.75, 262], [0.15, 1, 244]] as const) track.ring({ at, gain, strike: 0.0016, modes: wood(track.vary(hertz, 0.04), 0.075) });
        },
      },
      { at: 0.62, seconds: 0.25, level: 0.25, paint: (track) => debris(track, { over: 0.14, count: 5, low: 900, high: 2400, decay: 0.018 }) },
    ],
  },
  // Drei Schläge, jeder ein Stück höher, und oben geht die Lampe an.
  "bench-grown": {
    takes: 1,
    level: 0.46,
    parts: [
      {
        seconds: 0.75,
        level: 1,
        paint: (track) => {
          for (const [at, hertz] of [[0, 196], [0.18, 233], [0.36, 294]] as const) track.ring({ at, gain: 0.7 + at * 0.8, strike: 0.0016, modes: wood(hertz, 0.11) });
        },
      },
      { at: 0.1, seconds: 0.6, level: 0.25, paint: (track) => debris(track, { over: 0.4, count: 9, low: 700, high: 2300, decay: 0.025 }) },
      {
        at: 0.68,
        seconds: 0.6,
        level: 0.4,
        paint: (track) => {
          clink(track, 0, 0.9);
          track.tone({ at: 0.01, from: 587.33, decay: 0.45, attack: 0.004, gain: 0.55 });
          track.tone({ at: 0.01, from: 880, decay: 0.3, attack: 0.004, gain: 0.25 });
        },
      },
    ],
  },
  // Stein auf Stein, der Amboss zum Schluss, dann fängt die Kohle Feuer.
  "forge-set": {
    takes: 2,
    level: 0.5,
    parts: [
      {
        seconds: 0.6,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(92), to: 44, decay: 0.24, attack: 0.002, gain: 0.9 });
          track.ring({ gain: 0.9, strike: 0.003, modes: stone(track.vary(205), 0.07) });
          track.grains({ at: 0.02, over: 0.2, count: 24, low: 500, high: 1600, decay: 0.014, gain: 0.4 });
        },
      },
      { at: 0.26, seconds: 0.5, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.0012, modes: anvil(track.vary(560), 0.24) }) },
      surge(0.5, 0.6, 0.7),
    ],
  },
  // Ein Zug am Balg, und die Glut antwortet.
  "forge-open": {
    takes: 3,
    level: 0.32,
    parts: [
      { seconds: 0.25, level: 0.5, paint: (track) => groanWood(track, 0.14, [40, 70], [[track.vary(250), 0.035, 1], [track.vary(540), 0.02, 0.5]]) },
      surge(0.06, 1, 0.5),
      { at: 0.3, seconds: 0.5, level: 0.3, paint: (track) => track.grains({ over: 0.4, count: 9, low: 1300, high: 3400, decay: 0.006, gain: 1 }) },
    ],
  },
  // Zwei Schläge auf dem Amboss, dann ins Wasser.
  "forge-work": {
    takes: 3,
    level: 0.42,
    parts: [
      {
        seconds: 0.75,
        level: 1,
        paint: (track) => {
          for (const [at, gain, hertz] of [[0, 0.8, 655], [0.24, 1, 640]] as const) {
            track.ring({ at, gain, strike: 0.001, modes: anvil(track.vary(hertz, 0.02), 0.34) });
            track.tone({ at, from: 170, to: 80, decay: 0.07, attack: 0.0015, gain: gain * 0.7 });
          }
        },
      },
      { at: 0.24, seconds: 0.3, level: 0.2, paint: (track) => track.grains({ over: 0.2, count: 14, low: 2200, high: 4600, decay: 0.005, gain: 1 }) },
      {
        at: 0.58,
        seconds: 0.95,
        level: 0.55,
        paint: (track) => {
          track.hiss({ from: 3600, to: 900, decay: 0.75, attack: 0.02, gain: 1, sharpness: 0.5 });
          track.hiss({ at: 0.03, from: 420, to: 240, decay: 0.4, attack: 0.04, gain: 0.5, sharpness: 1.4 });
        },
      },
    ],
  },
  // Schwerer Stein kommt dazu, Eisen schließt ihn ein, und das Feuer zieht zum ersten Mal richtig durch.
  "forge-grown": {
    takes: 1,
    level: 0.52,
    parts: [
      {
        seconds: 0.7,
        level: 1,
        paint: (track) => {
          track.tone({ from: 84, to: 46, decay: 0.26, attack: 0.002, gain: 0.8 });
          for (const [at, hertz] of [[0, 190], [0.2, 226]] as const) track.ring({ at, gain: 0.9, strike: 0.003, modes: stone(hertz, 0.08) });
          track.grains({ over: 0.4, count: 30, low: 450, high: 1500, decay: 0.014, gain: 0.35 });
        },
      },
      { at: 0.42, seconds: 0.7, level: 0.55, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: anvil(587, 0.42) }) },
      surge(0.6, 0.9, 1.1),
    ],
  },
  // Kohle springt. Kurz und leise, jedes Mal anders.
  "forge-crackle": {
    takes: 5,
    level: 0.11,
    parts: [
      { seconds: 0.06, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1500, 0.35), 0.012, 1], [track.vary(2900, 0.3), 0.007, 0.6]] }) },
      { at: 0.03, seconds: 0.2, level: 0.6, paint: (track) => track.grains({ over: 0.14, count: 3 + Math.floor(track.random() * 5), low: 1200, high: 3600, decay: 0.006, gain: 1 }) },
      { at: 0.02, seconds: 0.3, level: 0.5, paint: (track) => track.hiss({ from: track.vary(300), to: 180, decay: 0.2, attack: 0.03, gain: 1, sharpness: 0.9 }) },
    ],
  },
};
