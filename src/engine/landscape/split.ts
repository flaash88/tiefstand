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

/** Solange die trockene Fassung noch gemalt wird, bleibt über der Wasserlinie die nasse stehen. */
const phaseAbove = ({ after, isSinking }: BlockVersions<unknown>): Phase => (isSinking && after !== undefined ? "after" : "now");

/** Über der Wasserlinie `line` die trockene Fassung, darunter die nasse. Wo ein Bild fehlt, fehlt der Streifen. */
export function sliceBlock<Picture>(block: BlockVersions<Picture>, line: number, size: number): readonly Slice<Picture>[] {
  const above = phaseAbove(block);
  const middle = above === "now" ? 0 : Math.max(0, Math.min(size, line));
  return ([[above, 0, middle], ["now", middle, size]] as const).flatMap(([phase, from, to]) => {
    const picture = block[phase];
    return picture && to > from ? [{ phase, picture, from, to }] : [];
  });
}

/** Bedecken die Bilder diese Reihe ganz? Durch die Reihe an der Wasserlinie gehen beide Fassungen. */
export function coversRow(block: BlockVersions<unknown>, row: number, surfaceY: number): boolean {
  return (row >= surfaceY || Boolean(block[phaseAbove(block)])) && (row + 1 <= surfaceY || Boolean(block.now));
}
