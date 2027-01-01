import { chime, clink, debris, shimmer, type Part, type Recipe } from "./matter";
import type { Track } from "./synth";

/** Was von einem Boss bleibt und klingt, siehe SPIELBUCH-GEHEIM.md, Abschnitt 2. */
export type SpoilSound = "memento-ring" | "lure-strike" | "tilt-tip" | "tilt-stuck" | "tilt-raise" | "lesson";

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

/** Nach so vielen Sekunden rastet der Steg im Bild ein, siehe `drawTiltStep` in src/art/boss/spoils.ts. */
export const LATCH_AT = 0.18;
/** So kommt er zurück: Zahn um Zahn, zuletzt liegt er flach. In Sekunden, im Takt der Bilder. */
const TEETH = [0, 0.045, 0.09, 0.18, 0.225, 0.315] as const;
export const FLAT_AT = 0.36;

/** Die ersten vier Töne der Titelmelodie, siehe `DRAFTS` in music/drafts.ts, hier rascher. Wann sie kommen, in Sekunden. */
export const LESSON_TONES = [[493.88, 0], [523.25, 0.42], [783.99, 0.56], [659.26, 0.84]] as const;
/** Danach ist Platz für den nächsten Ton, der letzte klingt nur noch aus. */
export const LESSON_SECONDS = 1.5;

/** Dicke Bretter an einem Gelenk. */
const board = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.58, seconds * 0.7, 0.6],
  [hertz * 2.83, seconds * 0.35, 0.35],
];
/** Der Zahn aus Eisen, der hinter dem Gelenk einfällt. */
const tooth = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.49, seconds * 0.7, 0.6],
  [hertz * 2.4, seconds * 0.4, 0.3],
];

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
  // Ein hohler Stein schlägt auf. Laut und rund, denn darum geht es: Das hört man weithin, auch ein Tier. Zuletzt rieselt etwas in ihm.
  "lure-strike": {
    takes: 4,
    level: 0.48,
    parts: [
      {
        seconds: 0.12,
        level: 0.8,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(930, 0.05), 0.03, 1], [track.vary(1720, 0.06), 0.018, 0.6]] });
          track.hiss({ from: 1500, to: 480, decay: 0.03, gain: 0.5, sharpness: 0.7 });
        },
      },
      {
        seconds: 0.55,
        level: 1,
        paint: (track) => {
          // Die Höhlung trägt den Ton. Er sackt etwas ab, wie bei einem großen Holzblock.
          const hollow = track.vary(262, 0.03);
          track.tone({ from: hollow * 1.06, to: hollow * 0.97, decay: 0.24, attack: 0.002, gain: 1 });
          track.tone({ from: hollow * 1.84, to: hollow * 1.78, decay: 0.1, attack: 0.002, gain: 0.4 });
          track.tone({ from: track.vary(120), to: 62, decay: 0.1, attack: 0.002, gain: 0.6 });
        },
      },
      { at: 0.09, seconds: 0.55, level: 0.16, paint: (track) => debris(track, { over: 0.35, count: 8, low: 500, high: 1500, decay: 0.03 }) },
    ],
  },
  // Das Gelenk ächzt nach unten, dann fällt der Zahn ein. Der Schlag kommt mit dem Bild: Ab da trägt die Rampe.
  "tilt-tip": {
    takes: 3,
    level: 0.5,
    parts: [
      { seconds: 0.24, level: 0.5, paint: (track) => track.call({ gain: 1, seconds: LATCH_AT, from: track.vary(310, 0.05), top: 330, to: 190, formant: 800, rough: 0.7 }) },
      {
        at: LATCH_AT,
        seconds: 0.4,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.9, strike: 0.0015, modes: board(track.vary(215, 0.04), 0.12) });
          track.tone({ from: track.vary(150), to: 74, decay: 0.12, attack: 0.002, gain: 0.8 });
          // Holz und Eisen in einem Schlag. Als eigener Teil läge der Zahn jedes Mal ein wenig daneben.
          track.ring({ at: 0.006, gain: 0.5, strike: 0.0008, modes: tooth(track.vary(890, 0.03), 0.09) });
        },
      },
      { at: LATCH_AT + 0.08, seconds: 0.2, level: 0.22, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: tooth(track.vary(1040, 0.04), 0.05) }) },
    ],
  },
  // Er gibt ein Stück nach und stößt an. Dumpf und ohne Nachklang, man hört das Nein.
  "tilt-stuck": {
    takes: 3,
    level: 0.4,
    parts: [
      { seconds: 0.1, level: 0.4, paint: (track) => track.call({ gain: 1, seconds: 0.07, from: track.vary(250, 0.05), top: 260, to: 225, formant: 700, rough: 0.8 }) },
      {
        at: 0.06,
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.8, strike: 0.004, modes: board(track.vary(165, 0.04), 0.045) });
          track.tone({ from: track.vary(120), to: 82, decay: 0.05, attack: 0.003, gain: 0.8 });
        },
      },
      { at: 0.17, seconds: 0.14, level: 0.55, paint: (track) => track.ring({ gain: 1, strike: 0.005, modes: board(track.vary(150, 0.04), 0.035) }) },
    ],
  },
  // Zahn um Zahn wieder hinauf, jeder etwas höher, dann liegt der Steg an.
  "tilt-raise": {
    takes: 3,
    level: 0.4,
    parts: [
      {
        seconds: 0.42,
        level: 0.7,
        paint: (track) => {
          for (const [i, at] of TEETH.entries()) track.ring({ at, gain: 0.6 + 0.07 * i, strike: 0.001, modes: tooth(track.vary(620 * (1 + 0.07 * i), 0.02), 0.03) });
        },
      },
      { seconds: 0.42, level: 0.35, paint: (track) => track.call({ gain: 1, seconds: FLAT_AT, from: track.vary(180, 0.05), top: 300, to: 290, formant: 800, rough: 0.7 }) },
      { at: FLAT_AT, seconds: 0.25, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: board(track.vary(245, 0.04), 0.08) }) },
    ],
  },
  // Etwas Neues, für alle. Wie bei den Funden klingt Glas, hier mit dem Anfang der Titelmelodie.
  lesson: {
    tuned: true,
    level: 0.24,
    parts: [
      {
        seconds: 1,
        level: 0.3,
        paint: (track) => {
          for (const [i, [, at]] of LESSON_TONES.entries()) clink(track, at, 0.7 + 0.1 * i);
        },
      },
      {
        at: 0.004,
        seconds: 1.75,
        level: 1,
        paint: (track) => {
          for (const [i, [hertz, at]] of LESSON_TONES.entries()) chime(track, hertz, at, [0.8, 0.65, 0.95, 1][i] ?? 1);
        },
      },
      { at: 0.86, seconds: 1, level: 0.1, paint: (track) => shimmer(track, LESSON_TONES[3][0], 0.8) },
    ],
  },
};
