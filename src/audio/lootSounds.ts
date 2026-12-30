import { bubble, chime, clink, type Recipe } from "./matter";

/**
 * Beute landet in der Hand, siehe SPIELBUCH.md, Abschnitt 19. Jedes Stück klingt erst nach dem, was es ist, dann steigt hell ein
 * Ton auf, aus derselben Familie wie bei den Funden. So weiß man ohne hinzusehen, was man hat.
 */
export type LootSound = "loot-shard" | "loot-claw" | "loot-sac";

export const LOOT_SOUNDS: Readonly<Record<LootSound, Recipe>> = {
  // Eine Scherbe, die in die Hand klackt.
  "loot-shard": {
    tuned: true,
    level: 0.3,
    parts: [
      {
        seconds: 0.12,
        level: 0.9,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1240, 0.03), 0.06, 1], [track.vary(2170, 0.03), 0.04, 0.7]] });
          clink(track, 0.012, 0.4);
        },
      },
      { at: 0.05, seconds: 0.55, level: 1, paint: (track) => chime(track, 587.33, 0, 1) },
      { at: 0.12, seconds: 0.5, level: 0.4, paint: (track) => chime(track, 880, 0, 1) },
    ],
  },
  // Die Schere schnappt noch einmal zu: zweimal Horn auf Horn.
  "loot-claw": {
    tuned: true,
    level: 0.32,
    parts: [
      {
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          for (const [at, gain] of [[0, 0.7], [0.07, 1]] as const) track.ring({ at, gain, strike: 0.001, modes: [[track.vary(690, 0.03), 0.05, 1], [track.vary(1120, 0.03), 0.035, 0.8], [track.vary(1860, 0.04), 0.02, 0.4]] });
        },
      },
      { at: 0.09, seconds: 0.55, level: 0.85, paint: (track) => chime(track, 440, 0, 1) },
      { at: 0.17, seconds: 0.5, level: 0.4, paint: (track) => chime(track, 659.26, 0, 1) },
    ],
  },
  // Prall und nass: Es schwappt, ein paar Blasen, dann der Ton.
  "loot-sac": {
    tuned: true,
    level: 0.34,
    parts: [
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(210, 0.04), to: 330, decay: 0.12, attack: 0.008, gain: 1 });
          track.hiss({ from: 900, to: 420, decay: 0.07, attack: 0.006, gain: 0.5, sharpness: 1.2 });
        },
      },
      { at: 0.09, seconds: 0.55, level: 0.75, paint: (track) => chime(track, 523.25, 0, 1) },
      {
        at: 0.12,
        seconds: 0.4,
        level: 0.4,
        paint: (track) => {
          for (let index = 0; index < 4; index++) bubble(track, index * 0.055, 1 - index * 0.15, 520 + index * 110);
        },
      },
    ],
  },
};
