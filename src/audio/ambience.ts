import type { SoundName } from "./sounds";

/** Was an einem Ort von selbst zu hören ist: der Hafen, das trockene Riff, Höhlen. Einzelne Töne, in unregelmäßigen Abständen. */

export interface Spot {
  readonly isSubmerged: boolean;
  /** In Hörweite des Stegs. */
  readonly isAtHarbor: boolean;
  /** Hier war einmal Meer. */
  readonly isDriedUp: boolean;
  readonly isDay: boolean;
  /** Alles von 0 bis 1, siehe `Surroundings` und `LoweringMix`. */
  readonly waves: number;
  readonly wind: number;
  readonly enclosed: number;
  readonly calm: number;
  readonly dripping: number;
  /** Sekunden, seit das Meer zur Ruhe gekommen ist, siehe `LoweringTime`. */
  readonly since: number;
  /** Heute Abend ist der Hafen stiller, siehe `isMourning`. */
  readonly isMourning?: boolean;
}

export interface Murmur {
  readonly sound: SoundName;
  /** Wo es herkommt: vom Steg, vom Mast, aus der Nähe oder von weit draußen. */
  readonly from: "deck" | "mast" | "near" | "far";
  readonly gain: number;
  readonly pitch: number;
}

interface Habit {
  readonly from: Murmur["from"];
  readonly every: readonly [least: number, most: number];
  /** Wie laut es hier ist. 0: gar nicht. */
  readonly gain: (spot: Spot) => number;
  /** Wie viel öfter als üblich. */
  readonly rush?: (spot: Spot) => number;
}

/** Zieht das Meer ab, hält alles den Atem an, und danach ist es eine Weile still. */
const isStill = ({ calm }: Spot) => calm < 0.35;
/** Nach dem Absenken ruft zuerst die eine Möwe aus der Partitur, und danach eine Weile keine. */
const GULLS_RETURN = 50;
const outside = (spot: Spot) => !spot.isSubmerged && !isStill(spot);

/** So viel bleibt vom Hafen an einem stillen Abend. */
const HUSHED = 0.45;
const harbor = ({ isAtHarbor, isMourning }: Spot) => (isAtHarbor ? (isMourning ? HUSHED : 1) : 0);

const HABITS: Readonly<Partial<Record<SoundName, Habit>>> = {
  creak: { from: "deck", every: [6, 14], gain: (spot) => (outside(spot) ? harbor(spot) * (0.7 + 0.3 * spot.wind) : 0) },
  rope: { from: "mast", every: [2.5, 7], gain: (spot) => (outside(spot) ? harbor(spot) * (0.45 + 0.55 * spot.wind) : 0), rush: ({ wind }) => 0.6 + wind },
  // Ohne Wasser unter den Brettern gluckst auch nichts.
  lap: { from: "deck", every: [1.6, 4.2], gain: (spot) => (spot.isAtHarbor && outside(spot) && spot.waves > 0.25 ? spot.waves : 0) },
  gull: { from: "far", every: [35, 95], gain: (spot) => (spot.isDay && !spot.isMourning && outside(spot) && spot.since > GULLS_RETURN && spot.enclosed < 0.6 ? (spot.isAtHarbor ? 0.5 : 0.35) : 0) },
  tick: { from: "near", every: [2.2, 8], gain: (spot) => (spot.isDriedUp && outside(spot) ? 1 - 0.4 * spot.enclosed : 0) },
  trickle: { from: "near", every: [13, 34], gain: (spot) => (spot.isDriedUp && outside(spot) ? 1 : 0) },
  drip: {
    from: "near",
    every: [0.9, 4.1],
    gain: (spot) => (!spot.isSubmerged && (spot.dripping > 0 || (spot.enclosed > 0.5 && !isStill(spot))) ? 1.4 : 0),
    rush: ({ dripping }) => 1 / (1 - 0.88 * dripping),
  },
};

export interface Ambience {
  /** Lässt Zeit vergehen und sagt, was jetzt zu hören ist. */
  advance(seconds: number, spot: Spot): readonly Murmur[];
}

export function createAmbience(random: () => number): Ambience {
  const between = ([least, most]: readonly [number, number]) => least + (most - least) * random();
  const habits = (Object.entries(HABITS) as [SoundName, Habit][]).map(([sound, habit]) => ({ sound, ...habit, wait: between(habit.every) * random() }));
  return {
    advance(seconds, spot) {
      const heard: Murmur[] = [];
      for (const habit of habits) {
        const gain = habit.gain(spot);
        if (gain === 0) continue;
        habit.wait -= seconds * (habit.rush?.(spot) ?? 1);
        if (habit.wait > 0) continue;
        habit.wait = between(habit.every);
        heard.push({ sound: habit.sound, from: habit.from, gain: gain * (0.7 + 0.3 * random()), pitch: 0.94 + 0.12 * random() });
      }
      return heard;
    },
  };
}
