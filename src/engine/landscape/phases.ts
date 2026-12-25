import type { GameContent, GameState } from "../../contracts";
import type { Step } from "../../core/step";
import { afterLowering } from "../../core/water";

/** So viel vom Zustand, wie das Gelände braucht. */
export type Ground = Pick<GameState, "water" | "tileChanges">;

export interface Phases {
  /** Was unter der Oberfläche zu sehen ist, beim Absenken also die Welt von vorher. */
  readonly now: Ground;
  /** Was beim Absenken über der Oberfläche zu sehen ist: die Welt danach. Sonst null. */
  readonly after: Ground | null;
}

/**
 * Beim Absenken ändert sich alle paar Bilder etwas. Statt laufend neu zu malen, gibt es zwei feste Fassungen, zwischen
 * denen die Wasserlinie wandert. Solange sich an ihnen nichts ändert, kommen dieselben Objekte zurück.
 */
export function createPhases(content: GameContent, worldOf: Step["worldOf"]): (state: GameState) => Phases {
  /** Die Welt zuletzt vor dem Absenken. */
  let before: Ground | null = null;
  let last: { readonly row: number; readonly isSinking: boolean; readonly changes: GameState["tileChanges"]; readonly pools: unknown } | null = null;
  let phases: Phases | null = null;

  return (state) => {
    const { water, tileChanges } = state;
    const { lowering } = water;
    const row = Math.floor(water.surfaceY);
    const isSame =
      last?.row === row && last.isSinking === (lowering !== null) && last.changes === tileChanges && last.pools === water.pools;
    if (phases && isSame) return phases;
    last = { row, isSinking: lowering !== null, changes: tileChanges, pools: water.pools };

    if (!lowering) {
      before = { water, tileChanges };
      phases = { now: before, after: null };
      return phases;
    }
    // Wer mitten im Absenken lädt, hat kein Vorher. Dann zählt, was da ist.
    const start = before ?? { water, tileChanges };
    before = start;
    const { water: afterWater, tileChanges: afterChanges } = afterLowering(content, worldOf, state);
    phases = {
      now: {
        water: { surfaceY: lowering.fromY, lowering: null, pools: start.water.pools },
        // Über der Oberfläche ist diese Fassung verdeckt. Dort bleibt sie, wie sie war, sonst würde sie ständig neu gemalt.
        tileChanges: [...start.tileChanges.filter(({ y }) => y < row), ...tileChanges.filter(({ y }) => y >= row)],
      },
      after: { water: afterWater, tileChanges: afterChanges },
    };
    return phases;
  };
}
