import { bubble, chime, debris, groanWood, type Recipe } from "./matter";
import type { Track } from "./synth";

/**
 * Der Kampf, siehe SPIELBUCH.md, Abschnitt 11 und 19. Ein Treffer besteht aus zwei Klängen: womit man schlägt (`bite-`) und was
 * man trifft (`blow-`). So klingt jede Waffe auf jedem Panzer anders, und trotzdem erkennt man beide wieder.
 */

/** Etwas Schweres saust durch die Luft. Das Band wandert hinauf und wieder zurück, wie beim Vorbeischwingen. */
function whoosh(track: Track, { low, top, seconds, sharpness = 1.2, gain = 1 }: { readonly low: number; readonly top: number; readonly seconds: number; readonly sharpness?: number; readonly gain?: number }): void {
  const peak = track.vary(top, 0.1);
  track.hiss({ from: low, to: peak, decay: seconds, attack: seconds * 0.45, gain, sharpness });
  track.hiss({ at: seconds * 0.45, from: peak, to: low * 1.2, decay: seconds, attack: seconds * 0.12, gain: gain * 0.55, sharpness });
}

/** Zwei Scheren, die aufeinanderschlagen: kurz, trocken, aus Horn. */
const snap = (track: Track, at: number, gain: number, hertz: number) => track.ring({ at, gain, strike: 0.0009, modes: [[track.vary(hertz, 0.04), 0.045, 1], [track.vary(hertz * 1.62, 0.04), 0.03, 0.8], [track.vary(hertz * 2.7, 0.05), 0.016, 0.5]] });

/** Kehlig und nass: ein Schluck, der steigt. */
const gulp = (track: Track, at: number, tone: number, gain: number) => {
  const hertz = track.vary(tone, 0.015);
  track.tone({ at, from: hertz, to: hertz * 1.75, decay: 0.11, attack: 0.014, gain });
  track.tone({ at: at + 0.004, from: hertz * 2.02, to: hertz * 3.5, decay: 0.08, attack: 0.012, gain: gain * 0.45 });
};

