import type { ItemStack } from "./inventory";
import type { MapObject } from "./content";
import type { ObjectId, RadioMessageId, RecipeId, TileId, TilePos, VoiceId } from "./world";

/** Alles, was im Spiel passiert und Anzeige, Klang oder Inszenierung angeht. */
export interface GameEventMap {
  /** Die Schleuse ist offen, das Meer beginnt zu sinken. */
  waterLoweringStarted: { sluice: ObjectId; fromY: number; toY: number; durationSeconds: number };
  /** Der Pegel sinkt. Kommt während des Absenkens in jedem Rechenschritt, `progress` läuft von 0 bis 1. */
  waterLevelChanged: { surfaceY: number; progress: number };
  waterLoweringFinished: { sluice: ObjectId; surfaceY: number };

  /** Material ist im Inventar gelandet. */
  itemCollected: ItemStack & { source: "mined" | "pickup" };
  itemCrafted: { recipe: RecipeId; result: ItemStack };
  tileMined: TilePos & { tile: TileId };
  tileBuilt: TilePos & { tile: TileId };

  playerJumped: Record<never, never>;
  /** `speed` in Feldern pro Sekunde beim Aufkommen. */
  playerLanded: { speed: number };
  playerEnteredWater: Record<never, never>;
  playerLeftWater: Record<never, never>;
  /** Einmal pro Tauchgang, sobald die Warnschwelle aus content/spielwerte.json unterschritten ist. */
  airLow: { airSeconds: number };
  airDepleted: Record<never, never>;

  /** `interact` an einem Objekt. Die UI öffnet daraufhin das passende Fenster. */
  objectUsed: { object: MapObject };
  sluiceRepaired: { sluice: ObjectId };
  /** Ein Funkspruch ist eingegangen. Der Text steht in content/texte/. */
  radioMessageReceived: { message: RadioMessageId };
  voiceFound: { voice: VoiceId };

  gamePaused: Record<never, never>;
  gameResumed: Record<never, never>;
  gameSaved: { savedAt: string };
}

export type GameEventName = keyof GameEventMap;
export type GameEventHandler<K extends GameEventName> = (payload: Readonly<GameEventMap[K]>) => void;
export type Unsubscribe = () => void;

/** Zuhören darf jeder. Auslösen darf nur die Spiellogik. */
export interface GameEvents {
  on<K extends GameEventName>(name: K, handler: GameEventHandler<K>): Unsubscribe;
}

export interface GameEventEmitter extends GameEvents {
  emit<K extends GameEventName>(name: K, payload: Readonly<GameEventMap[K]>): void;
}
