/**
 * Koordinaten: Einheit ist immer das Feld, nie das Pixel. x wächst nach rechts, y nach UNTEN,
 * (0,0) ist die linke obere Ecke des Riffs und bleibt es für immer. Was links davon oder darüber dazukommt, zählt negativ.
 * Feld (3,5) belegt x 3..4 und y 5..6.
 */

/** Kantenlänge eines Feldes in Grafikpixeln. */
export const TILE_SIZE = 16;

export type TileId = string;
export type ItemId = string;
export type RecipeId = string;
/** Werkplatz im Hafen, etwa die Küche. */
export type StationId = string;
export type MapId = string;
/** Kennung eines Objekts, eindeutig innerhalb einer Karte. */
export type ObjectId = string;
export type VoiceId = string;
export type RadioMessageId = string;
export type QuestId = string;
export type QuestStepId = string;
export type DialogId = string;
export type DialogNodeId = string;
export type DialogChoiceId = string;
export type DecisionId = string;
export type DecisionOptionId = string;
/** Vergibt im Koop der Server. Alle Mitspieler sehen sie, sie taugt also nicht als Ausweis beim Wiederverbinden. */
export type PlayerId = string;

/** Ganzzahlige Position eines Feldes. */
export interface TilePos {
  readonly x: number;
  readonly y: number;
}

/** Freie Position in Feldern, Nachkommastellen erlaubt. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** Lesender Blick auf die laufende Welt. Außerhalb der Karte: `tileAt` ist null, `isSolid` true, `isWet` false. */
export interface WorldView {
  readonly mapId: MapId;
  /** Rechte und untere Kante der Welt, gezählt ab 0. Feld (width - 1, height - 1) ist das letzte. */
  readonly width: number;
  readonly height: number;
  /** Erste Spalte und erste Reihe, 0 oder negativ. Fehlen sie, beginnt die Welt bei (0,0). */
  readonly left?: number;
  readonly top?: number;
  /** Feld-Kennung aus content/kacheln.json. `null` ist offener Raum (Luft oder Wasser). */
  tileAt(x: number, y: number): TileId | null;
  isSolid(x: number, y: number): boolean;
  /** Steht dieses Feld gerade unter Wasser? Berücksichtigt Meer und Restseen. */
  isWet(x: number, y: number): boolean;
  /** War dieses Feld schon einmal zu sehen? Alles andere bleibt auf der Karte weißes Papier. Fehlt es, weiß es niemand. */
  isSeen?(x: number, y: number): boolean;
}
