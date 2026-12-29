import type { CommandFailure, GameCommand } from "./game";
import type { ItemStack } from "./inventory";
import type { Blackout, PlayerPresence } from "./player";
import type { BundleId } from "./save";
import type { QuestStatus } from "./story";
import type {
  DecisionId,
  DecisionOptionId,
  DialogId,
  ObjectId,
  PlayerId,
  QuestId,
  QuestStepId,
  RadioMessageId,
  RecipeId,
  TileId,
  TilePos,
  Vec2,
  VoiceId,
} from "./world";

/** Ereignis eines bestimmten Spielers. Ob es der eigene ist, sagt der Vergleich mit `GameHandle.localPlayer`. */
interface ByPlayer {
  player: PlayerId;
}

/** Alles, was im Spiel passiert und Anzeige, Klang oder Inszenierung angeht. */
export interface GameEventMap {
  /** Das Meer beginnt zu sinken. */
  waterLoweringStarted: { sluice: ObjectId; fromY: number; toY: number; durationSeconds: number };
  /** Der Pegel sinkt. Kommt während des Absenkens in jedem Rechenschritt, `progress` läuft von 0 bis 1. */
  waterLevelChanged: { surfaceY: number; progress: number };
  waterLoweringFinished: { sluice: ObjectId; surfaceY: number };
  /** Aus einem geöffneten Becken fällt Wasser. `at` ist die Öffnung, `cells` so viele Felder sind herausgelaufen. */
  waterSpilled: { at: TilePos; cells: number };

  /** Volle Stunde, `hour` von 0 bis 23. */
  hourStruck: { day: number; hour: number };

  /** Material ist im Inventar gelandet. */
  itemCollected: ByPlayer & ItemStack & { source: "mined" | "pickup" | "gift" };
  itemCrafted: ByPlayer & { recipe: RecipeId; result: ItemStack };
  tileMined: ByPlayer & TilePos & { tile: TileId };
  tileBuilt: ByPlayer & TilePos & { tile: TileId };

  playerJumped: ByPlayer;
  /** `speed` in Feldern pro Sekunde beim Aufkommen. */
  playerLanded: ByPlayer & { speed: number };
  playerEnteredWater: ByPlayer;
  playerLeftWater: ByPlayer;
  /** Einmal pro Tauchgang, sobald die Warnschwelle aus content/spielwerte.json unterschritten ist. */
  airLow: ByPlayer & { airSeconds: number };
  /**
   * Die Figur wird ohnmächtig und liegt noch am Unglücksort. Wie lange, steht in `PlayerState.blackout`.
   * Ein Gespräch, das sie angefangen hat, ist damit abgebrochen. Dafür kommt kein `dialogEnded`.
   */
  playerBlackedOut: ByPlayer & Pick<Blackout, "cause">;
  /** Die Luft war zu Ende, die Figur ist wieder im Hafen. Kommt zusammen mit `playerWokeUp`. */
  airDepleted: ByPlayer;
  /** Die Figur ist nach einer Ohnmacht am sicheren Ort aufgewacht, egal wodurch sie ohnmächtig wurde. */
  playerWokeUp: ByPlayer & Pick<Blackout, "cause">;
  /** Kommt vor `playerWokeUp`, aber nur, wenn etwas liegen bleibt. */
  bundleDropped: ByPlayer & { bundle: BundleId; position: Vec2; items: readonly ItemStack[] };
  /** `owner` hat das Bündel verloren, `player` hat es jetzt. Dafür kommt kein `itemCollected`, das Material war schon einmal gefunden. */
  bundleCollected: ByPlayer & { bundle: BundleId; owner: PlayerId; items: readonly ItemStack[] };
  playerPresenceChanged: ByPlayer & { presence: PlayerPresence };

  /** `interact` an einem Objekt. Die UI des eigenen Spielers öffnet daraufhin das passende Fenster. */
  objectUsed: ByPlayer & { object: ObjectId };
  /** Kommt bei jedem Befehl `tuneRadio`, auch wenn auf der Frequenz niemand sendet. */
  radioTuned: ByPlayer & { radio: ObjectId; frequency: number };
  sluiceRepaired: ByPlayer & { sluice: ObjectId };
  /** Ein Spieler stimmt dem Öffnen zu oder nimmt die Zustimmung zurück. */
  sluiceConsentChanged: ByPlayer & { sluice: ObjectId; consent: boolean };
  /** Alle haben zugestimmt. Ab hier gibt es kein Zurück. */
  sluiceOpened: { sluice: ObjectId };
  voiceFound: ByPlayer & { voice: VoiceId };

  /** Ein Funkspruch ist eingegangen, alle hören ihn. Der Text steht in content/texte/funk.json. */
  radioMessageReceived: { message: RadioMessageId };
  dialogStarted: ByPlayer & { dialog: DialogId };
  dialogEnded: ByPlayer & { dialog: DialogId };
  decisionMade: { decision: DecisionId; option: DecisionOptionId };
  questStarted: { quest: QuestId };
  questStepDone: { quest: QuestId; step: QuestStepId };
  questEnded: { quest: QuestId; status: Exclude<QuestStatus, "active"> };

  /** Ein Befehl ging nicht. Die UI des betroffenen Spielers sagt, warum. */
  commandRejected: ByPlayer & { command: GameCommand; reason: CommandFailure };

  /** Nur allein, siehe `GameHandle.setPaused`. */
  gamePaused: Record<never, never>;
  gameResumed: Record<never, never>;
  gameSaved: { savedAt: string };
  /** Das automatische Speichern klappt nicht mehr, etwa weil der Speicher voll ist. Kommt erst nach dem nächsten `gameSaved` wieder. */
  saveFailed: Record<never, never>;
}

export type GameEventName = keyof GameEventMap;

/** Ereignis als Datensatz, so wie es ein Rechenschritt liefert. */
export type GameEvent = {
  [K in GameEventName]: { readonly name: K; readonly payload: Readonly<GameEventMap[K]> };
}[GameEventName];

export type GameEventHandler<K extends GameEventName> = (payload: Readonly<GameEventMap[K]>) => void;
export type Unsubscribe = () => void;

/** Zuhören darf jeder. Auslösen darf nur die Spiellogik. */
export interface GameEvents {
  on<K extends GameEventName>(name: K, handler: GameEventHandler<K>): Unsubscribe;
}
