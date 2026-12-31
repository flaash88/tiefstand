import { debris, groanWood, type Recipe } from "./matter";
import type { Track } from "./synth";

/**
 * Der Kalkrücken, siehe SPIELBUCH.md, Abschnitt 11 und 19. Drei Stoffe gehören zu ihm und zu keinem sonst: Kalk, der rieselt, altes
 * Holz, das unter Last ächzt, und ein Atem, der tiefer liegt als alles andere im Riff. Er brüllt nie. Er ist kein Ungeheuer.
 */
export type BossSound =
  | "warn-hammer"
  | "warn-sweep"
  | "warn-roll"
  | "warn-pinch"
  | "rock-loose"
  | "rock-land"
  | "pillar-break"
  | "boss-breath"
  | "boss-munch"
  | "boss-step"
  | "boss-wake"
  | "boss-slam"
  | "boss-swipe"
  | "boss-rumble"
  | "boss-bump"
  | "boss-snap"
  | "boss-pant"
  | "boss-kneel"
  | "boss-burst"
  | "boss-whimper"
  | "boss-sigh"
  | "boss-gone"
  | "boss-house"
  | "blow-hull";

/** Die Planken seines Hauses, dick und hohl. Schief gestimmt, sonst klänge es nach Trommel. */
const hull = (hertz: number, seconds: number): readonly (readonly [number, number, number])[] => [
  [hertz, seconds, 1],
  [hertz * 1.63, seconds * 0.75, 0.7],
  [hertz * 2.71, seconds * 0.4, 0.4],
];
/** Ein Atemzug aus einer sehr großen Brust: Luft, und darunter ein Ton, den man eher spürt. */
function breathe(track: Track, { at = 0, seconds, from, to, tone, gain = 1 }: { readonly at?: number; readonly seconds: number; readonly from: number; readonly to: number; readonly tone: number; readonly gain?: number }): void {
  track.hiss({ at, from: track.vary(from), to, decay: seconds, attack: seconds * 0.4, gain, sharpness: 1.3 });
  track.tone({ at, from: track.vary(tone, 0.04), to: tone * 0.86, decay: seconds * 0.9, attack: seconds * 0.35, gain: gain * 0.55 });
  track.tone({ at, from: track.vary(tone * 2.01, 0.04), to: tone * 1.72, decay: seconds * 0.8, attack: seconds * 0.4, gain: gain * 0.3 });
}

