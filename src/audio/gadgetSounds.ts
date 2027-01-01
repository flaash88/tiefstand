import { debris, type Recipe } from "./matter";

/**
 * Hangklemme und Prallkeil, siehe SPIELBUCH.md, Abschnitt 9. Man hört, woraus sie sind: Horn, das zuschnappt, eine Leine unter Zug,
 * Panzerplatten, die federn. Was gelingt, hat einen klaren Ton, was gleich nachgibt, ächzt.
 */
export type GadgetSound = "clamp-bite" | "clamp-free" | "clamp-slip" | "rope-run" | "wedge-set" | "wedge-bounce" | "wedge-raise";

/** Horn auf Horn, dieselben Töne wie bei der Schere in der Tasche. */
const horn = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.62, seconds * 0.7, 0.8],
  [hertz * 2.7, seconds * 0.4, 0.4],
];
/** Eine Panzerplatte: heller und länger als Horn, etwas blechern. */
const plate = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.51, seconds * 0.8, 0.7],
  [hertz * 2.34, seconds * 0.55, 0.5],
  [hertz * 3.62, seconds * 0.3, 0.3],
];

export const GADGET_SOUNDS: Readonly<Record<GadgetSound, Recipe>> = {
  // Schnapp, Stein knirscht, und die Leine strafft sich.
  "clamp-bite": {
    takes: 4,
    level: 0.5,
    parts: [
      {
        seconds: 0.12,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.6, strike: 0.001, modes: horn(track.vary(620, 0.04), 0.05) });
          track.ring({ at: 0.03, gain: 1, strike: 0.0012, modes: horn(track.vary(470, 0.04), 0.07) });
        },
      },
      {
        at: 0.03,
        seconds: 0.24,
        level: 0.75,
        paint: (track) => {
          track.tone({ from: track.vary(170), to: 82, decay: 0.09, attack: 0.002, gain: 0.8 });
          debris(track, { over: 0.13, count: 8, low: 700, high: 2300, decay: 0.025 });
        },
      },
      {
        at: 0.09,
        seconds: 0.42,
        level: 0.4,
        paint: (track) => {
          const hertz = track.vary(196, 0.03);
          track.tone({ from: hertz * 0.82, to: hertz, decay: 0.3, attack: 0.012, gain: 1 });
          track.tone({ from: hertz * 1.66, to: hertz * 2.01, decay: 0.18, attack: 0.01, gain: 0.45 });
          track.hiss({ from: 1500, to: 2400, decay: 0.05, attack: 0.01, gain: 0.25, sharpness: 2 });
        },
      },
    ],
  },
  // Ein Ruck, und sie springt auf: Die Leine schnalzt, das Horn klappert hinterher.
  "clamp-free": {
    takes: 3,
    level: 0.36,
    parts: [
      { seconds: 0.14, level: 0.8, paint: (track) => track.hiss({ from: track.vary(650), to: 2700, decay: 0.07, attack: 0.02, gain: 1, sharpness: 1.3 }) },
      { at: 0.045, seconds: 0.18, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: horn(track.vary(760, 0.05), 0.08) }) },
      {
        at: 0.12,
        seconds: 0.26,
        level: 0.4,
        paint: (track) => {
          track.ring({ gain: 0.7, strike: 0.001, modes: horn(track.vary(880, 0.05), 0.04) });
          track.ring({ at: 0.06, gain: 0.45, strike: 0.001, modes: horn(track.vary(820, 0.05), 0.035) });
          track.grains({ over: 0.12, count: 6, low: 900, high: 2600, decay: 0.012, gain: 0.4 });
        },
      },
    ],
  },
  // Die letzte Sekunde: Horn schabt über Stein, die Leine ächzt höher und höher. Kein Ton der Gefahr, nur ein „gleich“.
  "clamp-slip": {
    takes: 3,
    level: 0.27,
    parts: [
      {
        seconds: 0.95,
        level: 1,
        paint: (track) => {
          for (let at = 0.01; at < 0.8; ) {
            const share = at / 0.8;
            const hertz = 290 + 250 * share;
            track.ring({ at, gain: 0.45 + 0.55 * share, strike: 0.002, modes: [[track.vary(hertz, 0.03), 0.035, 1], [track.vary(hertz * 2.1, 0.03), 0.02, 0.5]] });
            at += track.vary(0.075 - 0.045 * share, 0.2);
          }
        },
      },
      { at: 0.05, seconds: 0.95, level: 0.45, paint: (track) => track.grains({ over: 0.75, count: 26, low: 1100, high: 3200, decay: 0.014, gain: 1 }) },
      { at: 0.35, seconds: 0.7, level: 0.4, paint: (track) => track.tone({ from: track.vary(150, 0.04), to: 236, decay: 0.55, attack: 0.16, gain: 1 }) },
    ],
  },
  // Faser läuft durch die Handschuhe. Kommt beim Abseilen immer wieder, darum leise und jedes Mal anders.
  "rope-run": {
    level: 0.15,
    parts: [
      { seconds: 0.26, level: 1, paint: (track) => track.hiss({ from: track.vary(1150, 0.15), to: track.vary(820, 0.15), decay: 0.17, attack: 0.06, gain: 1, sharpness: 1.4 }) },
      { seconds: 0.24, level: 0.5, paint: (track) => track.grains({ over: 0.18, count: 16, low: 1500, high: 3300, decay: 0.008, gain: 1 }) },
      { at: 0.07, seconds: 0.16, level: 0.35, paint: (track) => track.tone({ from: track.vary(128, 0.12), to: 96, decay: 0.09, attack: 0.008, gain: 1 }) },
    ],
  },
  // Kalk auf Fels, dann klappen beide Platten auf: tock, klack-klack.
  "wedge-set": {
    takes: 4,
    level: 0.42,
    parts: [
      {
        seconds: 0.18,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(190), to: 92, decay: 0.09, attack: 0.002, gain: 1 });
          track.hiss({ from: 900, to: 380, decay: 0.05, gain: 0.5, sharpness: 0.8 });
        },
      },
      {
        at: 0.05,
        seconds: 0.26,
        level: 0.7,
        paint: (track) => {
          track.ring({ gain: 0.8, strike: 0.001, modes: plate(track.vary(560, 0.03), 0.08) });
          track.ring({ at: 0.055, gain: 1, strike: 0.001, modes: plate(track.vary(700, 0.03), 0.12) });
        },
      },
      { at: 0.08, seconds: 0.26, level: 0.25, paint: (track) => track.grains({ over: 0.16, count: 14, low: 800, high: 2600, decay: 0.013, gain: 1 }) },
    ],
  },
  // Der Igel fliegt zurück. Die Platte federt hörbar, fast wie eine Maultrommel, dann fällt der Keil um. Das soll Freude machen.
  "wedge-bounce": {
    takes: 4,
    level: 0.8,
    parts: [
      {
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 2400, to: 700, decay: 0.035, gain: 0.8, sharpness: 0.6 });
          track.ring({ gain: 1, strike: 0.0009, modes: plate(track.vary(430, 0.03), 0.1) });
          track.tone({ from: track.vary(180), to: 70, decay: 0.11, attack: 0.002, gain: 0.7 });
        },
      },
      {
        at: 0.015,
        seconds: 0.6,
        level: 0.8,
        paint: (track) => {
          const hertz = track.vary(233, 0.02);
          // Jedes Zurückfedern ist kürzer und höher als das davor.
          for (let index = 0, at = 0; index < 8; index++) {
            track.tone({ at, from: hertz * (1 + index * 0.055), to: hertz * (1.32 + index * 0.075), decay: 0.085 - index * 0.005, attack: 0.004, gain: 0.8 ** index });
            track.ring({ at, gain: 0.35 * 0.78 ** index, strike: 0.001, modes: plate(hertz * (2.6 + index * 0.1), 0.05) });
            at += 0.066 - index * 0.004;
          }
        },
      },
      {
        at: 0.2,
        seconds: 0.5,
        level: 0.5,
        paint: (track) => {
          track.ring({ gain: 0.7, strike: 0.0015, modes: plate(track.vary(350, 0.04), 0.09) });
          track.ring({ at: 0.09, gain: 1, strike: 0.0015, modes: plate(track.vary(290, 0.04), 0.12) });
          track.tone({ at: 0.09, from: 130, to: 72, decay: 0.09, attack: 0.003, gain: 0.7 });
          debris(track, { over: 0.24, count: 9, low: 600, high: 2000, decay: 0.028 });
        },
      },
    ],
  },
  // Erst schabt er über den Boden, dann rastet er ein. Der letzte Ton liegt über dem ersten: Er steht wieder.
  "wedge-raise": {
    takes: 3,
    level: 0.38,
    parts: [
      { seconds: 0.18, level: 0.6, paint: (track) => track.hiss({ from: track.vary(420), to: 980, decay: 0.12, attack: 0.03, gain: 1, sharpness: 1.1 }) },
      {
        at: 0.03,
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.6, strike: 0.001, modes: plate(track.vary(520, 0.03), 0.06) });
          track.ring({ at: 0.07, gain: 1, strike: 0.0009, modes: plate(track.vary(780, 0.02), 0.14) });
        },
      },
      { at: 0.09, seconds: 0.22, level: 0.45, paint: (track) => track.tone({ from: track.vary(150), to: 88, decay: 0.1, attack: 0.002, gain: 1 }) },
    ],
  },
};
