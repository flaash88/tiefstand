import type { ItemId, Outfit, PlayerId, PlayerLook, WornClothes } from "../contracts";

/** So lange bleibt Stoff nach dem Auftauchen dunkel und tropft. Nur Anschein, im Zustand steht davon nichts. */
export const SOAKED_SECONDS = 10;

/** `under`: steht oder geht am Meeresboden. */
export type Whereabouts = "dry" | "swims" | "under";

/** Der Teil des Bilds, der an Kleidung und Tasche hängt. */
export type Clothes = Pick<PlayerLook, "wears" | "bag" | "soaked">;

interface Worn {
  /** Bleibt dasselbe Objekt, solange sich nichts ändert. */
  readonly wears: WornClothes | undefined;
  readonly soakedUntil: number;
}

const isSame = (a: WornClothes | undefined, b: WornClothes | undefined) => a?.head === b?.head && a?.chest === b?.chest && a?.legs === b?.legs && a?.feet === b?.feet && a?.light === b?.light;

/** Merkt sich je Figur, was sie anhat und wie lange es noch nass ist. */
export function createDressing() {
  const known = new Map<PlayerId, Worn>();
  const isSoaked = (id: PlayerId, seconds: number) => seconds < (known.get(id)?.soakedUntil ?? -Infinity);
  return {
    /** Im Wasser immer, danach noch eine Weile, mit und ohne Kleidung. Gilt ab dem ersten `of`. */
    isSoaked,
    of(id: PlayerId, { head, chest, legs, feet, light }: Outfit, where: Whereabouts, seconds: number, bag?: ItemId): Clothes {
      const last = known.get(id);
      const now = head ?? chest ?? legs ?? feet ?? light ? { head, chest, legs, feet, light } : undefined;
      const wears = isSame(last?.wears, now) ? last?.wears : now;
      const soakedUntil = where !== "dry" ? seconds + SOAKED_SECONDS : (last?.soakedUntil ?? -Infinity);
      known.set(id, { wears, soakedUntil });
      if (!wears && !bag) return {};
      // Beim Schwimmen ist der Stoff ohnehin nass gemalt.
      return { ...(wears && { wears }), ...(bag && { bag }), ...(where !== "swims" && isSoaked(id, seconds) && { soaked: true }) };
    },
  };
}
