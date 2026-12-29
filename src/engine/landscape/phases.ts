import type { GameContent, GameState, WaterLowering } from "../../contracts";
import type { Step } from "../../core/step";
import { lowerRowByRow } from "../../core/water";

/** So viel vom Zustand, wie das Gelände braucht. */
export type Ground = Pick<GameState, "water" | "tileChanges">;

export interface Phases {
  /** Was unter der Oberfläche zu sehen ist, beim Absenken also die Welt von vorher. */
  readonly now: Ground;
  /** Was beim Absenken über der Oberfläche zu sehen ist: die Welt danach. `null`: Das Meer steht, oder sie ist noch nicht fertig gerechnet. */
  readonly after: Ground | null;
}

/** Ein laufendes Absenken. */
interface Plan {
  readonly sluice: WaterLowering["sluice"];
  /** Die Welt vor dem Absenken. */
  readonly start: Ground;
  phases: Phases;
  /** Die Welt, wie sie nach jeder Reihe sein müsste, wenn niemand eingreift. */
  readonly expected: Map<number, Ground>;
  rows: Iterator<GameState, void>;
  /** Der Zustand, der zuletzt zu `expected` gepasst hat. */
  seen: Ground | null;
}

/**
 * Beim Absenken ändert sich alle paar Bilder etwas. Statt laufend neu zu malen, gibt es zwei feste Fassungen, zwischen
 * denen die Wasserlinie wandert. Sie entstehen einmal, je Bild eine Reihe, und danach kommen dieselben Objekte zurück. Nur wenn
 * jemand gräbt oder baut, wird neu gerechnet.
 */
export function createPhases(content: GameContent, worldOf: Step["worldOf"]): (state: GameState) => Phases {
  /** Die Welt zuletzt, während das Meer stand. */
  let still: Phases | null = null;
  let plan: Plan | null = null;

  const standing = (state: GameState): Phases => {
    if (still && sameGround(still.now, state) && still.now.water.surfaceY === state.water.surfaceY) return still;
    return { now: groundOf(state), after: null };
  };

  const begin = (state: GameState, { sluice, fromY }: WaterLowering): Plan => {
    // Folgt gleich das nächste Absenken, war das Meer dazwischen vielleicht nie still zu sehen. Wer mittendrin lädt, hat gar
    // kein Vorher. Dann zählt, was da ist.
    const start = plan?.phases.after ?? still?.now ?? { ...groundOf(state), water: { ...state.water, surfaceY: fromY, lowering: null } };
    return { sluice, start, phases: { now: start, after: null }, ...forecast(state) };
  };

  const forecast = (state: GameState) => ({
    expected: new Map([[Math.floor(state.water.surfaceY), groundOf(state)]]),
    rows: lowerRowByRow(content, worldOf, state),
    seen: groundOf(state),
  });

  /** Rechnet eine Reihe weiter voraus. */
  const prepare = (current: Plan) => {
    const { value: next } = current.rows.next();
    if (!next) return;
    current.expected.set(next.water.surfaceY, groundOf(next));
    if (next.water.lowering) return;
    const { phases } = current;
    if (!phases.after || !equalGround(phases.after, next)) current.phases = { ...phases, after: groundOf(next) };
  };

  /** Hat jemand gegraben oder gebaut? Das ist sofort in beiden Fassungen zu sehen, die Folgen fürs Wasser kommen gleich nach. */
  const compare = (current: Plan, state: GameState) => {
    const row = Math.floor(state.water.surfaceY);
    if (current.seen && sameGround(current.seen, state) && Math.floor(current.seen.water.surfaceY) === row) return;
    const expected = current.expected.get(row);
    if (!expected) return;
    current.seen = groundOf(state);
    if (equalGround(expected, state)) return;
    const { now, after } = current.phases;
    current.phases = {
      // Über der Oberfläche ist diese Fassung verdeckt. Dort bleibt sie, wie sie war, sonst würde sie vergebens neu gemalt.
      now: { water: now.water, tileChanges: [...current.start.tileChanges.filter(({ y }) => y < row), ...state.tileChanges.filter(({ y }) => y >= row)] },
      after: after && { water: after.water, tileChanges: withNews(after.tileChanges, expected.tileChanges, state.tileChanges) },
    };
    Object.assign(current, forecast(state));
  };

  return (state) => {
    const { lowering } = state.water;
    if (!lowering) {
      plan = null;
      still = standing(state);
      return still;
    }
    if (plan?.sluice !== lowering.sluice) {
      const isLoaded = !plan && !still;
      plan = begin(state, lowering);
      // Beim Laden wartet man ohnehin. Dann soll schon das erste Bild stimmen.
      if (isLoaded) while (!plan.phases.after) prepare(plan);
    }
    compare(plan, state);
    prepare(plan);
    return plan.phases;
  };
}

const groundOf = ({ water, tileChanges }: Ground): Ground => ({ water, tileChanges });

const sameGround = (a: Ground, b: Ground) => a.tileChanges === b.tileChanges && a.water.pools === b.water.pools;

/** Dieselben Kacheln und dieselben Restseen? */
function equalGround(a: Ground, b: Ground): boolean {
  if (sameGround(a, b)) return true;
  const [pools, others] = [a.water.pools, b.water.pools];
  return (
    a.tileChanges.length === b.tileChanges.length &&
    a.tileChanges.every(({ x, y, tile }, i) => b.tileChanges[i]?.x === x && b.tileChanges[i]?.y === y && b.tileChanges[i]?.tile === tile) &&
    pools.length === others.length &&
    pools.every(({ surfaceY, cells }, i) => {
      const other = others[i];
      return other?.surfaceY === surfaceY && other.cells.length === cells.length && cells.every(({ x, y }, j) => other.cells[j]?.x === x && other.cells[j]?.y === y);
    })
  );
}

/** Überträgt auf `changes`, was `actual` anders macht als `expected`. */
function withNews(changes: Ground["tileChanges"], expected: Ground["tileChanges"], actual: Ground["tileChanges"]): Ground["tileChanges"] {
  const lookup = (list: Ground["tileChanges"]) => new Map(list.map((change) => [`${change.x},${change.y}`, change]));
  const [result, before, after] = [lookup(changes), lookup(expected), lookup(actual)];
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const change = after.get(key);
    if (change?.tile === before.get(key)?.tile) continue;
    if (change) result.set(key, change);
    else result.delete(key);
  }
  return [...result.values()];
}
