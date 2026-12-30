import { debris, type Recipe } from "./matter";

/**
 * Was einen Schlag vom anderen trennt, siehe SPIELBUCH.md, Abschnitt 19. Diese Klänge liegen über `bite-` und `blow-`: Auf der
 * Kruste rieselt es nur, beim Bruch springt sie auf, und ein voll ausgeholter Schlag drückt die Luft weg.
 */
export type BlowSound = "salt-dust" | "crust-burst" | "heavy-blow";

export const BLOW_SOUNDS: Readonly<Record<BlowSound, Recipe>> = {
  // Mehl, das von der Kruste fällt. Kein Knacken, kein Klingen: Da ist nichts kaputtgegangen.
  "salt-dust": {
    takes: 4,
    level: 0.12,
    parts: [
      { at: 0.02, seconds: 0.22, level: 0.9, paint: (track) => track.hiss({ from: track.vary(760), to: 380, decay: 0.16, attack: 0.03, gain: 1, sharpness: 0.7 }) },
      { at: 0.05, seconds: 0.45, level: 1, paint: (track) => track.grains({ over: 0.34, count: 34, low: 620, high: 1500, decay: 0.012, gain: 1 }) },
      { at: 0.24, seconds: 0.5, level: 0.4, paint: (track) => track.grains({ over: 0.4, count: 18, low: 520, high: 1200, decay: 0.012, gain: 1 }) },
    ],
  },
  // Wie Eis, das in einem Zug reißt: ein heller Riss, darunter der Ruck, dann fallen die Platten.
  "crust-burst": {
    takes: 3,
    level: 0.9,
    parts: [
      {
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 5200, to: 1800, decay: 0.05, gain: 0.9 });
          for (let index = 0; index < 5; index++) track.ring({ at: index * track.vary(0.013, 0.4), gain: 1 - index * 0.13, strike: 0.0006, modes: [[track.vary(1700 + index * 420, 0.1), 0.05, 1], [track.vary(3900, 0.15), 0.03, 0.7]] });
        },
      },
      {
        at: 0.01,
        seconds: 0.4,
        level: 0.9,
        paint: (track) => {
          track.tone({ from: track.vary(320), to: 110, decay: 0.16, attack: 0.002, gain: 1 });
          debris(track, { over: 0.28, count: 11, low: 700, high: 2200, decay: 0.07 });
        },
      },
      // Die Platten klirren auf den Boden, eine nach der anderen.
      { at: 0.2, seconds: 0.75, level: 0.45, paint: (track) => debris(track, { over: 0.55, count: 13, low: 1500, high: 4200, decay: 0.06 }) },
    ],
  },
  // Der ganze Körper liegt darin. Tief, breit, und danach grollt der Boden. `last` schnappt dagegen hell zu.
  "heavy-blow": {
    takes: 4,
    level: 0.85,
    parts: [
      { seconds: 0.1, level: 0.7, paint: (track) => track.hiss({ from: track.vary(420), to: 150, decay: 0.07, attack: 0.002, gain: 1, sharpness: 0.7 }) },
      {
        seconds: 0.6,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(118), to: 38, decay: 0.5, attack: 0.004, gain: 1 });
          track.tone({ from: track.vary(205), to: 74, decay: 0.26, attack: 0.003, gain: 0.75 });
        },
      },
      { at: 0.1, seconds: 0.8, level: 0.34, paint: (track) => track.hiss({ from: track.vary(260), to: 90, decay: 0.55, attack: 0.09, gain: 1, sharpness: 0.8 }) },
    ],
  },
};
