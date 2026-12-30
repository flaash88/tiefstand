import type { Recipe } from "./sounds";
import type { Track } from "./synth";

/**
 * Was nur in der Eröffnung klingt: das Zimmer mit der Uhr, der Schalter am Funkgerät, das Boot. Nur `sounds.ts` holt sich
 * diese Datei, und nur Typen kommen von dort zurück. Sonst stünden die Rezepte beim Laden noch nicht bereit.
 */
export type OpeningSound = "clock-tick" | "rain-drop" | "clock-jump" | "clock-strike" | "toggle" | "oar" | "oarlock" | "hull" | "landing";

/** Ein Tropfen fällt ins Wasser und zieht eine Luftblase mit. Kleine klingen hell. */
const plop = (track: Track, at: number, gain: number, hertz: number) => {
  const from = track.vary(hertz, 0.3);
  track.tone({ at, from, to: from * 1.55, decay: track.vary(0.07, 0.3), attack: 0.005, gain });
};
/** Holz reibt auf Holz: Es ruckt in vielen kleinen Stößen, am Anfang und am Ende zögernd. */
const rub = (track: Track, { at = 0, seconds, perSecond, modes }: { readonly at?: number; readonly seconds: number; readonly perSecond: number; readonly modes: readonly (readonly [number, number, number])[] }) => {
  for (let time = 0.01; time < seconds; time += track.vary(1 / (perSecond * (0.6 + Math.sin((Math.PI * time) / seconds))), 0.2)) {
    const swell = Math.sin(Math.PI * Math.min(1, 0.05 + time / seconds)) ** 1.3;
    track.ring({ at: at + time, gain: swell * (0.6 + 0.4 * track.random()), strike: 0.0025, modes: modes.map(([hertz, ringing, gain]) => [hertz * (1 + (0.06 * time) / seconds), ringing, gain]) });
  }
};

