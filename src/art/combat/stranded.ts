import type { PixelImage, SpeciesDef, StrandedLook } from "../../contracts";
import type { Beast } from "./beast";
import { drawCrab } from "./crab";
import { drawStar } from "./star";
import { drawUrchin } from "./urchin";

/** Je Verhalten ein Tier. Wer noch keines hat, bekommt von der Engine einen Umriss. */
const BEASTS: Readonly<Partial<Record<SpeciesDef["behavior"], (look: StrandedLook) => readonly Beast[]>>> = { scuttle: drawCrab, cling: drawStar, roll: drawUrchin };

export const drawStranded = ({ behavior }: Pick<SpeciesDef, "behavior">, look: StrandedLook): readonly PixelImage[] => BEASTS[behavior]?.(look).map(({ canvas }) => canvas.toImage()) ?? [];

/** Gefahr gibt es nur, solange ein Angriff kommt oder trifft. */
export function drawDanger({ behavior }: Pick<SpeciesDef, "behavior">, look: StrandedLook): readonly PixelImage[] {
  if (look.rescued || (look.phase !== "announce" && look.phase !== "attack")) return [];
  return BEASTS[behavior]?.(look).map(({ danger }) => danger.toImage()) ?? [];
}
