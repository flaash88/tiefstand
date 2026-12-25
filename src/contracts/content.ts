/** Formate der Dateien in content/. Beschreibung mit Regeln: content/README.md. */

import type { ItemStack } from "./inventory";
import type { ItemId, MapId, ObjectId, RadioMessageId, RecipeId, TileId, VoiceId } from "./world";

/** content/kacheln.json */
export interface TileFile {
  readonly tiles: readonly TileDef[];
}

export interface TileDef {
  readonly id: TileId;
  readonly name: string;
  /** Feste Felder blockieren Figur und Wasser. Alles andere ist offen. */
  readonly solid: boolean;
  readonly climbable: boolean;
  /** Fehlt der Eintrag, ist das Feld nicht abbaubar. */
  readonly mining?: TileMining;
  /**
   * Sinkt das Meer unter dieses Feld (y < surfaceY), verwandelt es sich in diese Kachel. Gilt auch für
   * feste Felder. Ausgenommen sind Felder, die in einem Restsee nass bleiben.
   */
  readonly whenDry?: TileId;
}

export interface TileMining {
  readonly seconds: number;
  /** Nötige `miningPower`. Mit bloßen Händen hat man 0. */
  readonly power: number;
  readonly drops: readonly ItemStack[];
}

/** content/gegenstaende.json */
export interface ItemFile {
  readonly items: readonly ItemDef[];
}

export type ItemDef = MaterialDef | ToolDef | PlaceableDef;

interface ItemBase {
  readonly id: ItemId;
  readonly name: string;
  readonly description: string;
}

export interface MaterialDef extends ItemBase {
  readonly kind: "material";
}

/** Wirkt, sobald man es besitzt. Es zählt jeweils der beste Wert, nicht die Summe. */
export interface ToolDef extends ItemBase {
  readonly kind: "tool";
  readonly miningPower?: number;
  readonly airBonusSeconds?: number;
}

export interface PlaceableDef extends ItemBase {
  readonly kind: "placeable";
  readonly places: TileId;
}

/** content/rezepte.json */
export interface RecipeFile {
  readonly recipes: readonly RecipeDef[];
}

export interface RecipeDef {
  readonly id: RecipeId;
  readonly station: "anywhere" | "harbor";
  readonly cost: readonly ItemStack[];
  readonly result: ItemStack;
}

/** content/spielwerte.json. Längen in Feldern, Zeiten in Sekunden. */
export interface TuningFile {
  readonly player: {
    readonly width: number;
    readonly height: number;
    readonly runSpeed: number;
    readonly climbSpeed: number;
    readonly swimSpeed: number;
    /** Höhe, die ein Sprung an Land erreicht. */
    readonly jumpHeight: number;
    readonly gravity: number;
    readonly maxFallSpeed: number;
    /** Anteil der Schwerkraft unter Wasser, 0 bis 1. */
    readonly waterGravityFactor: number;
    /** Reichweite für Abbauen, Bauen und Benutzen. */
    readonly reach: number;
  };
  readonly air: {
    readonly baseSeconds: number;
    readonly warningSeconds: number;
    /** Zeit, bis der leere Vorrat an der Luft wieder voll ist. */
    readonly refillSeconds: number;
  };
  readonly water: {
    readonly loweringSeconds: number;
  };
}

/** content/karten/<id>.json */
export interface MapFile {
  readonly id: MapId;
  readonly name: string;
  readonly stage: number;
  /** Meeresspiegel zu Beginn, siehe `WaterState.surfaceY`. Ganzzahlig. */
  readonly startSurfaceY: number;
  /** Ein Zeichen steht für eine Kachel. Leerzeichen und Punkt sind immer offener Raum. */
  readonly legend: Readonly<Record<string, TileId>>;
  /** Eine Zeile pro Feldreihe, von oben nach unten, alle gleich lang. */
  readonly rows: readonly string[];
  readonly objects: readonly MapObject[];
}

interface MapObjectBase {
  readonly id: ObjectId;
  /** Offenes Feld, in dem das Objekt steht. */
  readonly x: number;
  readonly y: number;
}

/** Hier beginnt die Figur. Genau einer pro Karte. */
export interface SpawnObject extends MapObjectBase {
  readonly kind: "spawn";
}

/** Hafen als Rechteck ab (x,y) nach rechts unten. */
export interface HarborObject extends MapObjectBase {
  readonly kind: "harbor";
  readonly width: number;
  readonly height: number;
}

export interface RadioObject extends MapObjectBase {
  readonly kind: "radio";
}

export interface SluiceObject extends MapObjectBase {
  readonly kind: "sluice";
  readonly repairCost: readonly ItemStack[];
  /** Neuer Meeresspiegel nach dem Öffnen. */
  readonly lowersToY: number;
}

/** Fundort einer Stimme. */
export interface VoiceObject extends MapObjectBase {
  readonly kind: "voice";
  readonly voice: VoiceId;
}

/** Einmalig aufzuheben. */
export interface PickupObject extends MapObjectBase {
  readonly kind: "pickup";
  readonly contents: ItemStack;
}

export type MapObject = SpawnObject | HarborObject | RadioObject | SluiceObject | VoiceObject | PickupObject;
export type MapObjectKind = MapObject["kind"];

/** content/texte/funk.json */
export interface RadioFile {
  readonly voices: readonly VoiceDef[];
  readonly messages: readonly RadioMessage[];
}

export interface VoiceDef {
  readonly id: VoiceId;
  /** Anzeigename, solange man die Stimme nicht gefunden hat. */
  readonly unknownName: string;
  readonly name: string;
}

export interface RadioMessage {
  readonly id: RadioMessageId;
  readonly voice: VoiceId;
  readonly trigger: RadioTrigger;
  /** Wartezeit nach dem Auslöser. */
  readonly delaySeconds: number;
  /** Rauschen über dem Text: 0 ist klar, 1 unverständlich. */
  readonly noise: number;
  readonly lines: readonly string[];
}

export type RadioTrigger =
  | { readonly on: "gameStart" }
  | { readonly on: "radioUsed" }
  | { readonly on: "itemCollected"; readonly item: ItemId }
  | { readonly on: "sluiceRepaired"; readonly sluice: ObjectId }
  | { readonly on: "waterLoweringStarted"; readonly sluice: ObjectId }
  | { readonly on: "waterLoweringFinished"; readonly sluice: ObjectId }
  | { readonly on: "voiceFound"; readonly voice: VoiceId }
  | { readonly on: "messageReceived"; readonly message: RadioMessageId };

/** Alle Inhalte zusammen, wie sie das laufende Spiel bekommt. */
export interface GameContent {
  readonly tiles: readonly TileDef[];
  readonly items: readonly ItemDef[];
  readonly recipes: readonly RecipeDef[];
  readonly tuning: TuningFile;
  readonly map: MapFile;
  readonly radio: RadioFile;
}
