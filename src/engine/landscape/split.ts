import type { WaterState } from "../../contracts";
import type { Phase } from "./blocks";

/** Ein Block in beiden Fassungen. `null`: Dafür gibt es kein Bild. `undefined`: Es ist noch in Arbeit. */
export interface BlockVersions<Picture> {
  readonly now: Picture | null | undefined;
  readonly after: Picture | null | undefined;
  readonly isSinking: boolean;
}

/** Waagrechter Streifen eines Blocks, von `from` bis vor `to`. */
export interface Slice<Picture> {
  readonly phase: Phase;
  readonly picture: Picture;
  readonly from: number;
  readonly to: number;
}

/** Ab diesem Anteil des Absenkens läuft die trockene Fassung dem Meer davon. */
const AHEAD_FROM = 0.75;

/**
 * Bis zu dieser Reihe ist die trockene Fassung zu sehen. Das ist die Wasserlinie, nur zum Schluss läuft sie bis `bottom`
 * voraus, also bis unter das Bild. Sonst spränge am Ende alles auf einmal um, was unter der neuen Oberfläche liegt.
 */
export function dryLine({ surfaceY, lowering }: WaterState, bottom: number): number {
  if (!lowering) return surfaceY;
  const t = Math.max(0, (lowering.elapsedSeconds / lowering.durationSeconds - AHEAD_FROM) / (1 - AHEAD_FROM));
  return surfaceY + (bottom - lowering.toY) * t * t * (3 - 2 * t);
}

/** Solange die trockene Fassung noch gemalt wird, bleibt über der Wasserlinie die nasse stehen. */
const phaseAbove = ({ after, isSinking }: BlockVersions<unknown>): Phase => (isSinking && after !== undefined ? "after" : "now");

/** Über der Linie `line` die trockene Fassung, darunter die nasse. Wo ein Bild fehlt, fehlt der Streifen. */
export function sliceBlock<Picture>(block: BlockVersions<Picture>, line: number, size: number): readonly Slice<Picture>[] {
  const above = phaseAbove(block);
  const middle = above === "now" ? 0 : Math.max(0, Math.min(size, line));
  return ([[above, 0, middle], ["now", middle, size]] as const).flatMap(([phase, from, to]) => {
    const picture = block[phase];
    return picture && to > from ? [{ phase, picture, from, to }] : [];
  });
}

/** Bedecken die Bilder diese Reihe ganz? Durch die Reihe an der Linie gehen beide Fassungen. */
export function coversRow(block: BlockVersions<unknown>, row: number, line: number): boolean {
  return (row >= line || Boolean(block[phaseAbove(block)])) && (row + 1 <= line || Boolean(block.now));
}
