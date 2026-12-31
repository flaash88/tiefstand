import { clink, debris, groanWood, type Recipe } from "./matter";

/**
 * Was man selbst baut und jeden Tag anfasst: Tür, Truhe, Laterne, Wegzeichen und Nähtisch. Die Tür ist das Schwerste darunter.
 * Sie braucht einen Augenblick, bis sie in Gang kommt, und wenn sie zufällt, weiß es das ganze Haus.
 */
export type HomeSound =
  | "door-open"
  | "door-shut"
  | "door-stuck"
  | "waymark-turn"
  | "lantern-set"
  | "chest-open"
  | "chest-shut"
  | "chest-store"
  | "chest-take"
  | "home-pack"
  | "station-built";

/** Dicke Planken: tief, kurz und trocken. */
const plank = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.62, seconds * 0.7, 0.6],
  [hertz * 2.71, seconds * 0.35, 0.4],
];
/** Altes Eisen: Riegel, Beschlag und Band. Nicht hell, sonst klänge es nach Glas. */
const iron = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.47, seconds * 0.7, 0.7],
  [hertz * 2.33, seconds * 0.45, 0.4],
];

export const HOME_SOUNDS: Readonly<Record<HomeSound, Recipe>> = {
  // Klinke, dann knarrt sie träge auf und kommt mit einem weichen Stoß an der Wand zur Ruhe.
  "door-open": {
    takes: 4,
    level: 0.52,
    parts: [
      {
        seconds: 0.14,
        level: 0.7,
        paint: (track) => {
          track.ring({ gain: 0.8, strike: 0.001, modes: iron(track.vary(1180), 0.03) });
          track.ring({ at: 0.045, gain: 1, strike: 0.0012, modes: iron(track.vary(760), 0.045) });
        },
      },
      {
        at: 0.09,
        seconds: 0.6,
        level: 0.55,
        paint: (track) => {
          groanWood(track, 0.4, [26, 58], [[track.vary(310), 0.04, 1], [track.vary(640), 0.025, 0.7], [track.vary(1120), 0.012, 0.35]]);
          track.hiss({ from: 220, to: 480, decay: 0.3, attack: 0.16, gain: 0.7, sharpness: 0.8 });
        },
      },
      { at: 0.5, seconds: 0.25, level: 0.45, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: plank(track.vary(128), 0.1) }) },
    ],
  },
  // Zu geht sie immer schneller: Luft, der Schlag im Rahmen, dann fällt der Riegel. Das Gewicht steckt im tiefen Ton darunter.
  "door-shut": {
    takes: 4,
    level: 0.62,
    parts: [
      { seconds: 0.3, level: 0.3, paint: (track) => track.hiss({ from: 260, to: 700, decay: 0.07, attack: 0.17, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.2,
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(112, 0.06), to: 46, decay: 0.26, attack: 0.002, gain: 1 });
          track.ring({ gain: 0.9, strike: 0.0022, modes: plank(track.vary(172), 0.14) });
          track.hiss({ from: 1300, to: 320, decay: 0.05, gain: 0.7, sharpness: 0.6 });
        },
      },
      {
        at: 0.27,
        seconds: 0.5,
        level: 0.42,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: iron(track.vary(690), 0.06) });
          track.ring({ at: 0.06, gain: 0.55, strike: 0.001, modes: iron(track.vary(980), 0.035) });
          debris(track, { over: 0.36, count: 7, low: 500, high: 1700, decay: 0.03 });
        },
      },
    ],
  },
  // Es steht jemand darin. Sie stößt an und federt zurück.
  "door-stuck": {
    takes: 3,
    level: 0.34,
    parts: [
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.004, modes: plank(track.vary(150), 0.08) });
          track.ring({ at: 0.11, gain: 0.5, strike: 0.004, modes: plank(track.vary(164), 0.06) });
        },
      },
      { at: 0.04, seconds: 0.25, level: 0.5, paint: (track) => groanWood(track, 0.13, [62, 34], [[track.vary(360), 0.03, 1], [track.vary(720), 0.02, 0.5]]) },
      { at: 0.16, seconds: 0.2, level: 0.35, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: iron(track.vary(740), 0.04) }) },
    ],
  },
  // Kalk auf Eisen: Die Platte schabt um ihren Nagel und rastet ein.
  "waymark-turn": {
    takes: 3,
    level: 0.24,
    parts: [
      { seconds: 0.16, level: 0.8, paint: (track) => track.grains({ over: 0.1, count: 26, low: 900, high: 2600, decay: 0.01, gain: 1 }) },
      { at: 0.1, seconds: 0.12, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(820), 0.035, 1], [track.vary(1510), 0.02, 0.6]] }) },
      { at: 0.15, seconds: 0.2, level: 0.3, paint: (track) => track.grains({ over: 0.12, count: 8, low: 1200, high: 3000, decay: 0.01, gain: 1 }) },
    ],
  },
  // Blech auf Stein, der Bügel fällt um, und der Docht fängt Feuer.
  "lantern-set": {
    takes: 3,
    level: 0.34,
    parts: [
      {
        seconds: 0.25,
        level: 0.8,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.0012, modes: iron(track.vary(520), 0.07) });
          track.ring({ at: 0.09, gain: 0.45, strike: 0.001, modes: iron(track.vary(890), 0.05) });
        },
      },
      { at: 0.2, seconds: 0.5, level: 0.7, paint: (track) => track.hiss({ from: 900, to: 360, decay: 0.22, attack: 0.05, gain: 1, sharpness: 0.8 }) },
      { at: 0.26, seconds: 0.4, level: 0.18, paint: (track) => track.grains({ over: 0.32, count: 12, low: 1400, high: 3200, decay: 0.006, gain: 1 }) },
    ],
  },
  "chest-open": {
    takes: 3,
    level: 0.36,
    parts: [
      { seconds: 0.12, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: iron(track.vary(840), 0.045) }) },
      { at: 0.06, seconds: 0.35, level: 0.6, paint: (track) => groanWood(track, 0.2, [44, 92], [[track.vary(430), 0.03, 1], [track.vary(880), 0.018, 0.6]]) },
      { at: 0.26, seconds: 0.2, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: plank(track.vary(205), 0.07) }) },
    ],
  },
  "chest-shut": {
    takes: 3,
    level: 0.4,
    parts: [
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 78, decay: 0.1, attack: 0.002, gain: 0.7 });
          track.ring({ gain: 1, strike: 0.002, modes: plank(track.vary(226), 0.09) });
        },
      },
      { at: 0.05, seconds: 0.12, level: 0.4, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: iron(track.vary(930), 0.035) }) },
      { at: 0.1, seconds: 0.25, level: 0.2, paint: (track) => track.hiss({ from: 700, to: 300, decay: 0.1, attack: 0.01, gain: 1, sharpness: 0.9 }) },
    ],
  },
  // Etwas legt sich zu anderem.
  "chest-store": {
    takes: 4,
    level: 0.26,
    parts: [
      { seconds: 0.14, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: plank(track.vary(262, 0.12), 0.06) }) },
      { at: 0.02, seconds: 0.2, level: 0.5, paint: (track) => debris(track, { over: 0.1, count: 5, low: 600, high: 1900, decay: 0.02 }) },
      { at: 0.08, seconds: 0.16, level: 0.3, paint: (track) => track.hiss({ from: 520, to: 260, decay: 0.07, attack: 0.012, gain: 1, sharpness: 0.9 }) },
    ],
  },
  "chest-take": {
    takes: 4,
    level: 0.24,
    parts: [
      { seconds: 0.18, level: 0.8, paint: (track) => track.hiss({ from: track.vary(480), to: 1100, decay: 0.07, attack: 0.05, gain: 1, sharpness: 1 }) },
      { at: 0.05, seconds: 0.12, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: plank(track.vary(390, 0.12), 0.04) }) },
      { at: 0.1, seconds: 0.18, level: 0.3, paint: (track) => track.hiss({ from: 900, to: 480, decay: 0.08, attack: 0.02, gain: 1, sharpness: 1 }) },
    ],
  },
  // Abgebaut und über die Schulter geworfen.
  "home-pack": {
    takes: 3,
    level: 0.34,
    parts: [
      { seconds: 0.2, level: 0.8, paint: (track) => debris(track, { over: 0.12, count: 6, low: 260, high: 900, decay: 0.05 }) },
      { at: 0.12, seconds: 0.3, level: 0.6, paint: (track) => track.hiss({ from: 380, to: 820, decay: 0.12, attack: 0.07, gain: 1, sharpness: 0.9 }) },
      { at: 0.27, seconds: 0.2, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: plank(track.vary(170), 0.07) }) },
    ],
  },
  // Ein Werkplatz steht: zwei Hammerschläge, dann die Probe. Nadel und Tritt laufen kurz an.
  "station-built": {
    takes: 1,
    level: 0.44,
    parts: [
      {
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          for (const [at, gain] of [[0, 0.8], [0.19, 1]] as const) track.ring({ at, gain, strike: 0.0016, modes: plank(track.vary(240, 0.05), 0.08) });
        },
      },
      {
        seconds: 0.4,
        level: 0.35,
        paint: (track) => {
          clink(track, 0, 0.8);
          clink(track, 0.19, 1);
        },
      },
      {
        at: 0.52,
        seconds: 0.9,
        level: 0.5,
        paint: (track) => {
          let at = 0;
          for (let index = 0; index < 9; index++) {
            track.ring({ at, gain: 0.6 + 0.4 * Math.sin((index / 8) * Math.PI), strike: 0.001, modes: [[track.vary(1250, 0.05), 0.016, 1], [track.vary(560, 0.05), 0.024, 0.8]] });
            at += 0.115 - 0.05 * Math.sin((index / 8) * Math.PI);
          }
        },
      },
    ],
  },
};