export const BOSS_SOUNDS: Readonly<Record<BossSound, Recipe>> = {
  // Die vier Ankündigungen. Jede bewegt sich in eine andere Richtung, so hört man, wohin man muss.
  // Hinauf: Die Schere steigt, das Holz spannt sich, bis es nicht mehr weitergeht.
  "warn-hammer": {
    takes: 3,
    level: 0.95,
    parts: [
      { seconds: 0.2, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.0016, modes: [[track.vary(410, 0.04), 0.13, 1], [track.vary(760, 0.04), 0.08, 0.8], [track.vary(1490, 0.05), 0.04, 0.5]] }) },
      {
        at: 0.02,
        seconds: 0.96,
        level: 1,
        paint: (track) => {
          track.call({ gain: 0.42, seconds: 0.94, from: 92, top: 196, to: 210, formant: 390, rough: 0.55 });
          groanWood(track, 0.86, [16, 62], [[track.vary(236, 0.04), 0.06, 1], [track.vary(431, 0.04), 0.045, 0.7], [track.vary(820, 0.05), 0.025, 0.35]]);
        },
      },
      // Ganz oben schnappt sie zu. Gleich fällt sie.
      { at: 0.78, seconds: 0.2, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1240, 0.03), 0.09, 1], [track.vary(2050, 0.03), 0.06, 0.7], [track.vary(3300, 0.04), 0.03, 0.4]] }) },
    ],
  },
  // Zurück: Etwas Schweres schleift über Stein nach hinten, immer langsamer.
  "warn-sweep": {
    takes: 3,
    level: 0.9,
    parts: [
      { seconds: 0.16, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(980, 0.04), 0.09, 1], [track.vary(1730, 0.04), 0.06, 0.8], [track.vary(2900, 0.05), 0.03, 0.4]] }) },
      {
        at: 0.01,
        seconds: 0.72,
        level: 1,
        paint: (track) => {
          track.hiss({ from: track.vary(1900, 0.04), to: 520, decay: 0.62, attack: 0.03, gain: 0.75, sharpness: 1.6 });
          for (let at = 0; at < 0.5; at += track.vary(0.021 + at * 0.03, 0.2)) track.ring({ at, gain: 0.7 - at * 0.8, strike: 0.0012, modes: [[track.vary(1320 - at * 900, 0.08), 0.022, 1], [track.vary(2500 - at * 1400, 0.08), 0.012, 0.6]] });
        },
      },
      { at: 0.5, seconds: 0.24, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.0012, modes: [[track.vary(720, 0.03), 0.1, 1], [track.vary(1180, 0.03), 0.07, 0.8]] }) },
    ],
  },
  // Zusammen: Alles klappt ein, eins nach dem anderen, immer schneller, wie ein Rad, das man aufzieht.
  "warn-roll": {
    takes: 3,
    level: 0.95,
    parts: [
      { seconds: 0.22, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: hull(track.vary(172, 0.03), 0.17) }) },
      {
        at: 0.12,
        seconds: 0.78,
        level: 1,
        paint: (track) => {
          let gap = 0.15;
          for (let at = 0; at < 0.66; at += gap, gap = Math.max(0.042, gap * 0.83)) track.ring({ at, gain: 0.55 + at * 0.7, strike: 0.0016, modes: hull(track.vary(168 + at * 160, 0.03), 0.08) });
        },
      },
      { at: 0.3, seconds: 0.62, level: 0.55, paint: (track) => track.hiss({ from: track.vary(210, 0.04), to: 470, decay: 0.2, attack: 0.36, gain: 1, sharpness: 1.8 }) },
    ],
  },
  // Dünn und zittrig: Er hat selbst mehr Angst als man selber.
  "warn-pinch": {
    takes: 3,
    level: 0.72,
    parts: [
      { seconds: 0.08, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1650, 0.04), 0.045, 1], [track.vary(2700, 0.04), 0.03, 0.7]] }) },
      {
        seconds: 0.6,
        level: 1,
        paint: (track) => {
          const tone = track.vary(520, 0.03);
          for (let index = 0; index < 7; index++) track.call({ at: index * 0.075, gain: 0.7, seconds: 0.1, from: tone * (1 + index * 0.05), top: tone * (1.22 + index * 0.07), to: tone * (1.02 + index * 0.05), formant: 1250, rough: 0.35 });
        },
      },
      { at: 0.1, seconds: 0.46, level: 0.5, paint: (track) => { for (let index = 0; index < 6; index++) track.ring({ at: index * 0.07, gain: 1, strike: 0.0007, modes: [[track.vary(2150, 0.06), 0.03, 1], [track.vary(3500, 0.06), 0.018, 0.6]] }); } },
    ],
  },

  // Es rieselt, bevor es fällt. Hell, damit man nach oben schaut.
  "rock-loose": {
    takes: 3,
    level: 0.62,
    parts: [
      { seconds: 0.18, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1080), 0.08, 1], [track.vary(1900), 0.05, 0.8], [track.vary(3350), 0.025, 0.5]] }) },
      { at: 0.03, seconds: 0.75, level: 1, paint: (track) => track.grains({ over: 0.6, count: 60, low: 1700, high: 5200, decay: 0.018, gain: 1 }) },
      { at: 0.1, seconds: 0.72, level: 0.55, paint: (track) => debris(track, { over: 0.5, count: 9, low: 900, high: 2600, decay: 0.05 }) },
    ],
  },
  "rock-land": {
    takes: 4,
    level: 0.75,
    parts: [
      { seconds: 0.12, level: 0.9, paint: (track) => { track.hiss({ from: 1700, to: 500, decay: 0.05, gain: 1 }); track.ring({ gain: 0.8, strike: 0.0012, modes: [[track.vary(560), 0.08, 1], [track.vary(1010), 0.05, 0.7]] }); } },
      { seconds: 0.42, level: 1, paint: (track) => { track.tone({ from: track.vary(118), to: 46, decay: 0.34, attack: 0.002, gain: 1 }); track.ring({ gain: 0.6, strike: 0.003, modes: [[track.vary(214), 0.16, 1], [track.vary(367), 0.1, 0.6]] }); } },
      { at: 0.08, seconds: 0.8, level: 0.34, paint: (track) => debris(track, { over: 0.55, count: 12, low: 420, high: 1900, decay: 0.05 }) },
    ],
  },
  // Eine ganze Säule: erst der Riss durch die Länge, dann kommt sie in Stücken herunter.
  "pillar-break": {
    takes: 3,
    level: 0.95,
    parts: [
      { seconds: 0.34, level: 0.95, paint: (track) => { for (let index = 0; index < 7; index++) track.ring({ at: index * track.vary(0.024, 0.3), gain: 1 - index * 0.1, strike: 0.0008, modes: [[track.vary(620 + index * 130, 0.08), 0.08, 1], [track.vary(1500 + index * 210, 0.1), 0.04, 0.6]] }); track.hiss({ from: 3000, to: 700, decay: 0.12, gain: 0.7 }); } },
      { at: 0.05, seconds: 1.1, level: 1, paint: (track) => { track.tone({ from: track.vary(92), to: 34, decay: 0.8, attack: 0.004, gain: 1 }); debris(track, { over: 0.8, count: 22, low: 150, high: 760, decay: 0.12 }); } },
      { at: 0.4, seconds: 1.5, level: 0.36, paint: (track) => track.grains({ over: 1.2, count: 80, low: 900, high: 3600, decay: 0.018, gain: 1 }) },
    ],
  },

  // Er schläft. Das ist das Erste, was man von ihm hört, lange bevor man ihn sieht. Im letzten Teil rieselt Kalk vom Rücken.
  "boss-breath": {
    takes: 4,
    level: 0.72,
    parts: [
      { seconds: 1.35, level: 0.72, paint: (track) => breathe(track, { seconds: 0.92, from: 170, to: 330, tone: 58 }) },
      { at: 1.25, seconds: 1.7, level: 1, paint: (track) => breathe(track, { seconds: 1.15, from: 300, to: 120, tone: 52 }) },
      { at: 1.45, seconds: 1.4, level: 0.2, paint: (track) => { track.grains({ over: 0.9, count: 20, low: 900, high: 2600, decay: 0.014, gain: 0.7 }); groanWood(track, 0.7, [9, 14], hull(track.vary(205), 0.09)); } },
    ],
  },
  // Er frisst. Zupfen, kauen, schlucken, ohne jede Eile.
  "boss-munch": {
    takes: 4,
    level: 0.34,
    parts: [
      { seconds: 0.2, level: 0.8, paint: (track) => track.hiss({ from: track.vary(900), to: 1700, decay: 0.12, attack: 0.03, gain: 1, sharpness: 0.9 }) },
      { at: 0.32, seconds: 0.62, level: 1, paint: (track) => { for (let index = 0; index < 4; index++) { track.ring({ at: index * track.vary(0.13, 0.12), gain: 1 - index * 0.14, strike: 0.003, modes: [[track.vary(330, 0.12), 0.06, 1], [track.vary(640, 0.12), 0.035, 0.6]] }); track.hiss({ at: index * 0.13, from: track.vary(1300, 0.2), decay: 0.05, gain: 0.5 }); } } },
      { at: 1.0, seconds: 0.36, level: 0.45, paint: (track) => track.tone({ from: track.vary(120), to: 205, decay: 0.2, attack: 0.03, gain: 1 }) },
    ],
  },
  // Ein Bein, dick wie ein Pfahl. Darüber ruckt das Haus mit.
  "boss-step": {
    takes: 5,
    level: 0.42,
    parts: [
      { seconds: 0.07, level: 0.55, paint: (track) => track.ring({ gain: 1, strike: 0.0016, modes: [[track.vary(690, 0.1), 0.04, 1], [track.vary(1240, 0.1), 0.022, 0.5]] }) },
      { seconds: 0.24, level: 1, paint: (track) => { track.tone({ from: track.vary(98), to: 52, decay: 0.17, attack: 0.003, gain: 1 }); track.hiss({ from: track.vary(300), to: 160, decay: 0.09, gain: 0.5 }); } },
      { at: 0.06, seconds: 0.26, level: 0.3, paint: (track) => track.ring({ gain: 1, strike: 0.005, modes: hull(track.vary(222, 0.1), 0.14) }) },
    ],
  },
  // Der Hügel steht auf: Kalk bricht vom Rand, das Holz stemmt sich hoch, zuletzt holt er tief Luft.
  "boss-wake": {
    takes: 2,
    level: 0.92,
    parts: [
      { seconds: 1.5, level: 0.8, paint: (track) => { debris(track, { over: 1.1, count: 34, low: 260, high: 1700, decay: 0.07 }); track.grains({ over: 1.1, count: 70, low: 900, high: 3400, decay: 0.016, gain: 0.5 }); } },
      { at: 0.25, seconds: 1.55, level: 1, paint: (track) => { groanWood(track, 1.35, [8, 44], hull(track.vary(148, 0.04), 0.13)); track.tone({ from: 40, to: 74, decay: 1.1, attack: 0.35, gain: 0.9 }); } },
      { at: 1.0, seconds: 1.5, level: 0.85, paint: (track) => track.call({ gain: 1, seconds: 1.45, from: 64, top: 118, to: 70, formant: 310, rough: 0.8 }) },
    ],
  },
  // Die Schere trifft den Boden. Kurz, hart, und der ganze Raum gibt nach.
  "boss-slam": {
    takes: 3,
    level: 1,
    parts: [
      { seconds: 0.16, level: 0.85, paint: (track) => { track.hiss({ from: 2300, to: 500, decay: 0.07, gain: 1, sharpness: 0.6 }); track.ring({ gain: 0.9, strike: 0.001, modes: [[track.vary(530), 0.1, 1], [track.vary(940), 0.07, 0.8], [track.vary(1830), 0.04, 0.4]] }); } },
      { seconds: 1.0, level: 1, paint: (track) => { track.tone({ from: track.vary(108), to: 30, decay: 0.8, attack: 0.002, gain: 1 }); track.tone({ from: track.vary(196), to: 66, decay: 0.34, attack: 0.002, gain: 0.6 }); } },
      { at: 0.1, seconds: 1.3, level: 0.4, paint: (track) => { track.hiss({ from: 240, to: 80, decay: 0.95, attack: 0.08, gain: 1, sharpness: 0.8 }); debris(track, { over: 0.6, count: 14, low: 380, high: 1500, decay: 0.06 }); } },
    ],
  },
  "boss-swipe": {
    takes: 3,
    level: 0.8,
    parts: [
      { seconds: 0.4, level: 1, paint: (track) => { track.hiss({ from: 260, to: 1150, decay: 0.24, attack: 0.1, gain: 1, sharpness: 0.9 }); track.hiss({ at: 0.1, from: 1150, to: 330, decay: 0.26, attack: 0.02, gain: 0.7, sharpness: 0.9 }); } },
      { at: 0.03, seconds: 0.45, level: 0.7, paint: (track) => track.tone({ from: track.vary(84), to: 142, decay: 0.3, attack: 0.09, gain: 1 }) },
      { at: 0.12, seconds: 0.6, level: 0.38, paint: (track) => track.grains({ over: 0.42, count: 36, low: 700, high: 2800, decay: 0.018, gain: 1 }) },
    ],
  },
  // Einmal herum. Aneinandergereiht rollt es, darum kein harter Anfang und kein langes Ende.
  "boss-rumble": {
    takes: 5,
    level: 0.72,
    parts: [
      { seconds: 0.46, level: 1, paint: (track) => track.hiss({ from: track.vary(105), to: 88, decay: 0.32, attack: 0.11, gain: 1, sharpness: 0.9 }) },
      { at: 0.04, seconds: 0.3, level: 0.75, paint: (track) => { track.ring({ gain: 1, strike: 0.006, modes: hull(track.vary(136, 0.12), 0.18) }); track.tone({ from: track.vary(74), to: 58, decay: 0.2, attack: 0.02, gain: 0.7 }); } },
      { at: 0.08, seconds: 0.4, level: 0.26, paint: (track) => debris(track, { over: 0.24, count: 7, low: 420, high: 1600, decay: 0.045 }) },
    ],
  },
  // Kalkrumpf gegen Stein, und drinnen poltert alles durcheinander.
  "boss-bump": {
    takes: 3,
    level: 1,
    parts: [
      { seconds: 0.26, level: 0.9, paint: (track) => { track.hiss({ from: 2600, to: 600, decay: 0.08, gain: 0.9 }); track.ring({ gain: 1, strike: 0.0012, modes: hull(track.vary(318, 0.04), 0.2) }); } },
      { seconds: 0.9, level: 1, paint: (track) => { track.tone({ from: track.vary(126), to: 36, decay: 0.6, attack: 0.002, gain: 1 }); track.ring({ gain: 0.9, strike: 0.004, modes: hull(track.vary(122, 0.04), 0.5) }); } },
      { at: 0.16, seconds: 0.95, level: 0.45, paint: (track) => { for (let index = 0; index < 6; index++) track.ring({ at: index * track.vary(0.1, 0.25), gain: 0.9 * 0.8 ** index, strike: 0.003, modes: hull(track.vary(250, 0.15), 0.1) }); } },
    ],
  },
  "boss-snap": {
    takes: 3,
    level: 0.6,
    parts: [
      { seconds: 0.1, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1020, 0.04), 0.07, 1], [track.vary(1690, 0.04), 0.05, 0.8], [track.vary(2800, 0.05), 0.025, 0.5]] }) },
      { seconds: 0.18, level: 0.7, paint: (track) => track.tone({ from: track.vary(240), to: 130, decay: 0.11, attack: 0.002, gain: 1 }) },
      { at: 0.05, seconds: 0.2, level: 0.3, paint: (track) => track.hiss({ from: track.vary(1200), to: 600, decay: 0.12, attack: 0.02, gain: 1 }) },
    ],
  },
  // Ausgepumpt. Klingt das, darf man hin.
  "boss-pant": {
    takes: 4,
    level: 0.6,
    parts: [
      { seconds: 0.32, level: 0.65, paint: (track) => breathe(track, { seconds: 0.2, from: 330, to: 620, tone: 96 }) },
      { at: 0.25, seconds: 0.5, level: 1, paint: (track) => { breathe(track, { seconds: 0.32, from: 560, to: 210, tone: 88 }); track.call({ gain: 0.3, seconds: 0.34, from: 108, top: 122, to: 78, formant: 420, rough: 0.9 }); } },
      { at: 0.32, seconds: 0.4, level: 0.18, paint: (track) => groanWood(track, 0.3, [18, 10], hull(track.vary(240), 0.07)) },
    ],
  },
  // Die Beine geben nach, der Rumpf schlägt vorn auf, einmal, und federt nach.
  "boss-kneel": {
    takes: 2,
    level: 0.95,
    parts: [
      { seconds: 0.7, level: 0.7, paint: (track) => groanWood(track, 0.56, [34, 9], hull(track.vary(262, 0.04), 0.09)) },
      { at: 0.56, seconds: 1.0, level: 1, paint: (track) => { track.tone({ from: track.vary(104), to: 34, decay: 0.7, attack: 0.002, gain: 1 }); track.ring({ gain: 0.9, strike: 0.003, modes: hull(track.vary(116, 0.04), 0.4) }); track.ring({ at: 0.24, gain: 0.4, strike: 0.004, modes: hull(track.vary(130, 0.04), 0.22) }); } },
      { at: 0.66, seconds: 1.5, level: 0.45, paint: (track) => { debris(track, { over: 0.8, count: 20, low: 420, high: 2100, decay: 0.05 }); breathe(track, { at: 0.35, seconds: 0.7, from: 420, to: 140, tone: 70, gain: 0.8 }); } },
    ],
  },
  // Ein Haus geht kaputt. Das soll wehtun, nicht jubeln: viele Bretter, und das letzte dreht sich lange aus.
  "boss-burst": {
    takes: 2,
    level: 1,
    parts: [
      { seconds: 0.5, level: 1, paint: (track) => { track.hiss({ from: 3600, to: 700, decay: 0.12, gain: 0.8 }); for (let index = 0; index < 8; index++) track.ring({ at: index * track.vary(0.03, 0.4), gain: 1 - index * 0.09, strike: 0.0009, modes: hull(track.vary(380 + index * 60, 0.12), 0.12) }); track.tone({ from: 118, to: 36, decay: 0.42, attack: 0.002, gain: 1 }); } },
      { at: 0.3, seconds: 1.5, level: 0.75, paint: (track) => { for (let index = 0; index < 13; index++) track.ring({ at: track.random() ** 1.3 * 1.1, gain: 0.5 + 0.5 * track.random(), strike: 0.002, modes: hull(track.vary(290, 0.35), 0.13) }); } },
      { at: 1.15, seconds: 1.3, level: 0.34, paint: (track) => { let gap = 0.16; for (let at = 0; at < 0.95; at += gap, gap = Math.max(0.028, gap * 0.86)) track.ring({ at, gain: 1 - at * 0.8, strike: 0.002, modes: hull(track.vary(460, 0.02), 0.06) }); } },
    ],
  },
  "boss-whimper": {
    takes: 4,
    level: 0.36,
    parts: [
      { seconds: 0.12, level: 0.3, paint: (track) => track.hiss({ from: track.vary(1500), to: 900, decay: 0.08, attack: 0.02, gain: 1 }) },
      { at: 0.03, seconds: 0.5, level: 1, paint: (track) => { const tone = track.vary(400, 0.07); track.call({ gain: 1, seconds: 0.24, from: tone, top: tone * 1.24, to: tone * 0.96, formant: 880, rough: 0.2 }); track.call({ at: 0.25, gain: 0.6, seconds: 0.23, from: tone * 0.96, top: tone * 1.06, to: tone * 0.74, formant: 760, rough: 0.2 }); } },
      { at: 0.38, seconds: 0.3, level: 0.25, paint: (track) => track.hiss({ from: track.vary(700), to: 380, decay: 0.18, attack: 0.05, gain: 1, sharpness: 1.4 }) },
    ],
  },
  // Wasser. Endlich.
  "boss-sigh": {
    takes: 3,
    level: 0.55,
    parts: [
      { seconds: 0.55, level: 0.5, paint: (track) => { for (let index = 0; index < 6; index++) { const from = track.vary(330, 0.3); track.tone({ at: index * 0.06, from, to: from * 1.6, decay: 0.09, attack: 0.006, gain: 0.8 }); } } },
      { at: 0.18, seconds: 1.3, level: 1, paint: (track) => { breathe(track, { seconds: 0.85, from: 640, to: 230, tone: 132 }); track.call({ gain: 0.42, seconds: 1.0, from: 214, top: 236, to: 146, formant: 540, rough: 0.1 }); } },
      { at: 0.9, seconds: 0.8, level: 0.2, paint: (track) => track.hiss({ from: track.vary(420), to: 260, decay: 0.45, attack: 0.15, gain: 1, sharpness: 1.4 }) },
    ],
  },
  // Ein letzter Atemzug, der nicht wieder hereinkommt. Danach rieselt es. Kein Schlag, kein Klang der Belohnung.
  "boss-gone": {
    takes: 1,
    level: 0.72,
    parts: [
      { seconds: 0.6, level: 0.45, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[330, 0.18, 1], [590, 0.1, 0.5]] }) },
      { at: 0.35, seconds: 2.6, level: 1, paint: (track) => { breathe(track, { seconds: 1.75, from: 460, to: 110, tone: 104 }); track.call({ gain: 0.3, seconds: 1.9, from: 168, top: 174, to: 82, formant: 430, rough: 0.15 }); } },
      { at: 1.6, seconds: 3.4, level: 0.3, paint: (track) => track.grains({ over: 2.8, count: 120, low: 1100, high: 4200, decay: 0.016, gain: 1 }) },
    ],
  },
  // Die Stege legen sich über ihn, einer nach dem anderen, und zuletzt rückt er sich darin zurecht.
  "boss-house": {
    takes: 1,
    level: 0.7,
    parts: [
      { seconds: 1.0, level: 1, paint: (track) => { for (let index = 0; index < 6; index++) track.ring({ at: 0.02 + index * 0.13, gain: 0.8 + index * 0.03, strike: 0.002, modes: hull(232 * 2 ** ([0, 2, 4, 7, 9, 12][index]! / 12), 0.14) }); } },
      { at: 0.86, seconds: 0.6, level: 0.7, paint: (track) => groanWood(track, 0.42, [12, 30], hull(track.vary(280, 0.04), 0.07)) },
      { at: 1.3, seconds: 0.9, level: 0.6, paint: (track) => { breathe(track, { seconds: 0.55, from: 520, to: 260, tone: 128 }); track.call({ gain: 0.6, seconds: 0.42, from: 262, top: 350, to: 330, formant: 640, rough: 0.05 }); } },
    ],
  },
  // Abgeprallt: hohl, stumpf, und es kommt nichts nach. So klingt es nur, wenn der Schlag nichts bewirkt hat.
  "blow-hull": {
    takes: 4,
    level: 0.5,
    parts: [
      { seconds: 0.05, level: 0.8, paint: (track) => track.hiss({ from: track.vary(1100), to: 600, decay: 0.022, gain: 1, sharpness: 0.7 }) },
      { seconds: 0.16, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0025, modes: hull(track.vary(184, 0.07), 0.085) }) },
      { at: 0.05, seconds: 0.22, level: 0.16, paint: (track) => track.grains({ over: 0.12, count: 12, low: 600, high: 1500, decay: 0.012, gain: 1 }) },
    ],
  },
};