/** Die Reihenfolge entscheidet über die Startwerte. Was zuerst gebraucht wird, steht vorne und ist zuerst fertig. */
export const OPENING_RECIPES: Readonly<Record<OpeningSound, Recipe>> = {
  // Die Wanduhr: Der Anker fällt ein, der Kasten antwortet, das Rad ruckt nach.
  "clock-tick": {
    takes: 3,
    level: 0.34,
    parts: [
      { seconds: 0.05, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.0007, modes: [[track.vary(2350, 0.03), 0.022, 1], [track.vary(3650, 0.03), 0.014, 0.6], [track.vary(1320, 0.03), 0.03, 0.6]] }) },
      { at: 0.004, seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(410, 0.02), 0.11, 1], [track.vary(705, 0.02), 0.075, 0.7], [track.vary(1130, 0.02), 0.045, 0.4]] }) },
      { at: 0.06, seconds: 0.12, level: 0.22, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1780, 0.05), 0.022, 1], [track.vary(880, 0.05), 0.035, 0.5]] }) },
    ],
  },
  // Regen vom Dach, einzeln auf dem Blech vor dem Fenster.
  "rain-drop": {
    level: 0.34,
    parts: [
      { seconds: 0.03, level: 0.45, paint: (track) => track.hiss({ from: track.vary(2300, 0.2), decay: 0.012, gain: 1 }) },
      {
        seconds: 0.22,
        level: 1,
        paint: (track) => {
          const tone = track.vary(690, 0.2);
          track.ring({ gain: 1, strike: 0.0012, modes: [[tone, 0.09, 1], [tone * 1.62, 0.12, 0.7], [tone * 2.71, 0.07, 0.4]] });
        },
      },
      { at: 0.03, seconds: 0.16, level: 0.25, paint: (track) => track.grains({ over: 0.09, count: 4, low: 1500, high: 3400, decay: 0.012, gain: 1 }) },
    ],
  },
  // Der große Zeiger springt: Die Feder lässt los, das Werk rückt, der Zeiger zittert aus.
  "clock-jump": {
    takes: 1,
    level: 0.42,
    parts: [
      { seconds: 0.07, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[1650, 0.035, 1], [2900, 0.02, 0.6]] }) },
      {
        at: 0.025,
        seconds: 0.26,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.003, modes: [[265, 0.16, 1], [520, 0.11, 0.8], [935, 0.06, 0.5]] });
          track.tone({ from: 150, to: 95, decay: 0.09, attack: 0.003, gain: 0.5 });
        },
      },
      {
        at: 0.09,
        seconds: 0.4,
        level: 0.14,
        paint: (track) => {
          for (let index = 0; index < 7; index++) track.ring({ at: index * 0.038, gain: 0.8 ** index, strike: 0.001, modes: [[2100, 0.03, 1], [3300, 0.02, 0.5]] });
        },
      },
    ],
  },
  /**
   * Ein einziger Schlag. Eine alte Gongfeder im Holzkasten: weich angeschlagen, tief, lange schwebend. Gestimmt auf G, den
   * Grundton der Titelmelodie.
   */
  "clock-strike": {
    takes: 1,
    tuned: true,
    level: 0.5,
    parts: [
      { seconds: 0.12, level: 0.3, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[330, 0.07, 1], [610, 0.05, 0.6], [1250, 0.02, 0.3]] }) },
      {
        at: 0.006,
        seconds: 4.2,
        level: 1,
        paint: (track) => {
          // Je zwei fast gleiche Töne schweben gegeneinander. Das macht den Gong alt.
          for (const [hertz, seconds, gain] of [[196, 3.9, 1], [196.7, 3.5, 0.7], [392.4, 2.9, 0.55], [393.8, 2.4, 0.4], [587, 1.7, 0.26], [823, 1, 0.17], [1187, 0.55, 0.1]] as const) {
            track.tone({ from: hertz, decay: seconds, attack: 0.007, gain });
          }
        },
      },
      { at: 0.05, seconds: 1.6, level: 0.12, paint: (track) => track.ring({ gain: 1, strike: 0.006, modes: [[98, 1.2, 1], [147, 0.8, 0.6], [262, 0.4, 0.3]] }) },
    ],
  },
  // Ein schwerer Kippschalter: Die Feder spannt sich, springt um, und das Blech des Geräts klingt nach.
  toggle: {
    takes: 2,
    level: 0.42,
    parts: [
      { seconds: 0.04, level: 0.4, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(2600, 0.04), 0.018, 1], [track.vary(1500, 0.04), 0.024, 0.6]] }) },
      {
        at: 0.035,
        seconds: 0.12,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(840, 0.03), 0.045, 1], [track.vary(1790, 0.03), 0.028, 0.8], [track.vary(3300, 0.03), 0.016, 0.5]] });
          track.tone({ from: 195, to: 110, decay: 0.05, gain: 0.7 });
        },
      },
      { at: 0.05, seconds: 0.34, level: 0.16, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(318, 0.03), 0.26, 1], [track.vary(547, 0.03), 0.18, 0.7], [track.vary(1024, 0.03), 0.1, 0.4]] }) },
    ],
  },

  // Ein Ruderschlag: Das Blatt taucht ein, zieht durch, und beim Zurückholen tropft es ab.
  oar: {
    takes: 4,
    level: 0.42,
    parts: [
      {
        seconds: 0.4,
        level: 0.75,
        paint: (track) => {
          track.hiss({ from: track.vary(1250), to: 520, decay: 0.24, attack: 0.014, gain: 1, sharpness: 0.9 });
          track.tone({ from: track.vary(205), to: 104, decay: 0.12, attack: 0.008, gain: 0.7 });
          for (let index = 0; index < 4; index++) plop(track, 0.05 + track.random() * 0.2, 0.35 + 0.35 * track.random(), 360);
        },
      },
      {
        at: 0.2,
        seconds: 1.25,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: track.vary(340), to: 640, decay: 0.75, attack: 0.34, gain: 1, sharpness: 1.6 });
          track.hiss({ at: 0.1, from: track.vary(1100), to: 1400, decay: 0.55, attack: 0.3, gain: 0.14, sharpness: 2 });
          for (let index = 0; index < 7; index++) plop(track, 0.12 + track.random() * 0.75, 0.2 + 0.3 * track.random(), 300);
        },
      },
      {
        at: 1.2,
        seconds: 0.85,
        level: 0.42,
        paint: (track) => {
          // Erst rinnt es vom Blatt, dann fallen einzelne Tropfen, immer langsamer.
          for (let index = 0, at = 0; index < 8; index++, at += 0.03 + 0.017 * index) plop(track, at * track.vary(1, 0.08), 1 - index * 0.1, 980);
        },
      },
    ],
  },
  // Die Dolle: Das Ruder dreht sich im trockenen Holz und setzt sich mit einem kleinen Stoß.
  oarlock: {
    takes: 4,
    level: 0.24,
    parts: [
      { seconds: 0.6, level: 1, paint: (track) => rub(track, { seconds: track.vary(0.46, 0.15), perSecond: 27, modes: [[track.vary(352), 0.05, 1], [track.vary(668), 0.035, 0.7], [track.vary(1190), 0.02, 0.35]] }) },
      { at: 0.5, seconds: 0.24, level: 0.75, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(168), 0.14, 1], [track.vary(301), 0.09, 0.6], [track.vary(560), 0.04, 0.3]] }) },
      { at: 0.78, seconds: 0.4, level: 0.35, paint: (track) => rub(track, { seconds: 0.26, perSecond: 34, modes: [[track.vary(455), 0.035, 1], [track.vary(860), 0.022, 0.6]] }) },
    ],
  },
  // Eine kleine Welle schlägt an den hohlen Rumpf.
  hull: {
    takes: 4,
    level: 0.32,
    parts: [
      { seconds: 0.35, level: 0.7, paint: (track) => track.hiss({ from: track.vary(560), to: 340, decay: 0.24, attack: 0.03, gain: 1, sharpness: 1.2 }) },
      {
        at: 0.02,
        seconds: 0.36,
        level: 1,
        paint: (track) => track.ring({ gain: 1, strike: 0.009, modes: [[track.vary(126), 0.26, 1], [track.vary(218), 0.18, 0.7], [track.vary(371), 0.1, 0.35]] }),
      },
      {
        at: 0.16,
        seconds: 0.6,
        level: 0.32,
        paint: (track) => {
          for (let index = 0; index < 5; index++) plop(track, 0.01 + track.random() * 0.35, 0.4 + 0.5 * track.random(), 420);
        },
      },
    ],
  },
  // Das Boot sitzt auf: Holz trifft Stein, schürft weiter, und dann ächzt der ganze Rumpf. Schwer, aber ohne Knall.
  landing: {
    takes: 1,
    level: 0.66,
    parts: [
      {
        seconds: 0.75,
        level: 1,
        paint: (track) => {
          track.tone({ from: 98, to: 47, decay: 0.42, attack: 0.012, gain: 1 });
          track.ring({ gain: 0.95, strike: 0.008, modes: [[117, 0.5, 1], [203, 0.34, 0.8], [338, 0.2, 0.5], [590, 0.1, 0.3]] });
          track.hiss({ from: 640, to: 260, decay: 0.14, attack: 0.006, gain: 0.4 });
          // Der Rumpf federt zurück und setzt noch einmal auf.
          track.ring({ at: 0.3, gain: 0.4, strike: 0.009, modes: [[124, 0.32, 1], [215, 0.2, 0.7], [352, 0.1, 0.4]] });
        },
      },
      {
        at: 0.08,
        seconds: 1.1,
        level: 0.34,
        paint: (track) => {
          track.hiss({ from: 520, to: 300, decay: 0.75, attack: 0.09, gain: 0.5, sharpness: 1.3 });
          track.grains({ over: 0.8, count: 46, low: 420, high: 2100, decay: 0.03, gain: 0.9 });
        },
      },
      {
        at: 0.62,
        seconds: 1.5,
        level: 0.42,
        paint: (track) => rub(track, { seconds: 1.3, perSecond: 17, modes: [[208, 0.09, 1], [395, 0.06, 0.7], [700, 0.035, 0.35]] }),
      },
    ],
  },
};
