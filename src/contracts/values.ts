import type { ItemStack } from "./inventory";
import type { ItemId } from "./world";

/**
 * Was ein Ding kann, als Zahl. Zeiten in Sekunden, Längen in Feldern.
 * - `damage`, `heavyDamage`: Schaden eines leichten und eines schweren Schlags oder Schusses
 * - `pace`: leichte Angriffe pro Sekunde
 * - `reach`: so weit trifft, gießt oder steht es
 * - `miningPower`: Härte, die ein Werkzeug schafft
 * - `airSeconds`: so viel Luft gibt es dazu. Bei Essen nur, solange die Wirkung anhält.
 * - `heals`: Leben
 * - `damageFactor`: Schaden mal so viel, solange die Wirkung anhält
 * - `boostSeconds`: so lange hält sie an
 * - `charges`: so viele Güsse
 * - `holdSeconds`: so lange hält eine Hangklemme ein Tier
 * - `ropeLength`: so tief geht es an ihr hinunter
 * - `light`: so weit leuchtet es
 * - `protection`: so viele Prozent des Schadens kommen nicht an
 * - `climbFactor`, `swimFactor`: klettert, schwimmt mal so schnell
 * - `stealth`: um so viele Prozent näher kommt man von hinten heran
 * - `stormSightTiles`: so viel weiter sieht man im Salzsturm
 * - `hazardAirSeconds`: so viel Luft weniger kosten Quallen und Muränen
 */
export type ItemValueKind =
  | "damage"
  | "heavyDamage"
  | "pace"
  | "reach"
  | "miningPower"
  | "airSeconds"
  | "heals"
  | "damageFactor"
  | "boostSeconds"
  | "charges"
  | "holdSeconds"
  | "ropeLength"
  | "light"
  | "protection"
  | "climbFactor"
  | "swimFactor"
  | "stealth"
  | "stormSightTiles"
  | "hazardAirSeconds";

/** Bei allen Werten ist mehr besser. */
export interface ItemValue {
  readonly kind: ItemValueKind;
  readonly value: number;
  /** Derselbe Wert bei `ItemValues.against`. `null`: Dort gibt es ihn nicht, oder es gibt nichts zu vergleichen. */
  readonly worn: number | null;
  /** `value` minus `worn`. Über 0 ist es besser als das, was man trägt. */
  readonly difference: number | null;
}

export interface ItemValues {
  /** Leer bei allem, was nichts kann, etwa Material. */
  readonly values: readonly ItemValue[];
  /**
   * Damit wird verglichen: was am selben Platz steckt, bei Werkzeug das beste, das man hat. `null`: Der Platz ist leer, das Ding hat
   * keinen, oder man trägt es selbst.
   */
  readonly against: ItemId | null;
  /** Es steckt gerade an seinem Platz. Bei Werkzeug: Es ist das beste, das man hat. */
  readonly isWorn: boolean;
}

/** Eine Zutat und woher sie kommt. Gezahlt wird zuerst aus der Tasche. */
export interface CostPart extends ItemStack {
  /** So viel ist insgesamt da, in der Tasche und in den Truhen, die mitzählen. */
  readonly have: number;
  readonly fromBag: number;
  /** Im Hafen zählen die Truhen dort mit. */
  readonly fromStorage: number;
}
