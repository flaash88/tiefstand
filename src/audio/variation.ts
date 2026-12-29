import { isTuned, partsOf, type SoundName } from "./sounds";

/**
 * Kein Ton klingt zweimal genau gleich: Die Teile eines Klangs liegen einzeln bereit und kommen erst beim Spielen zusammen,
 * mit etwas anderer Lautstärke, Höhe und anderem Abstand. Aus fünf Fassungen von drei Teilen werden so beliebig viele.
 */

/** So weit weicht jedes Mal ab, als Anteil. */
const LOUDER = 0.14;
const HIGHER = 0.03;
const PART_HIGHER = 0.025;
const LATER = 0.22;
/** Höchstens so viele Sekunden. Sonst rieselt es bei langen Klängen, bevor der Block fällt. */
const LATEST = 0.03;
/** Was gestimmt ist, bleibt es: Funde klettern eine Tonleiter hinauf. */
const TUNED = 0.002;

export interface PartPlan {
  readonly part: number;
  readonly take: number;
  readonly gain: number;
  readonly pitch: number;
  /** Sekunden nach dem ersten Teil. */
  readonly delay: number;
}

export interface Variation {
  /** `ready`: von jedem Teil die Anzahl der schon gerechneten Fassungen. Solange einer ganz fehlt, bleibt der Klang still. */
  plan(name: SoundName, ready: readonly number[]): readonly PartPlan[];
}

export function createVariation(random: () => number): Variation {
  const lastTakes = new Map<SoundName, readonly number[]>();
  const around = (value: number, share: number) => value * (1 + (random() * 2 - 1) * share);
  return {
    plan(name, ready) {
      const parts = partsOf(name);
      if (parts.some((_, part) => !ready[part])) return [];
      const last = lastTakes.get(name);
      const isInTune = isTuned(name);
      const pitch = around(1, isInTune ? TUNED : HIGHER);
      const plans = parts.map(({ at = 0, level }, part): PartPlan => {
        const count = ready[part] ?? 1;
        // Nie zweimal hintereinander dieselbe Fassung.
        const step = count > 1 ? 1 + Math.floor(random() * (count - 1)) : 0;
        return { part, take: ((last?.[part] ?? 0) + step) % count, gain: around(level, LOUDER), pitch: pitch * around(1, isInTune ? TUNED : PART_HIGHER), delay: at + (random() * 2 - 1) * Math.min(at * LATER, LATEST) };
      });
      lastTakes.set(name, plans.map(({ take }) => take));
      return plans;
    },
  };
}
