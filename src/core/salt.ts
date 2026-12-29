import type { MapFile, ProgressState } from "../contracts";

/**
 * Oberkante der Salzschicht. Sie folgt allein aus den geöffneten Schleusen, denn jede zieht zuerst das schwere Wasser ab.
 * Ohne Schicht unendlich tief.
 */
export function saltLevel({ saltY, objects }: MapFile, openedSluices: ProgressState["openedSluices"]): number {
  if (saltY === undefined) return Infinity;
  return Math.max(
    saltY,
    ...objects.map((object) => (object.kind === "sluice" && object.saltY !== undefined && openedSluices.includes(object.id) ? object.saltY : saltY)),
  );
}
