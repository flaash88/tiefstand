import type { ItemBase } from "./crafting";
import type { ItemStack } from "./inventory";
import type { ItemId, StationId } from "./world";

/** Kleidung nach SPIELBUCH.md, Abschnitt 9 („Rüstung“). */

/**
 * Hierhin gehört, was man trägt. Zu sehen sind sechs Plätze: `fins` liegt neben `feet` bereit und wechselt sich mit ihm ab, siehe
 * `Outfit`. `light` ist für Leuchtglas und Gürtellaterne.
 */
export const WORN_SLOTS = ["head", "chest", "legs", "feet", "fins", "air", "light"] as const;
export type WornSlot = (typeof WORN_SLOTS)[number];

/** content/kleidung.json. Aus jedem Teil werden ein Gegenstand und sein Rezept. */
export interface ClothingFile {
  readonly station: StationId;
  readonly pieces: readonly (Omit<ClothingDef, "kind"> & { readonly cost: readonly ItemStack[] })[];
}

/** Beim Tragen zählt es weiter zu `inventory`, braucht dort aber kein Fach, siehe `InventoryState.aside`. */
export interface ClothingDef extends ItemBase {
  readonly kind: "clothing";
  readonly slot: Exclude<WornSlot, "air">;
  /** So viele Prozent des Schadens kommen nicht an. Zählt über alle Teile zusammen. */
  readonly protectionPercent: number;
  readonly effect: ClothingEffect;
}

/** Was ein Teil außer schützen kann. Tragen zwei Teile dieselbe Wirkung, gilt die bessere. */
export interface ClothingEffect {
  /** Klettert mal so schnell. */
  readonly climbSpeedFactor?: number;
  /** Schwimmt mal so schnell. */
  readonly swimSpeedFactor?: number;
  /** Kehrt einem ein Gegner den Rücken, bemerkt er einen nur auf diesem Anteil seiner Sichtweite. Wer schon Bescheid weiß, vergisst nichts. */
  readonly hearingRangeFactor?: number;
  /** Sieht im Salzsturm so viele Felder weiter. Wirkt, sobald es ihn gibt. */
  readonly saltStormSightTiles?: number;
  /** So viel Luft weniger kosten Quallen und Muränen. Wirkt, sobald es sie gibt. */
  readonly jellyfishAndMorayAirSavedSeconds?: number;
  /** Leuchtet an der Figur so viele Felder weit, wie `TileDef.light`. */
  readonly light?: number;
}

/**
 * Was die Figur je Platz trägt. Fehlt der Eintrag oder ist er `null`, ist der Platz leer: Von selbst zieht sich nichts an. Das Stück
 * selbst liegt so lange in `InventoryState.aside`. In Ständen aus der Zeit vor den Fächern hieß ein fehlender Eintrag „das Beste, das sie
 * dafür hat“, das gleicht das Laden aus.
 */
export type WornState = Readonly<Partial<Record<WornSlot, ItemId | null>>>;

/**
 * Was man der Figur gerade ansieht. An den Füßen stecken im Wasser die Flossen, sonst die Stiefel. Tauchzeug (`air`) zeigt sich nur
 * im Wasser.
 */
export type Outfit = Readonly<Record<Exclude<WornSlot, "fins">, ItemId | null>>;
