import type { TileId } from "../contracts";
import { OPENING_RECIPES, type OpeningSound } from "./openingSounds";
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
  | "press"
  | "relief"
  | "breath"
  | "heart"
  | "gasp"
  | "faint"
  | "wake"
  | "drip"
  | "creak"
  | "rope"
  | "lap"
  | "tick"
  | "trickle"
  | "gate"
  | "boom"
  | "groan"
  | "shift"
  | "gurgle"
  | "slosh"
  | "gull"
  | "found"
  | "gift"
  | "craft"
  | "radio-on"
  | "radio-off"
  | "crumble"
  | OpeningSound;

/** Ein Teil eines Klangs. Jeder wird für sich gerechnet und erst beim Spielen dazugelegt, jedes Mal ein wenig anders. */
interface Part {
  /** Beginn in Sekunden. */
  readonly at?: number;
  readonly seconds: number;
  /** Anteil an der Lautstärke des Klangs. */
  readonly level: number;
  readonly paint: (track: Track) => void;
}

export interface Recipe {
  /** Wie viele Fassungen es gibt, sonst `TAKES`. Was man selten hört, braucht weniger und ist beim Start schneller fertig. */
  readonly takes?: number;
  /** Lautstärke im Spiel, 1 ist volle Aussteuerung. */
  readonly level: number;
  /** Gestimmt: weicht in der Höhe kaum ab. */
  readonly tuned?: true;
  /** Kurze Töne haben drei: Anschlag, Körper, Nachklang. */
  readonly parts: readonly Part[];
}

/** Luftblase: Je größer, desto tiefer. Beim Aufsteigen wird sie höher. */
const bubble = (track: Track, at: number, gain: number, hertz = 620) => {
  const from = track.vary(hertz, 0.35);
  track.tone({ at, from, to: from * 1.6, decay: track.vary(0.07, 0.3), attack: 0.005, gain });
};

/** Ein angetipptes Glas: Steigt ein Ton hell auf, liegt etwas Neues in der Hand. Der Ton bleibt, das Glas ist jedes Mal ein anderes. */
const chime = (track: Track, tone: number, at: number, gain: number) => {
  track.tone({ at, from: tone, decay: track.vary(0.42, 0.12), attack: 0.003, gain });
  track.tone({ at, from: tone * track.vary(2.76, 0.012), decay: track.vary(0.16, 0.25), gain: gain * track.vary(0.32, 0.35) });
  track.tone({ at, from: tone * track.vary(5.4, 0.02), decay: 0.06, gain: gain * track.vary(0.14, 0.5) });
};
/** Der Fingernagel am Glas. */
const clink = (track: Track, at = 0, gain = 1) => track.ring({ at, gain, strike: 0.0008, modes: [[track.vary(3100, 0.1), 0.02, 1], [track.vary(4700, 0.1), 0.012, 0.6]] });
/** Was im Glas noch weitersingt, zwei Oktaven höher und mit einem leisen Schweben. */
const shimmer = (track: Track, tone: number, seconds: number) => {
  for (const detune of [1, track.vary(1.004, 0.002)]) track.tone({ from: tone * 4 * detune, decay: seconds, attack: 0.05, gain: 0.5 });
  track.grains({ over: seconds * 0.6, count: 6, low: 3200, high: 6400, decay: 0.01, gain: 0.25 });
};

/** Splitter, Brocken, Brösel: Jeder ist ein eigener kleiner Körper und schlägt für sich auf. */
function debris(track: Track, { over, count, low, high, decay }: { readonly over: number; readonly count: number; readonly low: number; readonly high: number; readonly decay: number }): void {
  for (let index = 0; index < count; index++) {
    const place = track.random() ** 1.5;
    const hertz = low * (high / low) ** track.random();
    const length = decay * (0.5 + track.random());
    track.ring({ at: place * over, gain: (0.35 + 0.65 * track.random()) * (1 - 0.7 * place), strike: 0.001, modes: [[hertz, length, 1], [hertz * 1.73, length * 0.6, 0.5]] });
  }
}

/** Holz, das unter Last ruckt: viele kleine Stöße, erst zögernd, dann schneller, durch denselben Balken. */
function groanWood(track: Track, seconds: number, pulses: readonly [from: number, to: number], modes: readonly (readonly [number, number, number])[]): void {
  for (let at = 0.01; at < seconds; ) {
    const share = at / seconds;
    track.ring({ at, gain: Math.sin(Math.PI * Math.min(1, share * 0.94 + 0.06)) ** 1.2 * (0.6 + 0.4 * track.random()), strike: 0.0025, modes: modes.map(([hertz, length, gain]) => [hertz * (1 + 0.05 * share), length, gain]) });
    at += track.vary(1 / (pulses[0] + (pulses[1] - pulses[0]) * share), 0.18);
  }
}

