import { debris, groanWood, type Recipe } from "./matter";

/**
 * Das Ruderblatt, siehe SPIELBUCH.md, Abschnitt 11. Breites, trockenes Holz: Es pfeift nicht wie der Haken und wuchtet nicht wie
 * der Hammer, es flattert und klatscht. Beim Abfangen ist es einen Augenblick lang der lauteste Klang im Kampf, denn da hat man
 * alles richtig gemacht.
 */
export type OarSound = "raise-oar" | "swing-oar" | "miss-oar" | "bite-oar" | "guard-oar" | "caught-oar" | "counter-oar";

/** Hohl und trocken: ein Brett, auf das jemand klopft. Die Töne liegen schief zueinander, sonst klänge es nach Marimba. */
const board = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.79, seconds * 0.7, 0.7],
  [hertz * 2.93, seconds * 0.4, 0.45],
];

export const OAR_SOUNDS: Readonly<Record<OarSound, Recipe>> = {
  "raise-oar": {
    takes: 3,
    level: 0.17,
    parts: [
      { seconds: 0.1, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: board(track.vary(270), 0.06) }) },
      { at: 0.01, seconds: 0.3, level: 1, paint: (track) => track.hiss({ from: track.vary(300), to: 720, decay: 0.18, attack: 0.07, gain: 1, sharpness: 1 }) },
      { at: 0.07, seconds: 0.18, level: 0.35, paint: (track) => groanWood(track, 0.1, [40, 70], [[track.vary(390), 0.03, 1], [track.vary(720), 0.02, 0.6]]) },
    ],
  },
  // Das flache Blatt steht quer in der Luft. Man hört es flattern, bevor es ankommt.
  "swing-oar": {
    takes: 4,
    level: 0.4,
    parts: [
      { seconds: 0.12, level: 0.5, paint: (track) => track.hiss({ from: track.vary(1100), to: 1700, decay: 0.06, attack: 0.015, gain: 1, sharpness: 1.2 }) },
      {
        seconds: 0.32,
        level: 1,
        paint: (track) => {
          for (let index = 0; index < 5; index++) track.hiss({ at: index * track.vary(0.026, 0.08), from: track.vary(330 + index * 95), to: 760, decay: 0.07, attack: 0.014, gain: 0.55 + 0.16 * index - 0.05 * index * index, sharpness: 0.9 });
        },
      },
      { at: 0.09, seconds: 0.3, level: 0.3, paint: (track) => track.hiss({ from: track.vary(620), to: 250, decay: 0.19, attack: 0.03, gain: 1, sharpness: 1.1 }) },
    ],
  },
  "miss-oar": {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.26, level: 1, paint: (track) => track.hiss({ from: track.vary(560), to: 210, decay: 0.19, attack: 0.03, gain: 1, sharpness: 0.9 }) },
      { at: 0.12, seconds: 0.18, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.005, modes: board(track.vary(190), 0.09) }) },
      { at: 0.2, seconds: 0.2, level: 0.3, paint: (track) => track.hiss({ from: track.vary(700), to: 420, decay: 0.13, attack: 0.04, gain: 1, sharpness: 1.2 }) },
    ],
  },
  // Eine breite Fläche, die ganz aufliegt: zuerst der Klatscher, dann das hohle Holz.
  "bite-oar": {
    takes: 4,
    level: 0.5,
    parts: [
      {
        seconds: 0.06,
        level: 1,
        paint: (track) => {
          track.hiss({ from: track.vary(1900), to: 700, decay: 0.028, gain: 1, sharpness: 0.6 });
          track.ring({ gain: 0.7, strike: 0.0009, modes: [[track.vary(1150), 0.03, 1], [track.vary(2050), 0.018, 0.6]] });
        },
      },
      { seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: board(track.vary(318), 0.12) }) },
      { at: 0.05, seconds: 0.24, level: 0.24, paint: (track) => track.hiss({ from: track.vary(520), to: 230, decay: 0.16, attack: 0.02, gain: 1, sharpness: 1 }) },
    ],
  },
  // Quer gestellt: Es fährt in den Boden und steht. Kurz und fest, damit man weiß: Ab jetzt hält es.
  "guard-oar": {
    takes: 3,
    level: 0.36,
    parts: [
      { seconds: 0.09, level: 0.8, paint: (track) => track.hiss({ from: track.vary(1500), to: 520, decay: 0.045, attack: 0.002, gain: 1, sharpness: 0.8 }) },
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(165), to: 88, decay: 0.12, attack: 0.002, gain: 0.8 });
          track.ring({ gain: 1, strike: 0.002, modes: board(track.vary(236), 0.1) });
        },
      },
      { at: 0.05, seconds: 0.3, level: 0.28, paint: (track) => track.grains({ over: 0.2, count: 14, low: 700, high: 2200, decay: 0.014, gain: 1 }) },
    ],
  },
  // Abgefangen. Der Schlag des anderen steckt im Holz: ein harter Knall, darunter der Stoß im Boden, und das Blatt singt nach.
  "caught-oar": {
    takes: 4,
    level: 1,
    parts: [
      {
        seconds: 0.12,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 3400, to: 900, decay: 0.045, gain: 1, sharpness: 0.6 });
          track.ring({ gain: 1, strike: 0.0007, modes: [[track.vary(980), 0.06, 1], [track.vary(1730), 0.045, 0.8], [track.vary(2870), 0.03, 0.55]] });
        },
      },
      {
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150, 0.05), to: 48, decay: 0.36, attack: 0.002, gain: 1 });
          track.ring({ gain: 0.95, strike: 0.0018, modes: board(track.vary(296, 0.04), 0.24) });
        },
      },
      // Der Schaft zittert in den Händen, und es rieselt vom Blatt.
      {
        at: 0.05,
        seconds: 0.7,
        level: 0.32,
        paint: (track) => {
          const hertz = track.vary(592, 0.02);
          for (let index = 0; index < 9; index++) track.tone({ at: index * 0.034, from: hertz, decay: 0.09, attack: 0.007, gain: 0.8 * 0.82 ** index });
          debris(track, { over: 0.34, count: 9, low: 900, high: 2800, decay: 0.03 });
        },
      },
    ],
  },
  // Gleich danach reißt sie es aus der Deckung hoch: ein Zug nach oben, der in den Treffer hineinläuft.
  "counter-oar": {
    takes: 3,
    level: 0.5,
    parts: [
      { seconds: 0.16, level: 1, paint: (track) => track.hiss({ from: track.vary(360), to: 1500, decay: 0.09, attack: 0.05, gain: 1, sharpness: 1.1 }) },
      { at: 0.01, seconds: 0.2, level: 0.7, paint: (track) => track.tone({ from: track.vary(130), to: 260, decay: 0.12, attack: 0.045, gain: 1 }) },
      { at: 0.1, seconds: 0.3, level: 0.4, paint: (track) => track.hiss({ from: track.vary(1300), to: 460, decay: 0.2, attack: 0.02, gain: 1, sharpness: 1 }) },
    ],
  },
};
