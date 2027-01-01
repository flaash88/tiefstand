import { chime, debris, shimmer, type Recipe } from "./matter";

/**
 * Schmieden. Ein guter Schlag singt, ein schlechter scheppert nur. Gute Schläge hintereinander klettern eine Tonleiter hinauf, darum
 * ist der Amboss gestimmt: auf D, wie das Zeichen für etwas Neues.
 */
export type SmithSound = "smith-good" | "smith-bad" | "smith-swell" | "smith-breath" | "smith-ready" | "smith-back" | "smith-quench" | "smith-done" | "smith-fine";

/** D. Alles Gestimmte hier baut darauf auf. */
const TONIC = 587.33;

export const SMITH_SOUNDS: Readonly<Record<SmithSound, Recipe>> = {
  // Wucht, dann singt der Amboss, und die Funken sprühen hörbar davon.
  "smith-good": {
    tuned: true,
    takes: 4,
    level: 0.5,
    parts: [
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(178, 0.05), to: 74, decay: 0.1, attack: 0.0015, gain: 1 });
          track.ring({ gain: 0.7, strike: 0.0008, modes: [[track.vary(1650), 0.02, 1], [track.vary(3300), 0.012, 0.8]] });
        },
      },
      {
        at: 0.004,
        seconds: 0.9,
        level: 0.55,
        paint: (track) => {
          // Ein Amboss hat keine reinen Obertöne. Der Grundton stimmt, darüber ist er Eisen.
          track.tone({ from: TONIC, decay: 0.75, attack: 0.002, gain: 0.8 });
          track.tone({ from: TONIC * 2.32, decay: track.vary(0.4), attack: 0.0015, gain: 0.4 });
          track.tone({ from: TONIC * 3.74, decay: track.vary(0.2), attack: 0.0015, gain: 0.25 });
        },
      },
      { at: 0.02, seconds: 0.4, level: 0.32, paint: (track) => track.grains({ over: 0.3, count: 26, low: 2400, high: 5600, decay: 0.006, gain: 1 }) },
    ],
  },
  // Kaltes, schiefes Eisen: kurz, dumpf, und etwas bröckelt ab.
  "smith-bad": {
    takes: 4,
    level: 0.4,
    parts: [
      {
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(140), to: 82, decay: 0.07, attack: 0.002, gain: 0.8 });
          track.ring({ gain: 1, strike: 0.0022, modes: [[track.vary(410), 0.05, 1], [track.vary(437), 0.05, 0.8], [track.vary(1010), 0.025, 0.5]] });
        },
      },
      { at: 0.045, seconds: 0.12, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.0015, modes: [[track.vary(530), 0.03, 1], [track.vary(1190), 0.018, 0.5]] }) },
      { at: 0.07, seconds: 0.25, level: 0.3, paint: (track) => debris(track, { over: 0.16, count: 5, low: 700, high: 1900, decay: 0.016 }) },
    ],
  },
  // Die helle Stelle kommt näher: ein Anschwellen, das genau im richtigen Moment abreißt. So geht es auch mit geschlossenen Augen.
  "smith-swell": {
    tuned: true,
    takes: 2,
    level: 0.12,
    parts: [
      { seconds: 0.5, level: 1, paint: (track) => track.tone({ from: track.vary(TONIC / 2, 0.004), decay: 0.06, attack: 0.42, gain: 1 }) },
      { at: 0.004, seconds: 0.5, level: 0.5, paint: (track) => track.tone({ from: track.vary(TONIC, 0.004), decay: 0.05, attack: 0.42, gain: 1 }) },
      { at: 0.008, seconds: 0.5, level: 0.3, paint: (track) => track.hiss({ from: 900, to: 1500, decay: 0.05, attack: 0.41, gain: 1, sharpness: 1.4 }) },
    ],
  },
  // Ein Zug am Balg.
  "smith-breath": {
    takes: 4,
    level: 0.2,
    parts: [
      { seconds: 0.2, level: 0.3, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(260), 0.05, 1], [track.vary(540), 0.03, 0.5]] }) },
      { at: 0.05, seconds: 0.7, level: 1, paint: (track) => track.hiss({ from: track.vary(260), to: 640, decay: 0.4, attack: 0.2, gain: 1, sharpness: 0.7 }) },
      { at: 0.25, seconds: 0.5, level: 0.4, paint: (track) => track.grains({ over: 0.36, count: 9, low: 1300, high: 3600, decay: 0.006, gain: 1 }) },
    ],
  },
  // Weißglühend aus dem Feuer: Die Zange packt zu, das Eisen summt.
  "smith-ready": {
    tuned: true,
    takes: 2,
    level: 0.28,
    parts: [
      { seconds: 0.12, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(1240), 0.03, 1], [track.vary(1960), 0.02, 0.6]] }) },
      { at: 0.06, seconds: 0.5, level: 0.6, paint: (track) => track.hiss({ from: 420, to: 900, decay: 0.28, attack: 0.12, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.1,
        seconds: 0.7,
        level: 0.45,
        paint: (track) => {
          track.tone({ from: track.vary(TONIC / 2, 0.004), decay: 0.45, attack: 0.1, gain: 1 });
          track.tone({ at: 0.06, from: (TONIC / 2) * 1.5, decay: 0.4, attack: 0.1, gain: 0.6 });
        },
      },
    ],
  },
  // Kalt geworden und zurück in die Kohlen.
  "smith-back": {
    takes: 2,
    level: 0.3,
    parts: [
      { seconds: 0.14, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.0015, modes: [[track.vary(620), 0.04, 1], [track.vary(1330), 0.02, 0.5]] }) },
      { at: 0.32, seconds: 0.35, level: 1, paint: (track) => debris(track, { over: 0.2, count: 11, low: 380, high: 1500, decay: 0.022 }) },
      { at: 0.38, seconds: 0.6, level: 0.5, paint: (track) => track.hiss({ from: 240, to: 480, decay: 0.35, attack: 0.15, gain: 1, sharpness: 0.8 }) },
    ],
  },
  // Ins Wasser. Erst schreit es, dann blubbert es, dann ist Ruhe.
  "smith-quench": {
    takes: 2,
    level: 0.36,
    parts: [
      { seconds: 0.9, level: 1, paint: (track) => track.hiss({ from: 4200, to: 1100, decay: 0.7, attack: 0.015, gain: 1, sharpness: 0.5 }) },
      { at: 0.02, seconds: 0.5, level: 0.5, paint: (track) => track.hiss({ from: 380, to: 210, decay: 0.35, attack: 0.03, gain: 1, sharpness: 1.4 }) },
      {
        at: 0.2,
        seconds: 0.8,
        level: 0.3,
        paint: (track) => {
          for (let i = 0; i < 9; i++) {
            const from = track.vary(430, 0.4);
            track.tone({ at: i * 0.06 * (0.6 + 0.8 * track.random()), from, to: from * 1.5, decay: 0.06, attack: 0.005, gain: 1 - i * 0.08 });
          }
        },
      },
    ],
  },
  // Das Stück in der Hand. Kein Trostpreis, ein ehrliches Ding.
  "smith-done": {
    tuned: true,
    takes: 1,
    level: 0.28,
    parts: [
      { seconds: 0.1, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[1180, 0.03, 1], [2050, 0.02, 0.5]] }) },
      { at: 0.05, seconds: 0.7, level: 0.8, paint: (track) => chime(track, TONIC * 0.75, 0, 1) },
      { at: 0.19, seconds: 0.8, level: 1, paint: (track) => chime(track, TONIC, 0, 1) },
    ],
  },
  // Gut gelungen: Der Glanz läuft darüber, und drei Töne des Amboss klingen noch einmal zusammen.
  "smith-fine": {
    tuned: true,
    takes: 1,
    level: 0.36,
    parts: [
      {
        seconds: 1.3,
        level: 1,
        paint: (track) => {
          for (const [i, tone] of [TONIC, TONIC * 1.25, TONIC * 1.5].entries()) chime(track, tone, i * 0.11, 0.7 + i * 0.1);
          chime(track, TONIC * 2, 0.36, 1);
        },
      },
      { at: 0.3, seconds: 1.4, level: 0.35, paint: (track) => {
        track.tone({ from: TONIC, decay: 1.1, attack: 0.03, gain: 0.8 });
        track.tone({ from: TONIC * 2.32, decay: 0.5, attack: 0.03, gain: 0.25 });
      } },
      { at: 0.4, seconds: 1.3, level: 0.12, paint: (track) => shimmer(track, TONIC, 1.1) },
    ],
  },
};