const RECIPES: Readonly<Record<SoundName, Recipe>> = {
  // Schritte: Ferse, Ballen, und was darunter nachgibt. Weich angesetzt, nie wie ein Schlag.
  "step-stone": {
    level: 0.26,
    parts: [
      {
        seconds: 0.1,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(135), to: 72, decay: 0.07, attack: 0.006, gain: 1 });
          track.hiss({ from: track.vary(520, 0.15), decay: 0.045, attack: 0.006, gain: 0.55 });
        },
      },
      { at: 0.07, seconds: 0.13, level: 0.55, paint: (track) => track.hiss({ from: track.vary(1050, 0.15), to: 640, decay: 0.09, attack: 0.016, gain: 1, sharpness: 1.1 }) },
      { at: 0.09, seconds: 0.14, level: 0.2, paint: (track) => track.grains({ over: 0.08, count: 6, low: 1100, high: 2700, decay: 0.014, gain: 1 }) },
    ],
  },
  "step-coral": {
    level: 0.25,
    parts: [
      {
        seconds: 0.1,
        level: 0.8,
        paint: (track) => {
          track.tone({ from: track.vary(120), to: 74, decay: 0.06, attack: 0.007, gain: 1 });
          track.hiss({ from: track.vary(760, 0.15), decay: 0.04, attack: 0.006, gain: 0.6 });
        },
      },
      { at: 0.03, seconds: 0.18, level: 0.8, paint: (track) => track.grains({ over: 0.1, count: 13, low: 900, high: 2900, decay: 0.018, gain: 1 }) },
      { at: 0.12, seconds: 0.2, level: 0.25, paint: (track) => track.grains({ over: 0.13, count: 8, low: 2000, high: 4200, decay: 0.012, gain: 1 }) },
    ],
  },
  "step-wood": {
    level: 0.32,
    parts: [
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.007, modes: [[track.vary(98), 0.13, 1], [track.vary(187), 0.09, 0.6], [track.vary(322), 0.06, 0.28]] });
          track.hiss({ from: 460, decay: 0.03, attack: 0.005, gain: 0.45 });
        },
      },
      { at: 0.08, seconds: 0.16, level: 0.5, paint: (track) => track.ring({ gain: 1, strike: 0.006, modes: [[track.vary(131), 0.1, 1], [track.vary(248), 0.07, 0.5], [track.vary(430), 0.04, 0.25]] }) },
      { at: 0.1, seconds: 0.22, level: 0.14, paint: (track) => groanWood(track, 0.16, [34, 52], [[track.vary(340), 0.03, 1], [track.vary(610), 0.02, 0.5]]) },
    ],
  },
  "step-plant": {
    level: 0.1,
    parts: [
      { seconds: 0.12, level: 0.7, paint: (track) => track.hiss({ from: track.vary(430), decay: 0.07, attack: 0.014, gain: 1 }) },
      { at: 0.03, seconds: 0.24, level: 1, paint: (track) => track.hiss({ from: track.vary(1500, 0.15), to: 850, decay: 0.16, attack: 0.03, gain: 1 }) },
      { at: 0.13, seconds: 0.2, level: 0.35, paint: (track) => track.grains({ over: 0.12, count: 7, low: 800, high: 2100, decay: 0.024, gain: 1 }) },
    ],
  },
  "step-water": {
    level: 0.25,
    parts: [
      {
        seconds: 0.16,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: track.vary(1500), to: 700, decay: 0.09, attack: 0.005, gain: 1 });
          track.tone({ from: track.vary(170), to: 85, decay: 0.07, attack: 0.005, gain: 0.6 });
        },
      },
      { at: 0.05, seconds: 0.3, level: 0.6, paint: (track) => track.hiss({ from: track.vary(850), to: 480, decay: 0.22, attack: 0.04, gain: 1, sharpness: 1.1 }) },
      {
        at: 0.1,
        seconds: 0.36,
        level: 0.4,
        paint: (track) => {
          for (let index = 0; index < 5; index++) bubble(track, track.random() * 0.22, 0.5 + 0.5 * track.random(), 900);
        },
      },
    ],
  },

  // Abbauen: hart und nah. Stein schlägt, hallt kurz und splittert nach.
  "hit-stone": {
    level: 0.6,
    parts: [
      {
        seconds: 0.06,
        level: 0.85,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.0007, modes: [[track.vary(2650), 0.03, 1], [track.vary(3900), 0.022, 0.8], [track.vary(5400), 0.015, 0.5]] });
          track.hiss({ from: 3200, decay: 0.01, gain: 0.7 });
        },
      },
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.8, strike: 0.0016, modes: [[track.vary(610), 0.12, 1], [track.vary(1170), 0.085, 0.8], [track.vary(1930), 0.06, 0.55], [track.vary(3150), 0.04, 0.35]] });
          track.tone({ from: track.vary(185), to: 82, decay: 0.09, gain: 0.8 });
        },
      },
      {
        at: 0.055,
        seconds: 0.34,
        level: 0.24,
        paint: (track) => {
          track.hiss({ from: 1100, to: 500, decay: 0.16, attack: 0.012, gain: 0.45 });
          debris(track, { over: 0.24, count: 7, low: 1500, high: 4300, decay: 0.03 });
        },
      },
    ],
  },
  // Koralle bricht spröde und rieselt.
  "hit-coral": {
    level: 0.5,
    parts: [
      {
        seconds: 0.05,
        level: 0.9,
        paint: (track) => {
          track.hiss({ from: 4300, decay: 0.012, gain: 1 });
          track.ring({ gain: 0.8, strike: 0.0006, modes: [[track.vary(3300), 0.024, 1], [track.vary(5100), 0.016, 0.8]] });
        },
      },
      {
        seconds: 0.16,
        level: 0.9,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(1480), 0.075, 1], [track.vary(2370), 0.055, 0.8], [track.vary(3720), 0.035, 0.5]] });
          track.tone({ from: track.vary(250), to: 140, decay: 0.05, gain: 0.55 });
          for (let index = 0; index < 3; index++) track.hiss({ at: 0.008 + track.random() * 0.045, from: track.vary(3400, 0.3), decay: 0.008, gain: 0.7 });
        },
      },
      { at: 0.05, seconds: 0.48, level: 0.3, paint: (track) => track.grains({ over: 0.38, count: 24, low: 2400, high: 6400, decay: 0.014, gain: 1 }) },
    ],
  },
  // Holz ist dumpf, knackt und schwingt.
  "hit-wood": {
    level: 0.42,
    parts: [
      {
        seconds: 0.08,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: track.vary(850, 0.15), decay: 0.018, gain: 1 });
          track.tone({ from: track.vary(250), to: 135, decay: 0.045, gain: 0.9 });
        },
      },
      {
        seconds: 0.24,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(212), 0.17, 1], [track.vary(388), 0.12, 0.7], [track.vary(645), 0.08, 0.4], [track.vary(985), 0.05, 0.22]] });
          for (let index = 0; index < 2; index++) track.ring({ at: 0.012 + track.random() * 0.03, gain: 0.35, strike: 0.0008, modes: [[track.vary(1750, 0.2), 0.012, 1]] });
        },
      },
      {
        at: 0.05,
        seconds: 0.4,
        level: 0.32,
        paint: (track) => {
          const hertz = track.vary(121);
          track.tone({ from: hertz, decay: 0.32, attack: 0.012, gain: 1 });
          track.tone({ from: hertz * 1.985, decay: 0.24, attack: 0.012, gain: 0.55 });
        },
      },
    ],
  },
  // Pflanzen rascheln, reißen und federn zurück.
  "hit-plant": {
    level: 0.38,
    parts: [
      { seconds: 0.14, level: 0.8, paint: (track) => track.hiss({ from: track.vary(900), to: 1900, decay: 0.09, attack: 0.012, gain: 1, sharpness: 1.1 }) },
      { at: 0.03, seconds: 0.17, level: 1, paint: (track) => track.grains({ over: 0.09, count: 18, low: 1000, high: 3100, decay: 0.012, gain: 1 }) },
      {
        at: 0.12,
        seconds: 0.36,
        level: 0.45,
        paint: (track) => {
          for (const [index, gain] of [1, 0.55, 0.28].entries()) track.hiss({ at: index * track.vary(0.085, 0.15), from: track.vary(1250 - index * 160), to: 760, decay: 0.09, attack: 0.03, gain, sharpness: 1.3 });
        },
      },
    ],
  },

  "break-stone": {
    level: 0.8,
    parts: [
      {
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(160), to: 50, decay: 0.17, gain: 1 });
          for (let index = 0; index < 3; index++) track.ring({ at: index * track.vary(0.013, 0.4), gain: 0.7 - index * 0.15, strike: 0.0008, modes: [[track.vary(1500, 0.2), 0.03, 1], [track.vary(2900, 0.2), 0.02, 0.7]] });
        },
      },
      {
        at: 0.02,
        seconds: 0.45,
        level: 0.8,
        paint: (track) => {
          track.hiss({ from: 1500, to: 330, decay: 0.3, attack: 0.008, gain: 0.8 });
          debris(track, { over: 0.26, count: 12, low: 280, high: 1500, decay: 0.07 });
        },
      },
      { at: 0.17, seconds: 0.95, level: 0.3, paint: (track) => debris(track, { over: 0.72, count: 15, low: 800, high: 3600, decay: 0.04 }) },
    ],
  },
  "break-coral": {
    level: 0.62,
    parts: [
      {
        seconds: 0.14,
        level: 1,
        paint: (track) => {
          track.hiss({ from: 3900, to: 2200, decay: 0.03, gain: 1 });
          track.tone({ from: track.vary(200), to: 90, decay: 0.09, gain: 0.75 });
          track.ring({ gain: 0.8, strike: 0.0008, modes: [[track.vary(1320), 0.05, 1], [track.vary(2540), 0.04, 0.8]] });
        },
      },
      { at: 0.015, seconds: 0.36, level: 0.8, paint: (track) => debris(track, { over: 0.24, count: 16, low: 1300, high: 4600, decay: 0.045 }) },
      { at: 0.12, seconds: 1, level: 0.3, paint: (track) => track.grains({ over: 0.85, count: 60, low: 2200, high: 6800, decay: 0.014, gain: 1 }) },
    ],
  },
  "break-wood": {
    level: 0.66,
    parts: [
      {
        seconds: 0.18,
        level: 1,
        paint: (track) => {
          for (let index = 0; index < 5; index++) track.ring({ at: index * track.vary(0.018, 0.5), gain: 1 - index * 0.14, strike: 0.001, modes: [[track.vary(980, 0.3), 0.025, 1], [track.vary(2300, 0.25), 0.014, 0.8]] });
          track.tone({ from: track.vary(190), to: 90, decay: 0.09, gain: 0.8 });
        },
      },
      { at: 0.03, seconds: 0.36, level: 0.85, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(143), 0.28, 1], [track.vary(262), 0.2, 0.75], [track.vary(451), 0.13, 0.5], [track.vary(780), 0.07, 0.25]] }) },
      { at: 0.16, seconds: 0.6, level: 0.3, paint: (track) => debris(track, { over: 0.42, count: 6, low: 420, high: 1300, decay: 0.07 }) },
    ],
  },
  "break-plant": {
    level: 0.46,
    parts: [
      { seconds: 0.2, level: 1, paint: (track) => track.grains({ over: 0.12, count: 26, low: 800, high: 3000, decay: 0.014, gain: 1 }) },
      {
        at: 0.06,
        seconds: 0.3,
        level: 0.8,
        paint: (track) => {
          track.tone({ from: track.vary(330), to: 150, decay: 0.07, attack: 0.003, gain: 0.8 });
          track.hiss({ from: 800, to: 2300, decay: 0.2, attack: 0.03, gain: 0.9, sharpness: 1.1 });
        },
      },
      {
        at: 0.2,
        seconds: 0.5,
        level: 0.4,
        paint: (track) => {
          for (const [index, gain] of [1, 0.6, 0.35].entries()) track.hiss({ at: index * track.vary(0.11, 0.15), from: track.vary(1150 - index * 130), to: 700, decay: 0.12, attack: 0.035, gain, sharpness: 1.2 });
        },
      },
    ],
  },

  stroke: {
    level: 0.13,
    parts: [
      { seconds: 0.8, level: 1, paint: (track) => track.hiss({ from: track.vary(300), to: 560, decay: 0.55, attack: 0.18, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.3,
        seconds: 0.4,
        level: 0.3,
        paint: (track) => {
          for (let index = 0; index < 4; index++) bubble(track, track.random() * 0.25, 0.4 + 0.6 * track.random(), 520);
        },
      },
      { at: 0.45, seconds: 0.7, level: 0.35, paint: (track) => track.hiss({ from: track.vary(480), to: 230, decay: 0.55, attack: 0.12, gain: 1, sharpness: 1.1 }) },
    ],
  },
  splash: {
    level: 0.46,
    parts: [
      {
        seconds: 0.35,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150), to: 46, decay: 0.24, attack: 0.003, gain: 0.9 });
          track.hiss({ from: 2300, to: 900, decay: 0.1, attack: 0.003, gain: 1 });
        },
      },
      { at: 0.03, seconds: 0.95, level: 0.7, paint: (track) => track.hiss({ from: 2100, to: 380, decay: 0.75, attack: 0.03, gain: 1 }) },
      {
        at: 0.18,
        seconds: 1.15,
        level: 0.4,
        paint: (track) => {
          track.grains({ over: 0.75, count: 22, low: 1300, high: 4200, decay: 0.022, gain: 0.7 });
          for (let index = 0; index < 12; index++) bubble(track, track.random() ** 1.3 * 0.85, 0.3 + 0.4 * track.random(), 480);
        },
      },
    ],
  },
  surface: {
    level: 0.32,
    parts: [
      { seconds: 0.6, level: 1, paint: (track) => track.hiss({ from: 600, to: 2100, decay: 0.42, attack: 0.05, gain: 1 }) },
      { at: 0.12, seconds: 0.8, level: 0.5, paint: (track) => track.hiss({ from: 1500, to: 600, decay: 0.6, attack: 0.08, gain: 1, sharpness: 0.9 }) },
      { at: 0.25, seconds: 1.3, level: 0.35, paint: (track) => debris(track, { over: 1, count: 16, low: 900, high: 2600, decay: 0.03 }) },
    ],
  },
  // Der Kopf taucht unter: Die Welt geht zu, und es drückt auf die Ohren.
  press: {
    level: 0.34,
    parts: [
      { seconds: 0.45, level: 0.6, paint: (track) => track.hiss({ from: 1700, to: 130, decay: 0.34, attack: 0.012, gain: 1, sharpness: 0.9 }) },
      {
        at: 0.04,
        seconds: 1,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(108, 0.04), to: 58, decay: 0.85, attack: 0.07, gain: 1 });
          track.tone({ from: track.vary(217, 0.04), to: 121, decay: 0.45, attack: 0.05, gain: 0.35 });
        },
      },
      {
        at: 0.4,
        seconds: 0.7,
        level: 0.16,
        paint: (track) => {
          for (let index = 0; index < 6; index++) bubble(track, track.random() * 0.5, 0.4 + 0.6 * track.random(), 560);
        },
      },
    ],
  },
  // Der Kopf kommt heraus: Es macht auf, und man atmet ein.
  relief: {
    level: 0.17,
    parts: [
      {
        seconds: 0.5,
        level: 0.7,
        paint: (track) => {
          track.tone({ from: track.vary(420), to: 900, decay: 0.035, attack: 0.003, gain: 0.7 });
          track.hiss({ at: 0.015, from: 320, to: 3000, decay: 0.32, attack: 0.11, gain: 1, sharpness: 0.8 });
        },
      },
      {
        at: 0.22,
        seconds: 0.55,
        level: 1,
        paint: (track) => track.hiss({ from: track.vary(1000), to: 1900, decay: 0.32, attack: 0.2, gain: 1, sharpness: 1.3 }),
      },
      { at: 0.8, seconds: 0.6, level: 0.45, paint: (track) => track.hiss({ from: track.vary(950), to: 520, decay: 0.45, attack: 0.09, gain: 1, sharpness: 1.1 }) },
    ],
  },
  // Ausatmen unter Wasser, ganz nah: erst ein Schwall großer Blasen, dann immer kleinere.
  breath: {
    level: 0.19,
    parts: [
      { seconds: 0.75, level: 0.45, paint: (track) => track.hiss({ from: track.vary(240), to: 330, decay: 0.55, attack: 0.09, gain: 1, sharpness: 1.3 }) },
      {
        at: 0.05,
        seconds: 0.95,
        level: 1,
        paint: (track) => {
          const count = 9 + Math.floor(track.random() * 5);
          for (let index = 0; index < count; index++) bubble(track, ((index + track.random()) / count) ** 1.25 * 0.75, 1 - 0.55 * (index / count), 260 + 330 * (index / count));
        },
      },
      {
        at: 0.6,
        seconds: 0.8,
        level: 0.3,
        paint: (track) => {
          for (let index = 0; index < 5; index++) bubble(track, track.random() * 0.6, 0.4 + 0.6 * track.random(), 820);
        },
      },
    ],
  },
  // Zwei dumpfe Schläge. Der Oberton trägt sie auch durch kleine Lautsprecher, die so tiefe Töne verschlucken.
  heart: {
    level: 0.7,
    parts: [
      {
        seconds: 0.42,
        level: 1,
        paint: (track) => {
          for (const [at, gain] of [[0, 1], [0.15, 0.68]] as const) {
            track.tone({ at, from: track.vary(78, 0.04), to: 44, decay: 0.2, attack: 0.008, gain });
            track.tone({ at, from: track.vary(168, 0.04), to: 96, decay: 0.09, attack: 0.006, gain: gain * 0.5 });
            track.hiss({ at, from: 240, decay: 0.05, attack: 0.004, gain: gain * 0.22 });
          }
        },
      },
    ],
  },
  // Aufgetaucht, gerade noch: einmal tief Luft holen und wieder aus.
  gasp: {
    level: 0.3,
    parts: [
      {
        seconds: 1.35,
        level: 1,
        paint: (track) => {
          track.hiss({ from: track.vary(900), to: 2100, decay: 0.42, attack: 0.2, gain: 1, sharpness: 1.1 });
          track.hiss({ at: 0.02, from: track.vary(2600), to: 3600, decay: 0.3, attack: 0.16, gain: 0.4, sharpness: 1.6 });
          track.hiss({ at: 0.62, from: track.vary(1300), to: 620, decay: 0.6, attack: 0.1, gain: 0.5, sharpness: 0.9 });
        },
      },
    ],
  },
  // Die letzte Luft geht hinaus, und alles wird tief und fern.
  faint: {
    level: 0.42,
    parts: [
      {
        seconds: 1.5,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(150, 0.04), to: 38, decay: 1.4, attack: 0.05, gain: 1 });
          track.hiss({ from: 700, to: 130, decay: 1.2, attack: 0.08, gain: 0.5 });
          for (let index = 0; index < 7; index++) {
            const from = track.vary(420 + index * 45, 0.2);
            track.tone({ at: 0.08 + index * 0.09 * track.vary(1, 0.3), from, to: from * 1.7, decay: 0.07, attack: 0.01, gain: 0.34 - index * 0.035 });
          }
        },
      },
    ],
  },
  // Zweimal husten, dann knarrt das Brett darunter.
  wake: {
    level: 0.24,
    parts: [
      {
        seconds: 1.1,
        level: 1,
        paint: (track) => {
          for (const [at, gain] of [[0.02, 1], [0.34, 0.7]] as const) {
            track.hiss({ at, from: track.vary(1150), to: 480, decay: 0.2, attack: 0.012, gain, sharpness: 1.2 });
            track.tone({ at, from: track.vary(210), to: 120, decay: 0.12, attack: 0.012, gain: gain * 0.45 });
          }
          track.hiss({ at: 0.62, from: track.vary(850), to: 1700, decay: 0.34, attack: 0.14, gain: 0.32, sharpness: 1.1 });
        },
      },
      { at: 1, seconds: 0.6, level: 0.4, paint: (track) => groanWood(track, 0.42, [22, 40], [[track.vary(290), 0.05, 1], [track.vary(540), 0.035, 0.6], [track.vary(910), 0.02, 0.3]]) },
    ],
  },
  drip: {
    level: 0.17,
    parts: [
      { seconds: 0.03, level: 0.35, paint: (track) => track.tone({ from: track.vary(2100, 0.3), decay: 0.012, gain: 1 }) },
      {
        at: 0.018,
        seconds: 0.2,
        level: 1,
        paint: (track) => {
          const from = track.vary(1150, 0.3);
          track.tone({ from, to: from * 1.55, decay: 0.12, attack: 0.004, gain: 1 });
        },
      },
      { at: 0.09, seconds: 0.4, level: 0.16, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(1300, 0.2), 0.3, 1], [track.vary(1900, 0.2), 0.2, 0.6]] }) },
    ],
  },

  // Der Hafen: ein Steg, der arbeitet, ein Seil, das an den Mast schlägt, und Wasser unter den Brettern.
  creak: {
    level: 0.4,
    parts: [
      { seconds: 0.95, level: 1, paint: (track) => groanWood(track, track.vary(0.75, 0.2), [track.vary(14, 0.2), track.vary(38, 0.2)], [[track.vary(245), 0.07, 1], [track.vary(470), 0.05, 0.7], [track.vary(820), 0.03, 0.4]]) },
      { at: 0.7, seconds: 0.3, level: 0.4, paint: (track) => track.ring({ gain: 1, strike: 0.005, modes: [[track.vary(118), 0.2, 1], [track.vary(226), 0.12, 0.5]] }) },
      { at: 0.86, seconds: 0.4, level: 0.14, paint: (track) => debris(track, { over: 0.28, count: 4, low: 600, high: 1500, decay: 0.025 }) },
    ],
  },
  rope: {
    level: 0.36,
    parts: [
      { seconds: 0.2, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.003, modes: [[track.vary(395), 0.14, 1], [track.vary(905), 0.08, 0.6], [track.vary(1630), 0.04, 0.3]] }) },
      { at: 0.16, seconds: 0.2, level: 0.45, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(410), 0.12, 1], [track.vary(930), 0.06, 0.5]] }) },
      { at: 0.24, seconds: 0.35, level: 0.16, paint: (track) => track.hiss({ from: track.vary(1500), to: 900, decay: 0.24, attack: 0.05, gain: 1, sharpness: 1.6 }) },
    ],
  },
  lap: {
    level: 0.32,
    parts: [
      { seconds: 0.55, level: 1, paint: (track) => track.hiss({ from: track.vary(420), to: 760, decay: 0.36, attack: 0.09, gain: 1, sharpness: 1.4 }) },
      {
        at: 0.14,
        seconds: 0.4,
        level: 0.8,
        paint: (track) => {
          for (let index = 0; index < 3; index++) bubble(track, track.random() * 0.2, 0.5 + 0.5 * track.random(), 290);
        },
      },
      { at: 0.3, seconds: 0.6, level: 0.2, paint: (track) => debris(track, { over: 0.4, count: 5, low: 900, high: 1900, decay: 0.03 }) },
    ],
  },

  // Das trockene Riff: Salz und Kalk springen in der Sonne, und irgendwo rutscht ein wenig Sand nach.
  tick: {
    level: 0.24,
    parts: [
      { seconds: 0.08, level: 1, paint: (track) => track.ring({ gain: 1, strike: 0.0008, modes: [[track.vary(1750, 0.25), 0.04, 1], [track.vary(3100, 0.2), 0.025, 0.7]] }) },
      { at: 0.09, seconds: 0.4, level: 0.4, paint: (track) => debris(track, { over: 0.3, count: 4, low: 1500, high: 3600, decay: 0.02 }) },
      { at: 0.02, seconds: 0.2, level: 0.22, paint: (track) => track.ring({ gain: 1, strike: 0.004, modes: [[track.vary(520, 0.2), 0.12, 1], [track.vary(880, 0.2), 0.08, 0.6]] }) },
    ],
  },
  trickle: {
    level: 0.13,
    parts: [
      { seconds: 1.5, level: 0.8, paint: (track) => track.hiss({ from: track.vary(2300), to: 1500, decay: 1.2, attack: 0.18, gain: 1, sharpness: 1.4 }) },
      { at: 0.1, seconds: 1.5, level: 1, paint: (track) => track.grains({ over: 1.25, count: 70, low: 1600, high: 4600, decay: 0.012, gain: 1 }) },
      { at: 0.5, seconds: 1.1, level: 0.5, paint: (track) => debris(track, { over: 0.85, count: 4, low: 700, high: 1700, decay: 0.04 }) },
    ],
  },

  found: {
    tuned: true,
    level: 0.2,
    parts: [
      { seconds: 0.05, level: 0.3, paint: (track) => clink(track) },
      { at: 0.004, seconds: 0.55, level: 1, paint: (track) => chime(track, 523.25, 0, 1) },
      { at: 0.09, seconds: 0.6, level: 0.09, paint: (track) => shimmer(track, 523.25, 0.5) },
    ],
  },
  gift: {
    tuned: true,
    level: 0.26,
    parts: [
      {
        seconds: 0.25,
        level: 0.3,
        paint: (track) => {
          for (const index of [0, 1, 2]) clink(track, index * 0.085, 0.7 + index * 0.15);
        },
      },
      {
        at: 0.004,
        seconds: 0.9,
        level: 1,
        paint: (track) => {
          for (const [index, tone] of [392, 523.25, 783.99].entries()) chime(track, tone, index * 0.085, 0.75 + index * 0.12);
        },
      },
      { at: 0.28, seconds: 0.85, level: 0.1, paint: (track) => shimmer(track, 783.99, 0.7) },
    ],
  },
  // Craften: Es rastet ein, dann zwei Töne aus derselben Familie wie die Funde.
  craft: {
    tuned: true,
    level: 0.26,
    parts: [
      {
        seconds: 0.3,
        level: 1,
        paint: (track) => {
          for (const at of [0, 0.055, 0.11]) track.ring({ at, gain: 0.55, strike: 0.001, modes: [[track.vary(1500), 0.02, 1], [track.vary(2700), 0.014, 0.7]] });
          track.ring({ at: 0.18, gain: 1, strike: 0.002, modes: [[track.vary(340), 0.08, 1], [track.vary(880), 0.05, 0.7], [track.vary(1900), 0.03, 0.4]] });
        },
      },
      {
        at: 0.24,
        seconds: 0.75,
        level: 0.8,
        paint: (track) => {
          chime(track, 392, 0, 0.8);
          chime(track, 587.33, 0.13, 1);
        },
      },
      { at: 0.5, seconds: 0.75, level: 0.08, paint: (track) => shimmer(track, 587.33, 0.6) },
    ],
  },

  // Der Funk: Schalter, kurzes Rauschen, ein kleiner eigener Ton.
  "radio-on": {
    tuned: true,
    level: 0.3,
    parts: [
      {
        seconds: 0.09,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(1150, 0.04), 0.03, 1], [track.vary(2350, 0.04), 0.02, 0.7]] });
          track.tone({ from: 240, to: 150, decay: 0.04, gain: 0.6 });
        },
      },
      { at: 0.05, seconds: 0.26, level: 0.5, paint: (track) => track.hiss({ from: 1400, to: 2200, decay: 0.19, attack: 0.025, gain: 1, sharpness: 1.4 }) },
      {
        at: 0.2,
        seconds: 0.36,
        level: 0.55,
        paint: (track) => {
          track.tone({ from: 659.26, decay: track.vary(0.3, 0.1), attack: 0.008, gain: 1 });
          track.tone({ from: 1321, decay: track.vary(0.16, 0.2), attack: 0.006, gain: track.vary(0.35, 0.3) });
        },
      },
    ],
  },
  // Am Ende nur ein Klick, mit Absicht ohne Nachklang. Danach ist Ruhe.
  "radio-off": {
    level: 0.3,
    parts: [
      {
        seconds: 0.09,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 1, strike: 0.001, modes: [[track.vary(930, 0.04), 0.03, 1], [track.vary(1950, 0.04), 0.018, 0.7]] });
          track.tone({ from: 210, to: 120, decay: 0.05, gain: 0.7 });
        },
      },
    ],
  },

  // Das Schott: Der Riegel springt, die Kette rasselt durch, und das Eisen schlägt an. Alles in einem Atemzug, danach gehört die Stille dem Meer.
  gate: {
    takes: 1,
    level: 0.75,
    parts: [
      {
        seconds: 1.6,
        level: 1,
        paint: (track) => {
          track.ring({ gain: 0.7, strike: 0.002, modes: [[310, 0.2, 1], [742, 0.15, 0.7], [1230, 0.11, 0.5], [2110, 0.07, 0.35]] });
          for (const [index, tone] of [196, 294, 447, 688].entries()) {
            track.tone({ at: 0.05, from: tone * track.vary(1, 0.03), to: tone * 1.32, decay: 0.5, attack: 0.12, gain: 0.26 / (1 + index * 0.4) });
          }
          // Kettenglieder laufen über die Rolle, immer schneller.
          for (let index = 0; index < 8; index++) {
            track.ring({ at: 0.1 + 0.5 * (index / 8) ** 0.8 + track.random() * 0.015, gain: 0.4, strike: 0.001, modes: [[track.vary(1450, 0.1), 0.06, 1], [track.vary(2320, 0.1), 0.04, 0.6]] });
          }
          track.ring({ at: 0.62, gain: 1.3, strike: 0.003, modes: [[98, 0.7, 1], [187, 0.5, 0.7], [342, 0.36, 0.5], [590, 0.22, 0.35]] });
          track.grains({ at: 0.65, over: 0.4, count: 14, low: 500, high: 2400, decay: 0.04, gain: 0.35 });
        },
      },
    ],
  },
  // Ein Schlag durch den ganzen Fels. Die Obertöne sind für kleine Lautsprecher, die den Rest verschlucken.
  boom: {
    takes: 2,
    level: 0.85,
    parts: [
      {
        seconds: 2.6,
        level: 1,
        paint: (track) => {
          track.tone({ from: 74, to: 31, decay: 2, attack: 0.006, gain: 1 });
          track.tone({ from: track.vary(148, 0.04), to: 62, decay: 1.1, attack: 0.005, gain: 0.5 });
          track.hiss({ from: 420, to: 90, decay: 1.3, attack: 0.008, gain: 0.55, sharpness: 0.7 });
          track.ring({ gain: 0.5, strike: 0.004, modes: [[212, 0.5, 1], [347, 0.35, 0.6], [560, 0.2, 0.4]] });
        },
      },
      { at: 0.15, seconds: 1.6, level: 0.2, paint: (track) => debris(track, { over: 1.3, count: 14, low: 220, high: 1200, decay: 0.08 }) },
    ],
  },
  // Der Fels trägt plötzlich sein eigenes Gewicht.
  groan: {
    takes: 3,
    level: 0.5,
    parts: [
      {
        seconds: 3,
        level: 1,
        paint: (track) => {
          const from = track.vary(82, 0.12);
          for (const [index, part] of [1, 1.49, 2.02, 2.96].entries()) {
            track.tone({ at: index * 0.03, from: from * part, to: from * part * track.vary(0.72, 0.1), decay: 2.4 - index * 0.25, attack: 0.55, gain: 0.8 / (1 + index * 0.5) });
          }
          track.hiss({ from: 260, to: 150, decay: 2.2, attack: 0.6, gain: 0.4, sharpness: 2.5 });
        },
      },
      { at: 0.4, seconds: 2, level: 0.5, paint: (track) => groanWood(track, 1.7, [7, 19], [[track.vary(118), 0.14, 1], [track.vary(205), 0.1, 0.7], [track.vary(390), 0.05, 0.4]]) },
    ],
  },
  // Ganze Blöcke setzen sich: Es schiebt, dann fällt etwas Schweres.
  shift: {
    takes: 2,
    level: 0.6,
    parts: [
      {
        seconds: 2,
        level: 0.7,
        paint: (track) => {
          track.hiss({ from: 190, to: 320, decay: 1.6, attack: 0.5, gain: 1, sharpness: 1.4 });
          track.grains({ over: 1.4, count: 60, low: 200, high: 900, decay: 0.05, gain: 0.5 });
        },
      },
      {
        at: 1.25,
        seconds: 1.3,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(98), to: 42, decay: 0.8, attack: 0.004, gain: 1 });
          track.ring({ gain: 0.6, strike: 0.004, modes: [[track.vary(165), 0.3, 1], [track.vary(290), 0.2, 0.7], [track.vary(520), 0.12, 0.45]] });
        },
      },
      { at: 1.45, seconds: 1.5, level: 0.35, paint: (track) => debris(track, { over: 1.2, count: 18, low: 350, high: 1900, decay: 0.06 }) },
    ],
  },
  // Der letzte Rest geht durch ein Loch, das zu klein dafür ist. Zum Schluss schluckt es noch einmal.
  gurgle: {
    takes: 2,
    level: 0.55,
    parts: [
      {
        seconds: 1.75,
        level: 1,
        paint: (track) => {
          for (let at = 0; at < 1.1; at += 0.05 + 0.05 * at + track.random() * 0.05) {
            const from = 170 + 250 * at + track.random() * 140;
            track.tone({ at, from, to: from * 1.5, decay: track.vary(0.1, 0.3), attack: 0.012, gain: 0.45 + 0.5 * track.random() });
          }
          track.hiss({ from: 380, to: 900, decay: 1.05, attack: 0.25, gain: 0.3, sharpness: 1.6 });
          track.tone({ at: 1.36, from: 150, to: 520, decay: 0.2, attack: 0.02, gain: 0.9 });
        },
      },
    ],
  },
  // Wasser, das jemandem um die Beine zieht.
  slosh: {
    level: 0.34,
    parts: [
      { seconds: 0.9, level: 1, paint: (track) => track.hiss({ from: track.vary(620), to: 1150, decay: 0.6, attack: 0.2, gain: 1, sharpness: 1.1 }) },
      { at: 0.35, seconds: 0.7, level: 0.7, paint: (track) => track.hiss({ from: track.vary(1300), to: 560, decay: 0.45, attack: 0.12, gain: 1, sharpness: 1.2 }) },
    ],
  },
  // Eine Möwe, weit weg. Sie hat etwas dazu zu sagen.
  gull: {
    takes: 4,
    level: 0.2,
    parts: [
      {
        seconds: 2.3,
        level: 1,
        paint: (track) => {
          const tone = track.vary(760, 0.06);
          track.call({ gain: 1, seconds: 0.55, from: tone * 0.8, top: tone * 1.5, to: tone * 0.95, formant: 2300, rough: 0.5 });
          const count = 3 + Math.floor(track.random() * 3);
          for (let index = 0; index < count; index++) {
            const at = 0.62 + index * track.vary(0.25, 0.08);
            track.call({ at, gain: 0.8 - index * 0.11, seconds: track.vary(0.2, 0.1), from: tone, top: tone * (1.42 - index * 0.04), to: tone * 0.92, formant: 2100, rough: 0.7 });
          }
        },
      },
    ],
  },
  // Mürber Kalk bricht mit einem einzigen Schlag: ein satter Stoß, es knackt durch, Brocken poltern, und zuletzt rieselt der Staub.
  crumble: {
    takes: 3,
    level: 0.9,
    parts: [
      {
        seconds: 0.5,
        level: 1,
        paint: (track) => {
          track.tone({ from: track.vary(118, 0.06), to: 41, decay: 0.34, attack: 0.003, gain: 1 });
          track.tone({ from: track.vary(330, 0.06), to: 120, decay: 0.16, attack: 0.002, gain: 0.95 });
          track.hiss({ from: 1900, to: 420, decay: 0.12, gain: 0.55 });
        },
      },
      {
        seconds: 0.3,
        level: 0.95,
        paint: (track) => {
          for (let index = 0; index < 5; index++) track.ring({ at: 0.004 + index * track.vary(0.021, 0.5), gain: 1 - index * 0.14, strike: 0.0008, modes: [[track.vary(860, 0.25), 0.05, 1], [track.vary(1900, 0.25), 0.03, 0.8], [track.vary(3300, 0.2), 0.016, 0.5]] });
        },
      },
      {
        at: 0.09,
        seconds: 1.1,
        level: 0.95,
        paint: (track) => {
          track.hiss({ from: 700, to: 230, decay: 0.42, attack: 0.03, gain: 0.7 });
          debris(track, { over: 0.75, count: 17, low: 190, high: 950, decay: 0.09 });
        },
      },
      { at: 0.35, seconds: 1.7, level: 0.34, paint: (track) => track.grains({ over: 1.4, count: 75, low: 1300, high: 4800, decay: 0.016, gain: 1 }) },
    ],
  },

  // An der Stelle in der Liste hängt der Startwert. Neues kommt darum immer ans Ende, sonst klingt alles danach anders.
  ...OPENING_RECIPES,
};

export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];
/** So viele Fassungen gibt es von jedem Teil. */
export const TAKES = 5;

export const takesOf = (name: SoundName) => RECIPES[name].takes ?? TAKES;
export const isTuned = (name: SoundName) => RECIPES[name].tuned === true;
export const levelOf = (name: SoundName) => RECIPES[name].level;
export const partsOf = (name: SoundName): readonly Pick<Part, "at" | "seconds" | "level">[] => RECIPES[name].parts;

export function renderPart(name: SoundName, part: number, take: number, rate: number): Samples {
  const recipe = RECIPES[name].parts[part];
  if (!recipe) throw new Error(`${name} hat keinen Teil ${part}`);
  return render(recipe.seconds, rate, SOUND_NAMES.indexOf(name) * 100 + part * 10 + take, recipe.paint);
}
