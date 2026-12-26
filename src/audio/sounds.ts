import type { TileId } from "../contracts";
import { render, type Samples, type Track } from "./synth";

/** Wonach etwas klingt, wenn man darauf tritt oder schlägt. */
export type Material = "stone" | "coral" | "wood" | "plant";

const MATERIALS: Readonly<Record<TileId, Material>> = {
  coral: "coral",
  "dead-coral": "coral",
  algae: "plant",
  "dry-algae": "plant",
  planks: "wood",
  "harbor-deck": "wood",
  ladder: "wood",
};
/** Unbekannte Kacheln klingen nach Fels, davon gibt es am meisten. */
export const materialOf = (tile: TileId | null): Material => MATERIALS[tile ?? ""] ?? "stone";

export type SoundName =
  | `${"step" | "hit" | "break"}-${Material}`
  | "step-water"
  | "stroke"
  | "splash"
  | "surface"
  | "bubbles"
  | "heart"
  | "gasp"
  | "faint"
  | "wake"
  | "drip"
  | "gate"
  | "boom"
  | "groan"
  | "gurgle"
  | "gull"
  | "found"
  | "gift"
  | "radio-on"
  | "radio-off";

interface Recipe {
  readonly seconds: number;
  /** Wie viele Fassungen es gibt, sonst `TAKES`. Was man selten hört, braucht weniger und ist beim Start schneller fertig. */
  readonly takes?: number;
  /** Lautstärke im Spiel, 1 ist volle Aussteuerung. */
  readonly level: number;
  readonly paint: (track: Track) => void;
}

/** Ein angeschlagener Körper: mehrere Töne zugleich, die hohen verklingen zuerst. */
function strike(track: Track, tones: readonly number[], decay: number, gain: number, at = 0): void {
  const pitch = track.vary(1, 0.06);
  for (const [index, tone] of tones.entries()) {
    track.tone({ at, from: tone * pitch * track.vary(1, 0.015), decay: decay / (1 + index * 0.55), gain: gain / (1 + index * 0.7) });
  }
}

/** Ferse und Ballen. Beide zusammen klingen nach Gehen, einer allein nach Klopfen. */
function tread(track: Track, foot: (at: number, gain: number) => void): void {
  foot(0, 1);
  foot(track.vary(0.05, 0.2), 0.45);
}

const bubble = (track: Track, at: number, gain: number) => {
  const from = track.vary(620, 0.45);
  track.tone({ at, from, to: from * 1.7, decay: track.vary(0.09, 0.3), attack: 0.006, gain });
};

/** Steigt ein Ton hell auf, liegt etwas Neues in der Hand. */
const chime = (track: Track, tone: number, at: number, gain: number) => {
  track.tone({ at, from: tone, decay: 0.42, attack: 0.003, gain });
  track.tone({ at, from: tone * 2.76, decay: 0.16, gain: gain * 0.32 });
  track.tone({ at, from: tone * 5.4, decay: 0.06, gain: gain * 0.14 });
};

