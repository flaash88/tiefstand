import type { WornSlot } from "./clothing";
import type { PlacedId } from "./placed";
import type { ItemId, PlayerId, Vec2 } from "./world";

/** Tasche und Truhen nach SPIELBUCH.md, Abschnitt 8 („Tasche, Schnellleiste und Truhen“). */

export interface ItemStack {
  readonly item: ItemId;
  readonly count: number;
}

/**
 * Was ein einzelnes Stück von anderen seiner Art unterscheidet. Es geht überallhin mit, auch in eine Truhe und zum anderen Spieler.
 * Hat jemand zwei gleiche Waffen oder Werkzeuge bei sich, gilt immer das beste: erst das öfter verbesserte, dann das gut gelungene.
 */
export interface PieceState {
  /** So oft verbessert, siehe `UpgradeDef.step`. Bei einem Werkplatz: so oft ausgebaut, 1 ist also Stufe 2. Fehlt es, noch nie. */
  readonly upgrades?: number;
  /** Gut gelungen: trägt das eigene Zeichen und kann, was in `ItemBase.fine` steht. */
  readonly isFine?: boolean;
}

/** Inhalt eines Fachs. Zusammen auf einen Stapel geht nur, was dasselbe `piece` hat. */
export interface SlotStack extends ItemStack {
  /** Fehlt es, ist es ein gewöhnliches Stück. */
  readonly piece?: PieceState;
  /** Der Stern gehört zum Inhalt und wandert mit ihm durch die Tasche. Er schützt vor dem Sortieren, Einräumen und Zuwerfen. */
  readonly isStarred?: boolean;
}

/** Tasche einer Figur oder Inhalt einer Truhe. */
export interface InventoryState {
  /** Alles zusammen, je Gegenstand: die Fächer und `aside`. Fehlender Eintrag bedeutet 0. */
  readonly counts: Readonly<Record<ItemId, number>>;
  /**
   * Die Fächer in der Ordnung des Spielers, `null` ist leer. Die Länge ist die Größe der Tasche oder Truhe. Fehlt es, hat noch niemand
   * etwas in Fächer gelegt, etwa in Ständen aus der Zeit davor: Dann zählt nur `counts`.
   */
  readonly slots?: readonly (SlotStack | null)[];
  /** Was keinen Platz braucht: das Getragene (`PlayerState.worn`) und alles mit `ItemBase.isImportant`. Nur bei Figuren, nie in Truhen. */
  readonly aside?: readonly SlotStack[];
}

/** Ein Platz, an dem etwas liegen kann. `slot` zählt ab 0. Die Schnellleiste gehört nicht dazu, dort liegen nur Verweise, siehe `HotbarState`. */
export type ItemPlace =
  | { readonly at: "bag"; readonly slot: number }
  | { readonly at: "storage"; readonly storage: PlacedId; readonly slot: number }
  | { readonly at: "worn"; readonly slot: WornSlot };

/** Ganze Tasche, Truhe oder Figur. Das genaue Fach sucht der Kern: zuerst auf einen passenden Stapel, dann ins erste freie. */
export type ItemTarget = { readonly at: "bag" } | { readonly at: "storage"; readonly storage: PlacedId } | { readonly at: "worn" };

export type DropId = string;

/**
 * Etwas, das in der Welt liegt: weggeworfen, oder es war kein Platz dafür. Es verschwindet nie und fällt und schwimmt wie ein Bündel.
 * Wer es berührt und Platz hat, hebt es auf, so viel wie hineinpasst.
 */
export interface DropState {
  readonly id: DropId;
  /** Mitte der Unterkante. */
  readonly position: Vec2;
  readonly stack: SlotStack;
  /** Diese Figur hat es eben hingelegt und hebt es erst wieder auf, wenn sie einmal weg war. Dann entfällt der Eintrag. */
  readonly leftBy?: PlayerId;
}
