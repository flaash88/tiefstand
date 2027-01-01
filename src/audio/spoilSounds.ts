import type { Part, Recipe } from "./matter";
import type { Track } from "./synth";

/** Was von einem Boss bleibt und klingt, siehe SPIELBUCH-GEHEIM.md, Abschnitt 2. */
export type SpoilSound = "memento-ring";

/**
 * Die ersten drei Töne aus dem Motiv des Kalkrückens, siehe `MOTIF` in music/boss.ts: E, H, A. Wie es ausgeht, sagt erst der letzte
 * Ton, und der fehlt: So passt es, egal wie man sich getrennt hat. Alle drei liegen unter der Grenze, ab der das Wasser schluckt.
 */
export const MEMENTO_TONES = [329.63, 493.88, 440] as const;

/** Eine hängende Kalkplatte: trocken angeschlagen, hohl, und sie schwingt nur kurz. Der Grundton trägt, das Helle ist gleich weg. */
const limePlate = (hertz: number, at: number, level: number, seconds: number, after: (track: Track) => void = () => {}): Part => ({
  at,
  seconds: seconds + 0.06,
  level,
  paint: (track) => {
    // Der Grundton steht fest, sonst wäre manche Fassung nur ein Klacken. Zufall steckt im Anschlag und darin, wie lang sie schwingt.
    track.tone({ from: hertz, decay: track.vary(seconds), attack: 0.003, gain: 1 });
    track.ring({
      gain: track.vary(0.5, 0.2),
      strike: 0.003,
      modes: [[hertz * 1.02, 0.03, 0.5], [hertz * track.vary(2.71, 0.015), track.vary(0.09, 0.2), 0.6], [hertz * track.vary(5.15, 0.03), 0.03, track.vary(0.35, 0.4)]],
    });
    track.tone({ from: hertz * 0.56, to: hertz * 0.48, decay: 0.05, attack: 0.002, gain: 0.3 });
    after(track);
  },
});

export const SPOIL_SOUNDS: Readonly<Record<SpoilSound, Recipe>> = {
  // Die große Platte in der Mitte zuerst, dann die kleine, dann die linke. Zuletzt streifen sie einander noch.
  "memento-ring": {
    takes: 4,
    tuned: true,
    level: 0.14,
    parts: [
      limePlate(MEMENTO_TONES[0], 0, 1, 0.55),
      limePlate(MEMENTO_TONES[1], 0.17, 0.8, 0.45),
      limePlate(MEMENTO_TONES[2], 0.37, 0.85, 0.6, (track) => {
        for (const [at, gain] of [[0.15, 0.1], [0.24, 0.07], [0.37, 0.04]] as const) track.ring({ at: track.vary(at, 0.15), gain, strike: 0.001, modes: [[track.vary(1150, 0.2), 0.03, 1], [track.vary(1900, 0.2), 0.02, 0.5]] });
      }),
    ],
  },
};