const RECIPES: Readonly<Record<SoundName, Recipe>> = {
  "step-stone": {
    seconds: 0.2,
    level: 0.3,
    paint: (track) =>
      tread(track, (at, gain) => {
        track.tone({ at, from: track.vary(190), to: 105, decay: 0.05, gain: gain * 0.6 });
        track.hiss({ at, from: track.vary(1300, 0.2), decay: 0.06, gain: gain * 0.7 });
        track.grains({ at, over: 0.05, count: 3, low: 2200, high: 4600, decay: 0.014, gain: gain * 0.35 });
      }),
  },
  "step-coral": {
    seconds: 0.22,
    level: 0.3,
    paint: (track) =>
      tread(track, (at, gain) => {
        track.tone({ at, from: track.vary(150), to: 95, decay: 0.05, gain: gain * 0.5 });
        track.grains({ at, over: 0.09, count: 8, low: 2400, high: 6200, decay: 0.018, gain: gain * 0.7 });
      }),
  },
  "step-wood": {
    seconds: 0.26,
    level: 0.18,
    paint: (track) =>
      tread(track, (at, gain) => {
        strike(track, [172, 296, 505], 0.13, gain * 0.7, at);
        track.hiss({ at, from: track.vary(900, 0.2), decay: 0.03, gain: gain * 0.35 });
      }),
  },
  "step-plant": {
    seconds: 0.24,
    level: 0.16,
    paint: (track) => tread(track, (at, gain) => track.hiss({ at, from: track.vary(1900, 0.2), to: 1100, decay: 0.12, attack: 0.02, gain })),
  },
  "step-water": {
    seconds: 0.36,
    level: 0.27,
    paint: (track) => {
      track.hiss({ from: track.vary(1700), to: 600, decay: 0.2, attack: 0.008, gain: 0.8 });
      track.tone({ from: track.vary(190), to: 90, decay: 0.08, gain: 0.4 });
      for (let index = 0; index < 3; index++) bubble(track, 0.05 + track.random() * 0.14, 0.18);
    },
  },

  "hit-stone": {
    seconds: 0.24,
    level: 0.62,
    paint: (track) => {
      strike(track, [870, 1390, 2230, 3480], 0.06, 0.7);
      track.tone({ from: track.vary(210), to: 95, decay: 0.09, gain: 0.8 });
      track.hiss({ from: track.vary(2300, 0.15), decay: 0.035, gain: 0.7 });
      track.grains({ at: 0.03, over: 0.13, count: 5, low: 1800, high: 4800, decay: 0.014, gain: 0.25 });
    },
  },
  "hit-coral": {
    seconds: 0.28,
    level: 0.52,
    paint: (track) => {
      strike(track, [1510, 2390, 3720], 0.12, 0.6);
      track.tone({ from: track.vary(240), to: 130, decay: 0.06, gain: 0.5 });
      track.grains({ over: 0.14, count: 9, low: 2600, high: 6500, decay: 0.016, gain: 0.5 });
    },
  },
  "hit-wood": {
    seconds: 0.3,
    level: 0.36,
    paint: (track) => {
      strike(track, [228, 402, 676, 1090], 0.16, 0.8);
      track.hiss({ from: track.vary(1300, 0.15), decay: 0.03, gain: 0.5 });
    },
  },
  "hit-plant": {
    seconds: 0.24,
    level: 0.34,
    paint: (track) => {
      track.hiss({ from: track.vary(1300), to: 2600, decay: 0.14, attack: 0.03, gain: 0.8, sharpness: 1.2 });
      track.grains({ at: 0.02, over: 0.1, count: 6, low: 900, high: 2400, decay: 0.02, gain: 0.4 });
    },
  },

  "break-stone": {
    seconds: 0.6,
    level: 0.8,
    paint: (track) => {
      track.tone({ from: track.vary(165), to: 55, decay: 0.2, gain: 1 });
      track.hiss({ from: 2600, to: 500, decay: 0.2, gain: 0.8 });
      strike(track, [640, 1010, 1720], 0.08, 0.4);
      track.grains({ at: 0.04, over: 0.42, count: 26, low: 700, high: 3600, decay: 0.03, gain: 0.55 });
    },
  },
  "break-coral": {
    seconds: 0.6,
    level: 0.85,
    paint: (track) => {
      track.tone({ from: track.vary(190), to: 80, decay: 0.12, gain: 0.7 });
      track.hiss({ from: 4200, to: 1500, decay: 0.14, gain: 0.7 });
      for (let index = 0; index < 5; index++) strike(track, [track.vary(2100, 0.35), track.vary(3400, 0.3)], 0.12, 0.22, track.random() * 0.24);
      track.grains({ at: 0.02, over: 0.4, count: 26, low: 2000, high: 6500, decay: 0.02, gain: 0.55 });
    },
  },
  "break-wood": {
    seconds: 0.55,
    level: 0.62,
    paint: (track) => {
      strike(track, [148, 262, 455, 790], 0.24, 1);
      for (let index = 0; index < 4; index++) track.hiss({ at: index * track.vary(0.028, 0.4), from: track.vary(1900, 0.4), decay: 0.03, gain: 0.7 });
      strike(track, [330, 610], 0.12, 0.35, 0.16);
    },
  },
  "break-plant": {
    seconds: 0.45,
    level: 0.4,
    paint: (track) => {
      track.hiss({ from: 900, to: 3000, decay: 0.26, attack: 0.05, gain: 0.9, sharpness: 1.1 });
      track.tone({ at: 0.09, from: 320, to: 140, decay: 0.09, gain: 0.5 });
      track.grains({ at: 0.04, over: 0.26, count: 14, low: 1000, high: 3200, decay: 0.022, gain: 0.45 });
    },
  },

  stroke: {
    seconds: 0.75,
    level: 0.13,
    paint: (track) => track.hiss({ from: track.vary(340), to: 640, decay: 0.55, attack: 0.18, gain: 1, sharpness: 0.9 }),
  },
  splash: {
    seconds: 1.1,
    level: 0.46,
    paint: (track) => {
      track.tone({ from: track.vary(150), to: 48, decay: 0.24, gain: 0.8 });
      track.hiss({ from: 3200, to: 420, decay: 0.75, attack: 0.006, gain: 1 });
      track.grains({ at: 0.08, over: 0.5, count: 20, low: 1600, high: 5200, decay: 0.03, gain: 0.3 });
      for (let index = 0; index < 9; index++) bubble(track, 0.12 + track.random() * 0.6, 0.2);
    },
  },
  surface: {
    seconds: 0.9,
    level: 0.34,
    paint: (track) => {
      track.hiss({ from: 700, to: 2400, decay: 0.5, attack: 0.05, gain: 0.9 });
      track.grains({ at: 0.1, over: 0.6, count: 18, low: 1700, high: 4800, decay: 0.03, gain: 0.4 });
      for (let index = 0; index < 5; index++) bubble(track, 0.15 + track.random() * 0.5, 0.2);
    },
  },
  bubbles: {
    seconds: 0.8,
    level: 0.16,
    paint: (track) => {
      const count = 3 + Math.floor(track.random() * 4);
      for (let index = 0; index < count; index++) bubble(track, (index + track.random()) * 0.085, 0.5 + track.random() * 0.5);
    },
  },
  // Zwei dumpfe Schläge. Der Oberton trägt sie auch durch kleine Lautsprecher, die so tiefe Töne verschlucken.
  heart: {
    seconds: 0.42,
    level: 0.7,
    paint: (track) => {
      for (const [at, gain] of [[0, 1], [0.15, 0.68]] as const) {
        track.tone({ at, from: track.vary(78, 0.04), to: 44, decay: 0.2, attack: 0.008, gain });
        track.tone({ at, from: track.vary(168, 0.04), to: 96, decay: 0.09, attack: 0.006, gain: gain * 0.5 });
        track.hiss({ at, from: 240, decay: 0.05, attack: 0.004, gain: gain * 0.22 });
      }
    },
  },
  // Aufgetaucht, gerade noch: einmal tief Luft holen und wieder aus.
  gasp: {
    seconds: 1.35,
    level: 0.3,
    paint: (track) => {
      track.hiss({ from: track.vary(900), to: 2100, decay: 0.42, attack: 0.2, gain: 1, sharpness: 1.1 });
      track.hiss({ at: 0.02, from: track.vary(2600), to: 3600, decay: 0.3, attack: 0.16, gain: 0.4, sharpness: 1.6 });
      track.hiss({ at: 0.62, from: track.vary(1300), to: 620, decay: 0.6, attack: 0.1, gain: 0.5, sharpness: 0.9 });
    },
  },
  // Die letzte Luft geht hinaus, und alles wird tief und fern.
  faint: {
    seconds: 1.5,
    level: 0.42,
    paint: (track) => {
      track.tone({ from: track.vary(150, 0.04), to: 38, decay: 1.4, attack: 0.05, gain: 1 });
      track.hiss({ from: 700, to: 130, decay: 1.2, attack: 0.08, gain: 0.5 });
      for (let index = 0; index < 7; index++) {
        const from = track.vary(420 + index * 45, 0.2);
        track.tone({ at: 0.08 + index * 0.09 * track.vary(1, 0.3), from, to: from * 1.7, decay: 0.07, attack: 0.01, gain: 0.34 - index * 0.035 });
      }
    },
  },
  // Zweimal husten, dann knarrt das Brett darunter.
  wake: {
    seconds: 1.7,
    level: 0.24,
    paint: (track) => {
      for (const [at, gain] of [[0.02, 1], [0.34, 0.7]] as const) {
        track.hiss({ at, from: track.vary(1150), to: 480, decay: 0.2, attack: 0.012, gain, sharpness: 1.2 });
        track.tone({ at, from: track.vary(210), to: 120, decay: 0.12, attack: 0.012, gain: gain * 0.45 });
      }
      track.hiss({ at: 0.62, from: track.vary(850), to: 1700, decay: 0.4, attack: 0.18, gain: 0.32, sharpness: 1.1 });
      for (let index = 0; index < 6; index++) {
        track.tone({ at: 0.95 + index * 0.055, from: track.vary(230 + index * 16, 0.05), to: 190, decay: 0.05, gain: 0.3 - index * 0.03 });
      }
    },
  },
  drip: {
    seconds: 0.3,
    level: 0.17,
    paint: (track) => {
      const from = track.vary(1250, 0.3);
      track.tone({ from: from * 1.6, decay: 0.012, gain: 0.3 });
      track.tone({ at: 0.018, from, to: from * 1.55, decay: 0.11, attack: 0.004, gain: 1 });
    },
  },

  found: { seconds: 0.5, level: 0.2, paint: (track) => chime(track, 523.25, 0, 1) },
  gift: {
    seconds: 0.85,
    level: 0.26,
    paint: (track) => {
      for (const [index, tone] of [392, 523.25, 783.99].entries()) chime(track, tone, index * 0.085, 0.75 + index * 0.12);
    },
  },

  "radio-on": {
    seconds: 0.2,
    level: 0.3,
    paint: (track) => {
      track.hiss({ from: 1900, decay: 0.012, gain: 1, sharpness: 2 });
      track.hiss({ at: 0.03, from: 1500, to: 2300, decay: 0.12, attack: 0.02, gain: 0.5, sharpness: 1.4 });
    },
  },
  "radio-off": {
    seconds: 0.24,
    level: 0.3,
    paint: (track) => {
      track.hiss({ from: 2300, to: 1300, decay: 0.16, gain: 0.8, sharpness: 1.4 });
      track.hiss({ at: 0.07, from: 1400, decay: 0.014, gain: 1, sharpness: 2 });
    },
  },

  // Das Schott: Der Riegel springt, das Eisen schreit sich nach oben, dann schlägt es an.
  gate: {
    seconds: 3.2,
    takes: 1,
    level: 0.75,
    paint: (track) => {
      strike(track, [310, 742, 1230, 2110], 0.24, 0.9);
      track.tone({ from: 120, to: 60, decay: 0.3, gain: 0.8 });
      for (const [index, tone] of [196, 294, 447, 688].entries()) {
        track.tone({ at: 0.35, from: tone * track.vary(1, 0.03), to: tone * 1.32, decay: 2, attack: 0.4, gain: 0.3 / (1 + index * 0.4) });
      }
      track.hiss({ at: 0.35, from: 900, to: 1700, decay: 1.9, attack: 0.35, gain: 0.35, sharpness: 4 });
      // Kettenglieder laufen über die Rolle.
      for (let index = 0; index < 13; index++) strike(track, [track.vary(1450, 0.1), track.vary(2320, 0.1)], 0.07, 0.3, 0.42 + index * 0.115 + track.random() * 0.03);
      strike(track, [98, 187, 342, 590], 0.7, 1.3, 1.95);
      track.grains({ at: 2, over: 0.5, count: 16, low: 500, high: 2400, decay: 0.04, gain: 0.35 });
    },
  },
  // Ein Schlag durch den ganzen Fels. Die Obertöne sind für kleine Lautsprecher, die den Rest verschlucken.
  boom: {
    seconds: 3,
    takes: 2,
    level: 0.8,
    paint: (track) => {
      track.tone({ from: 74, to: 31, decay: 2.4, attack: 0.012, gain: 1 });
      track.tone({ from: track.vary(148, 0.04), to: 62, decay: 1.4, attack: 0.01, gain: 0.5 });
      track.hiss({ from: 420, to: 90, decay: 1.8, attack: 0.02, gain: 0.55, sharpness: 0.7 });
      track.grains({ at: 0.15, over: 1.5, count: 22, low: 180, high: 1100, decay: 0.06, gain: 0.3 });
    },
  },
  // Der Fels trägt plötzlich sein eigenes Gewicht.
  groan: {
    seconds: 2.6,
    takes: 3,
    level: 0.5,
    paint: (track) => {
      const from = track.vary(92, 0.12);
      for (const [index, part] of [1, 1.49, 2.02, 2.96].entries()) {
        track.tone({ at: index * 0.03, from: from * part, to: from * part * track.vary(0.72, 0.1), decay: 2.2 - index * 0.25, attack: 0.45, gain: 0.8 / (1 + index * 0.5) });
      }
      track.hiss({ from: 260, to: 150, decay: 2, attack: 0.5, gain: 0.4, sharpness: 2.5 });
      track.grains({ at: 0.5, over: 1.4, count: 18, low: 320, high: 1900, decay: 0.035, gain: 0.4 });
    },
  },
  // Der letzte Rest geht durch ein Loch, das zu klein dafür ist.
  gurgle: {
    seconds: 1.6,
    takes: 4,
    level: 0.4,
    paint: (track) => {
      for (let at = 0; at < 1.15; at += 0.045 + track.random() * 0.06) {
        const from = 190 + 260 * at + track.random() * 160;
        track.tone({ at, from, to: from * 1.5, decay: track.vary(0.1, 0.3), attack: 0.012, gain: 0.45 + 0.5 * track.random() });
      }
      track.hiss({ from: 380, to: 900, decay: 1.4, attack: 0.3, gain: 0.35, sharpness: 1.6 });
    },
  },
  // Eine Möwe, weit weg. Sie hat etwas dazu zu sagen.
  gull: {
    seconds: 1.5,
    takes: 2,
    level: 0.2,
    paint: (track) => {
      for (const [at, gain, length] of [[0, 1, 0.34], [0.38, 0.8, 0.24], [0.66, 0.65, 0.22], [0.92, 0.45, 0.2]] as const) {
        const from = track.vary(1240, 0.05);
        for (const [part, share] of [[1, 1], [2.01, 0.7], [3.02, 0.3]] as const) {
          track.tone({ at, from: from * part, to: from * part * 0.76, decay: length, attack: 0.035, gain: gain * share });
        }
        track.hiss({ at, from: from * 2, to: from * 1.5, decay: length * 0.8, attack: 0.03, gain: gain * 0.16, sharpness: 5 });
      }
    },
  },
};

export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];
/** So viele Fassungen gibt es von jedem Klang. Zwei gleiche Schritte hintereinander klingen nach Maschine. */
export const TAKES = 5;

export const takesOf = (name: SoundName) => RECIPES[name].takes ?? TAKES;
export const levelOf = (name: SoundName) => RECIPES[name].level;

export function renderSound(name: SoundName, take: number, rate: number): Samples {
  const { seconds, paint } = RECIPES[name];
  return render(seconds, rate, SOUND_NAMES.indexOf(name) * TAKES + take, paint);
}