export const FIGHT_SOUNDS = {
  // Ausholen. Der Haken pfeift leicht, der Hammer hebt sich schwer, die Harpune spannt ihre Leine.
  "raise-hook": {
    takes: 3,
    level: 0.15,
    parts: [
      { seconds: 0.09, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(640), 0.05, 1], [track.vary(1180), 0.03, 0.5]] }) },
      { at: 0.01, seconds: 0.26, level: 1, paint: (track) => track.hiss({ from: track.vary(520), to: 1250, decay: 0.16, attack: 0.05, gain: 1, sharpness: 1.4 }) },
      { at: 0.09, seconds: 0.2, level: 0.3, paint: (track) => track.hiss({ from: track.vary(1500), to: 2100, decay: 0.12, attack: 0.03, gain: 1, sharpness: 2 }) },
    ],
  },
  "raise-hammer": {
    takes: 3,
    level: 0.26,
    parts: [
      { seconds: 0.16, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.006, modes: [[track.vary(150), 0.11, 1], [track.vary(290), 0.07, 0.6], [track.vary(520), 0.04, 0.3]] }) },
      { at: 0.04, seconds: 0.42, level: 1, paint: (track) => track.hiss({ from: track.vary(210), to: 480, decay: 0.28, attack: 0.1, gain: 1, sharpness: 1.3 }) },
      { at: 0.12, seconds: 0.3, level: 0.35, paint: (track) => groanWood(track, 0.22, [24, 46], [[track.vary(230), 0.04, 1], [track.vary(430), 0.03, 0.6]]) },
    ],
  },
  "raise-harpoon": {
    takes: 3,
    level: 0.18,
    parts: [
      { seconds: 0.08, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(860), 0.04, 1], [track.vary(1900), 0.025, 0.6]] }) },
      {
        at: 0.03,
        seconds: 0.26,
        level: 1,
        paint: (track) => {
          for (let index = 0; index < 6; index++) track.ring({ at: index * 0.03 * track.vary(1, 0.1), gain: 0.5 + index * 0.1, strike: 0.0015, modes: [[track.vary(720 + index * 70, 0.05), 0.022, 1], [track.vary(1500 + index * 90, 0.05), 0.014, 0.5]] });
        },
      },
      { at: 0.12, seconds: 0.22, level: 0.4, paint: (track) => track.hiss({ from: track.vary(900), to: 1500, decay: 0.13, attack: 0.05, gain: 1, sharpness: 2.4 }) },
    ],
  },
  // Wer weiter hält, hört, wie es sich spannt: Gleich kommt der schwere Schlag.
  strain: {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.07, level: 0.4, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(410), 0.045, 1], [track.vary(770), 0.03, 0.5]] }) },
      { seconds: 0.36, level: 1, paint: (track) => groanWood(track, 0.27, [30, 95], [[track.vary(330), 0.03, 1], [track.vary(610), 0.022, 0.7], [track.vary(1150), 0.012, 0.35]]) },
      { at: 0.05, seconds: 0.34, level: 0.4, paint: (track) => track.hiss({ from: track.vary(380), to: 900, decay: 0.2, attack: 0.16, gain: 1, sharpness: 2 }) },
    ],
  },

  // Schwung.
  "swing-hook": {
    takes: 4,
    level: 0.32,
    parts: [
      { seconds: 0.1, level: 0.5, paint: (track) => track.hiss({ from: track.vary(1900), to: 3000, decay: 0.05, attack: 0.012, gain: 1, sharpness: 1.6 }) },
      { seconds: 0.26, level: 1, paint: (track) => whoosh(track, { low: 520, top: 1900, seconds: 0.11, sharpness: 1.5 }) },
      { at: 0.07, seconds: 0.26, level: 0.3, paint: (track) => track.tone({ from: track.vary(310), to: 220, decay: 0.18, attack: 0.02, gain: 1 }) },
    ],
  },
  "swing-hammer": {
    takes: 4,
    level: 0.44,
    parts: [
      { seconds: 0.14, level: 0.6, paint: (track) => track.tone({ from: track.vary(120), to: 200, decay: 0.09, attack: 0.03, gain: 1 }) },
      { seconds: 0.4, level: 1, paint: (track) => whoosh(track, { low: 170, top: 720, seconds: 0.17, sharpness: 1.1 }) },
      { at: 0.12, seconds: 0.36, level: 0.3, paint: (track) => track.hiss({ from: track.vary(420), to: 210, decay: 0.24, attack: 0.05, gain: 1, sharpness: 1.4 }) },
    ],
  },
  "swing-harpoon": {
    takes: 4,
    level: 0.42,
    parts: [
      {
        seconds: 0.1,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.0012, modes: [[track.vary(290), 0.07, 1], [track.vary(760), 0.04, 0.7], [track.vary(1720), 0.02, 0.4]] });
          track.hiss({ from: 2600, decay: 0.014, gain: 0.7 });
        },
      },
      { at: 0.012, seconds: 0.3, level: 0.8, paint: (track) => track.hiss({ from: track.vary(2300), to: 900, decay: 0.2, attack: 0.012, gain: 1, sharpness: 1.8 }) },
      // Die Leine läuft hinterher.
      { at: 0.07, seconds: 0.36, level: 0.35, paint: (track) => track.grains({ over: 0.26, count: 24, low: 1100, high: 2300, decay: 0.014, gain: 1 }) },
    ],
  },

  // Fehlschlag: Es kommt nichts zurück. Darum hat keiner von ihnen einen Körper, der antwortet.
  "miss-hook": {
    takes: 3,
    level: 0.15,
    parts: [
      { seconds: 0.2, level: 1, paint: (track) => track.hiss({ from: track.vary(1200), to: 480, decay: 0.14, attack: 0.02, gain: 1, sharpness: 1.3 }) },
      { at: 0.09, seconds: 0.14, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(360), 0.07, 1], [track.vary(700), 0.04, 0.4]] }) },
      { at: 0.17, seconds: 0.16, level: 0.25, paint: (track) => track.hiss({ from: track.vary(760), to: 540, decay: 0.1, attack: 0.03, gain: 1 }) },
    ],
  },
  "miss-hammer": {
    takes: 3,
    level: 0.24,
    parts: [
      { seconds: 0.32, level: 1, paint: (track) => track.hiss({ from: track.vary(420), to: 170, decay: 0.24, attack: 0.03, gain: 1, sharpness: 1.1 }) },
      { at: 0.14, seconds: 0.22, level: 0.8, paint: (track) => track.tone({ from: track.vary(130), to: 78, decay: 0.15, attack: 0.012, gain: 1 }) },
      // Der eigene Fuß muss nachsetzen.
      { at: 0.24, seconds: 0.24, level: 0.35, paint: (track) => track.hiss({ from: track.vary(620), to: 380, decay: 0.16, attack: 0.04, gain: 1, sharpness: 1.2 }) },
    ],
  },
  // Leer zurück: Die Leine schnurrt ein, und der Schaft klatscht in die Hand.
  "miss-harpoon": {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.09, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(280), 0.055, 1], [track.vary(560), 0.035, 0.5]] }) },
      { at: 0.02, seconds: 0.18, level: 0.6, paint: (track) => track.hiss({ from: track.vary(900), to: 600, decay: 0.09, attack: 0.008, gain: 1, sharpness: 1.1 }) },
      { at: 0.08, seconds: 0.2, level: 0.35, paint: (track) => track.grains({ over: 0.12, count: 8, low: 900, high: 1900, decay: 0.012, gain: 1 }) },
    ],
  },

  // Womit man trifft.
  "bite-hook": {
    takes: 4,
    level: 0.42,
    parts: [
      {
        seconds: 0.05,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: 3600, decay: 0.009, gain: 0.8 });
          track.ring({ gain: 1, strike: 0.0007, modes: [[track.vary(2350), 0.028, 1], [track.vary(3800), 0.018, 0.6]] });
        },
      },
      // Eisen an einer langen Stange.
      { seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0016, modes: [[track.vary(455), 0.1, 1], [track.vary(1240), 0.13, 0.55], [track.vary(2090), 0.09, 0.3]] }) },
      { at: 0.03, seconds: 0.3, level: 0.18, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(1240), 0.24, 1], [track.vary(1870), 0.16, 0.5]] }) },
    ],
  },
  "bite-hammer": {
    takes: 4,
    level: 0.8,
    parts: [
      {
        seconds: 0.07,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: 1300, to: 500, decay: 0.03, gain: 1 });
          track.ring({ gain: 0.8, strike: 0.0014, modes: [[track.vary(880), 0.035, 1], [track.vary(1650), 0.02, 0.5]] });
        },
      },
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 52, decay: 0.24, attack: 0.002, gain: 1 });
          track.ring({ gain: 0.6, strike: 0.004, modes: [[track.vary(196), 0.16, 1], [track.vary(340), 0.1, 0.6]] });
        },
      },
      { at: 0.06, seconds: 0.4, level: 0.22, paint: (track) => track.hiss({ from: track.vary(480), to: 160, decay: 0.3, attack: 0.03, gain: 1, sharpness: 1.1 }) },
    ],
  },
  "bite-harpoon": {
    takes: 4,
    level: 0.46,
    parts: [
      { seconds: 0.04, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.0006, modes: [[track.vary(3050), 0.022, 1], [track.vary(4700), 0.014, 0.7]] }) },
      {
        seconds: 0.18,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(420), to: 170, decay: 0.09, attack: 0.002, gain: 1 });
          track.ring({ gain: 0.7, strike: 0.0015, modes: [[track.vary(690), 0.08, 1], [track.vary(1330), 0.05, 0.6]] });
        },
      },
      // Der Schaft zittert nach.
      {
        at: 0.03,
        seconds: 0.36,
        level: 0.26,
        paint: (track) => {
          const hertz = track.vary(182);
          for (let index = 0; index < 7; index++) track.tone({ at: index * 0.036, from: hertz, decay: 0.05, attack: 0.006, gain: 1 - index * 0.12 });
        },
      },
    ],
  },

  // Was man trifft. Weich gibt nach, Schale knackt, Kruste schluckt alles.
  "blow-soft": {
    takes: 4,
    level: 0.5,
    parts: [
      { seconds: 0.09, level: 0.9, paint: (track) => track.hiss({ from: track.vary(950), to: 380, decay: 0.05, attack: 0.003, gain: 1, sharpness: 0.9 }) },
      {
        seconds: 0.26,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(260), to: 96, decay: 0.15, attack: 0.004, gain: 1 });
          track.tone({ at: 0.02, from: track.vary(390), to: 240, decay: 0.08, attack: 0.01, gain: 0.5 });
        },
      },
      {
        at: 0.07,
        seconds: 0.34,
        level: 0.35,
        paint: (track) => {
          for (let index = 0; index < 5; index++) bubble(track, track.random() * 0.18, 0.4 + 0.6 * track.random(), 460);
          track.hiss({ from: 700, to: 420, decay: 0.16, attack: 0.03, gain: 0.5, sharpness: 1.4 });
        },
      },
    ],
  },
  "blow-shell": {
    takes: 4,
    level: 0.56,
    parts: [
      {
        seconds: 0.06,
        level: 0.95,
        paint: (track) => {
          for (const at of [0, track.vary(0.011, 0.3)]) track.ring({ at, gain: at === 0 ? 1 : 0.7, strike: 0.0007, modes: [[track.vary(1950, 0.12), 0.026, 1], [track.vary(3300, 0.12), 0.016, 0.7]] });
        },
      },
      // Hohl: Da ist jemand drin.
      { seconds: 0.24, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0018, modes: [[track.vary(530), 0.17, 1], [track.vary(845), 0.13, 0.75], [track.vary(1420), 0.07, 0.4]] }) },
      { at: 0.05, seconds: 0.34, level: 0.3, paint: (track) => debris(track, { over: 0.22, count: 8, low: 1500, high: 3900, decay: 0.024 }) },
    ],
  },
  // Dumpf und mehlig, ohne jeden Klang danach. Man hört, dass es nichts gebracht hat.
  "blow-crust": {
    takes: 4,
    level: 0.46,
    parts: [
      { seconds: 0.06, level: 0.9, paint: (track) => track.hiss({ from: track.vary(620), to: 420, decay: 0.03, attack: 0.002, gain: 1, sharpness: 1 }) },
      { seconds: 0.12, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(215), 0.045, 1], [track.vary(345), 0.035, 0.7], [track.vary(560), 0.02, 0.35]] }) },
      { at: 0.03, seconds: 0.2, level: 0.26, paint: (track) => track.grains({ over: 0.12, count: 16, low: 900, high: 2600, decay: 0.012, gain: 1 }) },
    ],
  },
  // Die Schwachstelle: Darunter ist es offen und hell.
  weak: {
    takes: 3,
    level: 0.4,
    parts: [
      { seconds: 0.04, level: 0.6, paint: (track) => track.hiss({ from: 4200, decay: 0.014, gain: 1 }) },
      { seconds: 0.26, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0012, modes: [[track.vary(980, 0.03), 0.16, 1], [track.vary(1475, 0.03), 0.12, 0.7], [track.vary(2620, 0.04), 0.06, 0.35]] }) },
      { at: 0.05, seconds: 0.36, level: 0.24, paint: (track) => track.grains({ over: 0.24, count: 14, low: 2400, high: 5200, decay: 0.014, gain: 1 }) },
    ],
  },
  // Der letzte Treffer. Alles davor war Anlauf.
  last: {
    takes: 3,
    level: 1,
    parts: [
      {
        seconds: 0.09,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 2400, to: 700, decay: 0.045, gain: 1 });
          track.ring({ gain: 0.8, strike: 0.001, modes: [[track.vary(1250), 0.04, 1], [track.vary(2450), 0.025, 0.7]] });
        },
      },
      {
        seconds: 0.55,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(176), to: 42, decay: 0.42, attack: 0.003, gain: 1 });
          track.tone({ from: track.vary(352), to: 90, decay: 0.24, attack: 0.003, gain: 0.7 });
        },
      },
      { at: 0.07, seconds: 0.7, level: 0.32, paint: (track) => debris(track, { over: 0.5, count: 14, low: 620, high: 2900, decay: 0.05 }) },
    ],
  },

  // Die Kruste.
  "crust-cracked": {
    takes: 3,
    level: 0.5,
    parts: [
      { seconds: 0.06, level: 0.9, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1350), 0.03, 1], [track.vary(2500), 0.02, 0.7]] }) },
      {
        at: 0.02,
        seconds: 0.24,
        level: 1,
        paint: (track) => {
          for (let index = 0; index < 6; index++) track.ring({ at: index * track.vary(0.026, 0.4), gain: 1 - index * 0.12, strike: 0.0009, modes: [[track.vary(900 + index * 160, 0.15), 0.022, 1], [track.vary(2100, 0.2), 0.012, 0.6]] });
        },
      },
      { at: 0.16, seconds: 0.36, level: 0.25, paint: (track) => track.grains({ over: 0.26, count: 16, low: 1500, high: 3800, decay: 0.014, gain: 1 }) },
    ],
  },
  "crust-broken": {
    takes: 3,
    level: 0.58,
    parts: [
      {
        seconds: 0.12,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 2900, to: 1200, decay: 0.05, gain: 0.9 });
          for (let index = 0; index < 3; index++) track.ring({ at: index * track.vary(0.014, 0.4), gain: 0.9 - index * 0.2, strike: 0.0008, modes: [[track.vary(1050, 0.2), 0.045, 1], [track.vary(2250, 0.2), 0.03, 0.7]] });
        },
      },
      { at: 0.015, seconds: 0.42, level: 0.85, paint: (track) => debris(track, { over: 0.26, count: 15, low: 480, high: 2300, decay: 0.055 }) },
      { at: 0.17, seconds: 0.8, level: 0.3, paint: (track) => track.grains({ over: 0.62, count: 40, low: 1500, high: 5200, decay: 0.014, gain: 1 }) },
    ],
  },
  // Wasser löst sie: Es zischt, prickelt und gibt nach.
  "crust-dissolved": {
    takes: 3,
    level: 0.28,
    parts: [
      { seconds: 0.55, level: 0.8, paint: (track) => track.hiss({ from: track.vary(3600), to: 1700, decay: 0.42, attack: 0.03, gain: 1, sharpness: 0.9 }) },
      { at: 0.05, seconds: 0.75, level: 1, paint: (track) => track.grains({ over: 0.6, count: 46, low: 1700, high: 5600, decay: 0.012, gain: 1 }) },
      {
        at: 0.3,
        seconds: 0.6,
        level: 0.35,
        paint: (track) => {
          for (let index = 0; index < 6; index++) bubble(track, track.random() * 0.4, 0.4 + 0.6 * track.random(), 560);
        },
      },
    ],
  },
  // Sie wächst wieder zu. Leise, aber wer hinhört, weiß Bescheid.
  "crust-returned": {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.42, level: 0.7, paint: (track) => groanWood(track, 0.34, [26, 62], [[track.vary(620), 0.016, 1], [track.vary(1340), 0.012, 0.7]]) },
      { at: 0.1, seconds: 0.44, level: 1, paint: (track) => track.grains({ over: 0.3, count: 22, low: 1100, high: 2700, decay: 0.014, gain: 1 }) },
      { at: 0.44, seconds: 0.18, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(300), 0.07, 1], [track.vary(560), 0.045, 0.6]] }) },
    ],
  },

  // Ankündigungen. Jede hat ihren eigenen Rhythmus und ihre eigene Lage, und jede ist zu Ende, wenn der Angriff kommt.
  // Salzkrabbe, 0,5 Sekunden: zweimal zwei trockene Schläge mit den Scheren, dann hält sie den Atem an.
  "warn-crab": {
    takes: 3,
    tuned: true,
    level: 0.9,
    parts: [
      {
        seconds: 0.14,
        level: 0.9,
        paint: (track) => {
          snap(track, 0, 0.85, 1180);
          snap(track, 0.055, 1, 1420);
        },
      },
      {
        at: 0.17,
        seconds: 0.16,
        level: 1,
        paint: (track) => {
          snap(track, 0, 0.9, 1320);
          snap(track, 0.055, 1, 1590);
        },
      },
      { at: 0.27, seconds: 0.2, level: 0.32, paint: (track) => track.hiss({ from: track.vary(1700), to: 2900, decay: 0.12, attack: 0.07, gain: 1, sharpness: 2 }) },
    ],
  },
  // Spuckseestern, 0,6 Sekunden: Er pumpt, dreimal, immer höher und voller.
  "warn-star": {
    takes: 3,
    tuned: true,
    level: 0.7,
    parts: [
      { seconds: 0.2, level: 0.7, paint: (track) => gulp(track, 0, 262, 1) },
      {
        at: 0.16,
        seconds: 0.4,
        level: 1,
        paint: (track) => {
          gulp(track, 0, 330, 0.85);
          gulp(track, 0.16, 440, 1);
        },
      },
      { at: 0.3, seconds: 0.3, level: 0.35, paint: (track) => track.hiss({ from: track.vary(700), to: 1900, decay: 0.13, attack: 0.15, gain: 1, sharpness: 2.2 }) },
    ],
  },
  // Kalkigel, 0,7 Sekunden: Die Stacheln stellen sich auf, ein Rasseln, das schneller und dunkler wird. Dann rollt er los.
  "warn-urchin": {
    takes: 3,
    tuned: true,
    level: 0.64,
    parts: [
      {
        seconds: 0.68,
        level: 1,
        paint: (track) => {
          for (let at = 0; at < 0.56; at += 0.062 - 0.075 * at) {
            const share = at / 0.56;
            track.ring({ at, gain: 0.4 + 0.6 * share, strike: 0.0011, modes: [[track.vary(760 - 220 * share, 0.03), 0.034, 1], [track.vary(1950 - 420 * share, 0.05), 0.018, 0.55]] });
          }
        },
      },
      { at: 0.06, seconds: 0.62, level: 0.55, paint: (track) => track.tone({ from: track.vary(96, 0.02), to: 176, decay: 0.24, attack: 0.36, gain: 1 }) },
      { at: 0.12, seconds: 0.54, level: 0.3, paint: (track) => track.hiss({ from: track.vary(420), to: 820, decay: 0.16, attack: 0.36, gain: 1, sharpness: 1.6 }) },
    ],
  },

  // Der Angriff selbst.
  "snap-crab": {
    takes: 3,
    level: 0.85,
    parts: [
      { seconds: 0.08, level: 0.9, paint: (track) => track.hiss({ from: track.vary(1500), to: 2600, decay: 0.04, attack: 0.012, gain: 1, sharpness: 1.4 }) },
      { at: 0.035, seconds: 0.12, level: 1, paint: (track) => snap(track, 0, 1, 820) },
      { at: 0.08, seconds: 0.2, level: 0.2, paint: (track) => debris(track, { over: 0.12, count: 4, low: 1500, high: 3000, decay: 0.02 }) },
    ],
  },
  "spit-star": {
    takes: 3,
    level: 0.46,
    parts: [
      { seconds: 0.09, level: 1, paint: (track) => track.tone({ from: track.vary(720), to: 190, decay: 0.06, attack: 0.003, gain: 1 }) },
      { at: 0.008, seconds: 0.22, level: 0.8, paint: (track) => track.hiss({ from: track.vary(2100), to: 850, decay: 0.15, attack: 0.008, gain: 1, sharpness: 1.1 }) },
      {
        at: 0.1,
        seconds: 0.26,
        level: 0.3,
        paint: (track) => {
          for (let index = 0; index < 4; index++) bubble(track, track.random() * 0.14, 0.5 + 0.5 * track.random(), 700);
        },
      },
    ],
  },
  // Eine halbe Umdrehung: Stacheln, die nacheinander aufsetzen. Er rollt, solange das weitergeht.
  roll: {
    takes: 4,
    level: 0.4,
    parts: [
      { seconds: 0.2, level: 0.8, paint: (track) => track.tone({ from: track.vary(118), to: 92, decay: 0.13, attack: 0.02, gain: 1 }) },
      {
        seconds: 0.26,
        level: 1,
        paint: (track) => {
          for (let index = 0; index < 7; index++) track.ring({ at: index * 0.029 * track.vary(1, 0.08), gain: 0.55 + 0.45 * track.random(), strike: 0.0014, modes: [[track.vary(640, 0.14), 0.026, 1], [track.vary(1650, 0.15), 0.014, 0.5]] });
        },
      },
      { at: 0.03, seconds: 0.26, level: 0.35, paint: (track) => track.hiss({ from: track.vary(520), to: 340, decay: 0.18, attack: 0.04, gain: 1, sharpness: 1.2 }) },
    ],
  },
  // Spucke trifft auf.
  spit: {
    takes: 3,
    level: 0.38,
    parts: [
      { seconds: 0.09, level: 1, paint: (track) => track.hiss({ from: track.vary(1500), to: 560, decay: 0.05, attack: 0.003, gain: 1 }) },
      { seconds: 0.16, level: 0.8, paint: (track) => track.tone({ from: track.vary(340), to: 150, decay: 0.08, attack: 0.004, gain: 1 }) },
      { at: 0.06, seconds: 0.36, level: 0.35, paint: (track) => track.grains({ over: 0.24, count: 16, low: 1900, high: 4600, decay: 0.012, gain: 1 }) },
    ],
  },
  // Krabbenbeine auf Fels. So hört man, wer hinter einem ist.
  scuttle: {
    takes: 4,
    level: 0.17,
    parts: [
      { seconds: 0.05, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(1500, 0.12), 0.018, 1], [track.vary(2700, 0.12), 0.012, 0.5]] }) },
      { at: 0.038, seconds: 0.05, level: 0.8, paint: (track) => track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(1240, 0.12), 0.018, 1], [track.vary(2300, 0.12), 0.012, 0.5]] }) },
      { at: 0.07, seconds: 0.08, level: 0.5, paint: (track) => track.grains({ over: 0.04, count: 4, low: 1300, high: 2500, decay: 0.012, gain: 1 }) },
    ],
  },
  // Umgeworfen: Es schlägt auf und liegt.
  topple: {
    takes: 3,
    level: 0.5,
    parts: [
      { seconds: 0.2, level: 1, paint: (track) => track.tone({ from: track.vary(210), to: 72, decay: 0.14, attack: 0.003, gain: 1 }) },
      { at: 0.02, seconds: 0.22, level: 0.7, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(370), 0.1, 1], [track.vary(680), 0.07, 0.7], [track.vary(1150), 0.04, 0.4]] }) },
      { at: 0.17, seconds: 0.32, level: 0.35, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(410), 0.08, 1], [track.vary(760), 0.05, 0.6]] }) },
    ],
  },
  // Besiegt. Kein Schrei. Es sinkt zusammen, und ein letzter Atem geht hinaus.
  defeated: {
    takes: 3,
    level: 0.23,
    parts: [
      { seconds: 0.3, level: 0.9, paint: (track) => debris(track, { over: 0.18, count: 7, low: 380, high: 1300, decay: 0.05 }) },
      { at: 0.1, seconds: 0.8, level: 1, paint: (track) => track.hiss({ from: track.vary(720), to: 260, decay: 0.62, attack: 0.09, gain: 1, sharpness: 1.8 }) },
      { at: 0.24, seconds: 0.7, level: 0.25, paint: (track) => track.grains({ over: 0.5, count: 18, low: 1300, high: 3200, decay: 0.014, gain: 1 }) },
    ],
  },
  // Gerettet: Es ist wieder im Wasser und schüttelt sich.
  rescued: {
    takes: 3,
    tuned: true,
    level: 0.36,
    parts: [
      { seconds: 0.4, level: 0.8, paint: (track) => track.hiss({ from: track.vary(1500), to: 600, decay: 0.28, attack: 0.02, gain: 1 }) },
      {
        at: 0.12,
        seconds: 0.7,
        level: 1,
        paint: (track) => {
          for (const [index, hertz] of [262, 330, 392, 523.25].entries()) track.tone({ at: index * 0.11, from: hertz, to: hertz * 1.5, decay: track.vary(0.1, 0.2), attack: 0.008, gain: 0.7 + index * 0.1 });
        },
      },
      { at: 0.56, seconds: 0.62, level: 0.3, paint: (track) => chime(track, 783.99, 0, 1) },
    ],
  },

  // Die eigene Figur.
  dodge: {
    takes: 4,
    level: 0.27,
    parts: [
      { seconds: 0.12, level: 0.7, paint: (track) => track.hiss({ from: track.vary(460), to: 800, decay: 0.07, attack: 0.012, gain: 1, sharpness: 1.1 }) },
      { at: 0.015, seconds: 0.32, level: 1, paint: (track) => whoosh(track, { low: 340, top: 980, seconds: 0.14, sharpness: 0.9 }) },
      { at: 0.17, seconds: 0.24, level: 0.4, paint: (track) => track.grains({ over: 0.14, count: 11, low: 700, high: 1900, decay: 0.018, gain: 1 }) },
    ],
  },
  hurt: {
    takes: 4,
    level: 0.72,
    parts: [
      { seconds: 0.12, level: 0.9, paint: (track) => track.hiss({ from: track.vary(1100), to: 400, decay: 0.05, attack: 0.002, gain: 1 }) },
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(190), to: 62, decay: 0.2, attack: 0.003, gain: 1 });
          track.tone({ from: track.vary(370), to: 160, decay: 0.08, attack: 0.003, gain: 0.5 });
        },
      },
      // Es drückt die Luft heraus.
      { at: 0.07, seconds: 0.36, level: 0.5, paint: (track) => track.hiss({ from: track.vary(1250), to: 620, decay: 0.24, attack: 0.02, gain: 1, sharpness: 1.7 }) },
    ],
  },
  // Wenig Leben: Der Atem geht flach und kommt nicht ganz an.
  wheeze: {
    takes: 4,
    level: 0.19,
    parts: [
      { seconds: 0.5, level: 0.8, paint: (track) => track.hiss({ from: track.vary(1050), to: 1750, decay: 0.24, attack: 0.18, gain: 1, sharpness: 2 }) },
      { at: 0.5, seconds: 0.62, level: 1, paint: (track) => track.hiss({ from: track.vary(1150), to: 560, decay: 0.42, attack: 0.07, gain: 1, sharpness: 1.4 }) },
      { at: 0.56, seconds: 0.36, level: 0.2, paint: (track) => groanWood(track, 0.28, [34, 22], [[track.vary(420), 0.022, 1], [track.vary(960), 0.014, 0.7]]) },
    ],
  },
  sip: {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.05, level: 0.4, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(1650), 0.03, 1], [track.vary(2900), 0.018, 0.4]] }) },
      { at: 0.05, seconds: 0.24, level: 1, paint: (track) => track.hiss({ from: track.vary(1300), to: 2400, decay: 0.13, attack: 0.07, gain: 1, sharpness: 2.2 }) },
      { at: 0.21, seconds: 0.16, level: 0.6, paint: (track) => gulp(track, 0, track.vary(210), 1) },
    ],
  },
  // Aufgegessen, und es wird warm.
  eaten: {
    takes: 3,
    level: 0.24,
    parts: [
      { seconds: 0.18, level: 0.9, paint: (track) => gulp(track, 0, track.vary(180), 1) },
      { at: 0.16, seconds: 0.6, level: 0.8, paint: (track) => track.hiss({ from: track.vary(980), to: 520, decay: 0.42, attack: 0.09, gain: 1, sharpness: 1.2 }) },
      { at: 0.24, seconds: 0.2, level: 0.35, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(520), 0.09, 1], [track.vary(1240), 0.05, 0.6]] }) },
    ],
  },

  // Der Eimer.
  pour: {
    takes: 3,
    level: 0.34,
    parts: [
      { seconds: 0.26, level: 0.7, paint: (track) => track.hiss({ from: track.vary(700), to: 1500, decay: 0.16, attack: 0.05, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.06,
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          track.hiss({ from: track.vary(1700), to: 650, decay: 0.34, attack: 0.02, gain: 1 });
          track.tone({ from: track.vary(190), to: 88, decay: 0.12, attack: 0.006, gain: 0.7 });
        },
      },
      { at: 0.26, seconds: 0.7, level: 0.35, paint: (track) => debris(track, { over: 0.5, count: 14, low: 900, high: 2700, decay: 0.026 }) },
    ],
  },
  fill: {
    takes: 3,
    level: 0.2,
    parts: [
      { seconds: 0.1, level: 0.6, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(390), 0.07, 1], [track.vary(930), 0.05, 0.6]] }) },
      {
        at: 0.03,
        seconds: 0.44,
        level: 1,
        paint: (track) => {
          // Je voller, desto höher.
          for (let index = 0; index < 9; index++) track.tone({ at: index * 0.036, from: track.vary(250 + index * 38, 0.06), to: 420 + index * 60, decay: 0.07, attack: 0.007, gain: 0.6 + 0.4 * track.random() });
        },
      },
      { at: 0.34, seconds: 0.34, level: 0.3, paint: (track) => track.hiss({ from: track.vary(900), to: 620, decay: 0.22, attack: 0.05, gain: 1, sharpness: 1.4 }) },
    ],
  },
  // Leer: Blech, ein Henkel und ein einziger Tropfen.
  empty: {
    takes: 3,
    level: 0.26,
    parts: [
      { seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.002, modes: [[track.vary(610), 0.13, 1], [track.vary(1390), 0.1, 0.7], [track.vary(2310), 0.06, 0.4]] }) },
      { at: 0.09, seconds: 0.16, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.0015, modes: [[track.vary(1750), 0.08, 1], [track.vary(2900), 0.05, 0.6]] }) },
      { at: 0.27, seconds: 0.16, level: 0.4, paint: (track) => bubble(track, 0, 1, 1150) },
    ],
  },
  // Ein Igel in vollem Lauf gegen die Wand: Stein auf Stein, dann bröckelt es, und er kippelt aus.
  crash: {
    takes: 3,
    level: 0.66,
    parts: [
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(190), to: 58, decay: 0.17, attack: 0.002, gain: 1 });
          track.hiss({ from: 2300, to: 700, decay: 0.06, gain: 0.7 });
          track.ring({ gain: 0.9, strike: 0.0012, modes: [[track.vary(290), 0.1, 1], [track.vary(720), 0.07, 0.8], [track.vary(1480), 0.04, 0.5]] });
        },
      },
      { at: 0.03, seconds: 0.55, level: 0.6, paint: (track) => debris(track, { over: 0.36, count: 16, low: 420, high: 2000, decay: 0.05 }) },
      {
        at: 0.3,
        seconds: 0.5,
        level: 0.4,
        paint: (track) => {
          for (let index = 0; index < 4; index++) track.ring({ at: index * track.vary(0.1 - index * 0.013, 0.1), gain: 1 - index * 0.2, strike: 0.002, modes: [[track.vary(520, 0.08), 0.05, 1], [track.vary(1130, 0.08), 0.03, 0.6]] });
        },
      },
    ],
  },
} satisfies Readonly<Record<string, Recipe>>;

export type FightSound = keyof typeof FIGHT_SOUNDS;
