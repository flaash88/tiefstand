import { WORKBENCH, type StationId } from "../contracts";
import type { Benches } from "./benches";

/** Für Tests: die Werkbank im Haus und was dort schon aufgebaut ist. Draußen gilt davon nichts. */
export const houseBenches = (isHome: boolean, stations: readonly StationId[] = []): Benches => {
  const all = [WORKBENCH, ...stations];
  return { isHome, reach: isHome ? all.map((station) => ({ station, level: 1, placed: null })) : [], standing: new Map(all.map((station) => [station, 1])) };
};
