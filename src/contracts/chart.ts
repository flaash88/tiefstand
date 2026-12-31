import type { PlayerId, TilePos } from "./world";

/** Zeichen, die man selbst auf die Karte setzt. Was sie bedeuten, bestimmt der Spieler. */
export type MapSignKind = "cross" | "question" | "star" | "anchor" | "bubble" | "warning";
export const MAP_SIGN_KINDS: readonly MapSignKind[] = ["cross", "question", "star", "anchor", "bubble", "warning"];
/** Mehr nimmt die Karte nicht an, damit ein Spielstand klein bleibt. */
export const MAX_MAP_SIGNS = 99;
/** So lang darf das Wort daneben höchstens sein. */
export const MAX_MAP_SIGN_TEXT = 24;

/** Je Feld höchstens eines. Alle sehen dieselben. */
export interface MapSign extends TilePos {
  readonly kind: MapSignKind;
  /** Kurzes Wort dazu, leer für keines. */
  readonly text: string;
  readonly by: PlayerId;
}

/** Was die Karte von der Welt weiß. Gehört allen gemeinsam. */
export interface ChartState {
  /**
   * Gesehene Felder in Blöcken von 16 × 16, der Schlüssel ist "Spalte,Reihe" des Blocks. `#` heißt ganz gesehen, sonst stehen dort
   * 64 Hexziffern, vier Felder je Ziffer. Ob ein Feld gesehen ist, sagt `WorldView.isSeen`.
   */
  readonly seen: Readonly<Record<string, string>>;
  /** Ältestes zuerst. */
  readonly signs: readonly MapSign[];
}
