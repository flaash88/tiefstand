import { bubble, debris, type Recipe } from "./matter";

/**
 * Handrad und Becken: eine Wanne, kein Meer. Die Schleuse im Riff hat Tiefe und Gewicht, hier gluckert es nah und hell, und wer
 * drei Schritte weitergeht, hört es schon kaum mehr.
 */
export type BasinSound = "wheel-turn" | "wheel-stuck" | "basin-drain" | "basin-fill" | "basin-empty" | "basin-full";

/** Der Zahn im Fuß des Rads. */
const cog = (hertz: number): readonly (readonly [number, number, number])[] => [
  [hertz, 0.034, 1],
  [hertz * 1.53, 0.022, 0.6],
  [hertz * 2.41, 0.012, 0.35],
];

export const BASIN_SOUNDS: Readonly<Record<BasinSound, Recipe>> = {
  // Es sitzt fest, gibt nach und läuft in seinen Zähnen weiter, immer langsamer.
  "wheel-turn": {
    takes: 3,
    level: 0.32,
    parts: [
      {
        seconds: 0.45,
        level: 0.5,
        paint: (track) => {
          const tone = track.vary(430, 0.05);
          track.call({ gain: 1, seconds: 0.34, from: tone * 0.9, top: tone * 1.3, to: tone * 1.12, formant: 1500, rough: 0.6 });
        },
      },
      {
        at: 0.16,
        seconds: 1.25,
        level: 1,
        paint: (track) => {
          let at = 0;
          for (let index = 0; index < 9; index++) {
            track.ring({ at, gain: 1 - index * 0.075, strike: 0.0014, modes: cog(track.vary(620, 0.05)) });
            at += track.vary(0.082 + index * 0.012, 0.08);
          }
        },
      },
      { at: 0.24, seconds: 1.1, level: 0.32, paint: (track) => track.hiss({ from: 340, to: 620, decay: 0.6, attack: 0.25, gain: 1, sharpness: 0.9 }) },
    ],
  },
  // Es kommt nichts mehr nach: ein Ruck, das Spiel in den Zähnen, dann ist Schluss.
  "wheel-stuck": {
    takes: 3,
    level: 0.32,
    parts: [
      { seconds: 0.25, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.0016, modes: cog(track.vary(600, 0.05)) }) },
      {
        at: 0.08,
        seconds: 0.35,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 92, decay: 0.09, attack: 0.002, gain: 0.8 });
          track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(310), 0.09, 1], [track.vary(505), 0.06, 0.6]] });
        },
      },
      { at: 0.2, seconds: 0.35, level: 0.3, paint: (track) => debris(track, { over: 0.2, count: 6, low: 700, high: 2100, decay: 0.02 }) },
    ],
  },
  // Beides wird übereinandergelegt, solange Wasser läuft, siehe `basin.ts`. Darum kommt und geht jedes Stück weich.
  "basin-drain": {
    takes: 5,
    level: 0.17,
    parts: [
      { seconds: 1.5, level: 0.7, paint: (track) => track.hiss({ from: track.vary(760, 0.1), to: 520, decay: 0.75, attack: 0.42, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.12,
        seconds: 1.35,
        level: 1,
        paint: (track) => {
          // Luft drängt durch das Gitter zurück: tiefe, runde Blasen in ungleichen Abständen.
          for (let at = 0.04; at < 1; at += 0.07 + track.random() * 0.12) bubble(track, at, 0.35 + 0.65 * track.random(), 330);
        },
      },
      { at: 0.2, seconds: 1.2, level: 0.3, paint: (track) => track.grains({ over: 0.9, count: 34, low: 900, high: 2600, decay: 0.014, gain: 1 }) },
    ],
  },
  "basin-fill": {
    takes: 5,
    level: 0.17,
    parts: [
      { seconds: 1.5, level: 0.8, paint: (track) => track.hiss({ from: track.vary(1250, 0.1), to: 1500, decay: 0.75, attack: 0.42, gain: 1, sharpness: 0.8 }) },
      { at: 0.1, seconds: 1.4, level: 0.8, paint: (track) => track.grains({ over: 1.05, count: 60, low: 1300, high: 3900, decay: 0.012, gain: 1 }) },
      {
        at: 0.2,
        seconds: 1.2,
        level: 0.7,
        paint: (track) => {
          for (let at = 0.03; at < 0.85; at += 0.1 + track.random() * 0.16) bubble(track, at, 0.3 + 0.7 * track.random(), 560);
        },
      },
    ],
  },
  // Der letzte Schluck. Klein und ein wenig unanständig, dann tropft es nur noch.
  "basin-empty": {
    takes: 3,
    level: 0.28,
    parts: [
      {
        seconds: 1.1,
        level: 1,
        paint: (track) => {
          for (let at = 0; at < 0.55; at += 0.055 + 0.06 * at + track.random() * 0.04) {
            const from = 260 + 330 * at + track.random() * 120;
            track.tone({ at, from, to: from * 1.5, decay: track.vary(0.07, 0.3), attack: 0.01, gain: 0.45 + 0.45 * track.random() });
          }
          track.tone({ at: 0.72, from: 240, to: 760, decay: 0.12, attack: 0.018, gain: 0.95 });
        },
      },
      { at: 0.05, seconds: 1, level: 0.25, paint: (track) => track.hiss({ from: 520, to: 1150, decay: 0.55, attack: 0.2, gain: 1, sharpness: 1.4 }) },
      {
        at: 1.15,
        seconds: 1.3,
        level: 0.3,
        paint: (track) => {
          for (const [at, gain] of [[0.05, 1], [0.42, 0.7], [0.95, 0.45]] as const) bubble(track, at, gain, 980);
        },
      },
    ],
  },
  // Randvoll: Das Wasser legt sich und schwappt einmal an die Mauer.
  "basin-full": {
    takes: 3,
    level: 0.22,
    parts: [
      { seconds: 0.9, level: 1, paint: (track) => track.hiss({ from: track.vary(1100), to: 420, decay: 0.42, attack: 0.1, gain: 1, sharpness: 1 }) },
      { at: 0.3, seconds: 0.9, level: 0.6, paint: (track) => track.hiss({ from: track.vary(560), to: 860, decay: 0.4, attack: 0.18, gain: 1, sharpness: 1.1 }) },
      {
        at: 0.12,
        seconds: 0.8,
        level: 0.4,
        paint: (track) => {
          for (const [at, gain] of [[0.02, 0.8], [0.24, 1], [0.5, 0.5]] as const) bubble(track, at, gain, 700);
        },
      },
    ],
  },
};
