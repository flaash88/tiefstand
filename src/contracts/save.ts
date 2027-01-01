import type { ActorState } from "./actors";
import type { BossId, BossState } from "./boss";
import type { EncounterState, ProjectileState } from "./combat";
import type { ChartState } from "./chart";
import type { DropId, DropState, ItemStack } from "./inventory";
import type { PlacedId, PlacedState } from "./placed";
import type { PlayerState } from "./player";
import type { DecisionMemory, DialogState, PendingMessage, QuestState } from "./story";
import type { ClockState } from "./time";
import type { WaterState } from "./water";
import type {
  DecisionId,
  DecisionOptionId,
  DialogId,
  MapId,
  ObjectId,
  PlayerId,
  RadioMessageId,
  RecipeId,
  StationId,
  TileId,
  TilePos,
  Vec2,
  VoiceId,
} from "./world";

/**
 * Bei jeder Änderung an `GameState` erhöhen und in `readSave` alte Stände umwandeln. 2: Ohnmacht und Bündel.
 * 3: Wesen, Aufgestelltes, Schwall, Nachwachsen und das Gedächtnis für Entscheidungen. 4: Fassung der Zufallshöhlen.
 * 5: Kampf.
 */
export const SAVE_VERSION = 5;

/** Nach dieser Fassung entstehen die Zufallshöhlen neuer Welten. Ältere Fassungen muss das Spiel weiter bauen können. */
export const CAVE_VERSION = 1;

/** Abweichung von der Karte aus content/. `tile: null` bedeutet abgebaut. */
export interface TileChange extends TilePos {
  readonly tile: TileId | null;
  /** Tag, an dem jemand es abgebaut oder gebaut hat. Fehlt, wenn sich das Feld von selbst verändert hat, und in alten Ständen. */
  readonly day?: number;
  /** Wer es gebaut hat. Steht nur in Boss-Arenen dabei, denn dort bekommt er es zurück. */
  readonly by?: PlayerId;
}

export type BundleId = string;

/** Was jemand bei einer Ohnmacht verloren hat. Es verschwindet nie. Wer es berührt, nimmt es mit, auch für andere. */
export interface BundleState {
  readonly id: BundleId;
  /** Wem es gehört hat. */
  readonly owner: PlayerId;
  /** Mitte der Unterkante. Im Wasser schwebt es, an der Luft fällt es, und mit dem Meer sinkt es zu Boden. */
  readonly position: Vec2;
  readonly items: readonly ItemStack[];
}

/** Wer dem Öffnen einer Schleuse gerade zustimmt. */
export interface SluiceConsent {
  readonly sluice: ObjectId;
  readonly players: readonly PlayerId[];
}

/** Was in der Welt erreicht ist. Gehört allen Spielern gemeinsam. */
export interface ProgressState {
  readonly repairedSluices: readonly ObjectId[];
  /** Schleusen, die schon jemand berührt hat. Seither sieht man die künftige Wasserlinie. Fehlt in Ständen aus der Zeit davor. */
  readonly knownSluices?: readonly ObjectId[];
  /** Offene Zustimmungen. Ist die Schleuse geöffnet, entfällt ihr Eintrag. */
  readonly sluiceConsents: readonly SluiceConsent[];
  readonly openedSluices: readonly ObjectId[];
  readonly collectedPickups: readonly ObjectId[];
  readonly foundVoices: readonly VoiceId[];
  /** Bereits empfangene Funksprüche ohne Wiederholungen, ältester zuerst. */
  readonly receivedMessages: readonly RadioMessageId[];
  readonly pendingMessages: readonly PendingMessage[];
  readonly quests: readonly QuestState[];
  readonly endedDialogs: readonly DialogId[];
  readonly decisions: Readonly<Record<DecisionId, DecisionOptionId>>;
  /** Wann, wo und mit wem jede Entscheidung gefallen ist, älteste zuerst. Was vor Version 3 entschieden wurde, fehlt. */
  readonly memories?: readonly DecisionMemory[];
  /** Aufgebaute Werkplätze. Fehlt in Ständen aus der Zeit davor. */
  readonly stations?: readonly StationId[];
  /** Gelernte Rezepte, in der Reihenfolge, in der sie dazukamen. Was man von Anfang an kennt, steht nicht dabei. Fehlt es, noch nichts. */
  readonly learned?: readonly RecipeId[];
  /** Besiegte und gerettete Gestrandete, je Kartenobjekt höchstens ein Eintrag. Fehlt in Ständen aus der Zeit davor. */
  readonly encounters?: readonly EncounterState[];
  /** Wer was schon gebaut hat, je Rezept, das Tierbeute kostet. Fehlt es, noch niemand. */
  readonly crafted?: readonly CraftedState[];
  /** Was die Gruppe später am Hafen dazugelernt hat. Der eigene Ausgang steht nur in `decisions`. Fehlt es, noch nichts. */
  readonly lessons?: readonly LearnedLesson[];
}

/** Der Ausgang, den die Gruppe selbst nicht gewählt hat. */
export interface LearnedLesson {
  readonly boss: BossId;
  readonly option: DecisionOptionId;
}

/** Hat es einer gebaut, zahlt jeder andere beim ersten Mal keine Tierbeute. */
export interface CraftedState {
  readonly recipe: RecipeId;
  readonly players: readonly PlayerId[];
}

/** Nach einem Update passte nicht mehr alles in die Tasche. Es steht oder liegt jetzt am Hafen. */
export interface KeptItems {
  /** In diesen Truhen, neuen oder alten. */
  readonly storages: readonly PlacedId[];
  /** Hatte auch dort nichts mehr Platz, liegt der Rest dort, wo man aufwacht. */
  readonly drops: readonly DropId[];
  /** Alles zusammen, jedes Ding einmal. */
  readonly items: readonly ItemStack[];
}

/**
 * Der ganze Spielzustand. Enthält nur, was sich ohne Verlust als JSON schreiben lässt, und wirklich alles,
 * wovon der nächste Rechenschritt abhängt: Gleicher Zustand und gleiche Eingaben ergeben denselben Folgezustand.
 */
export interface GameState {
  readonly mapId: MapId;
  /** Startwert der Welt, ganzzahlig. Jeder Zufall wird aus ihm und `tick` berechnet. */
  readonly seed: number;
  /** Gerechnete Schritte seit Spielbeginn. Einzige Zeitquelle der Simulation. */
  readonly tick: number;
  readonly clock: ClockState;
  /** In der Reihenfolge des ersten Beitritts, sie ändert sich nie. Allein genau ein Eintrag. */
  readonly players: readonly PlayerState[];
  readonly water: WaterState;
  readonly tileChanges: readonly TileChange[];
  /** Ältestes zuerst. Fehlt in Ständen aus der Zeit davor. */
  readonly bundles?: readonly BundleState[];
  /** Was einzeln in der Welt liegt, Ältestes zuerst. Fehlt es, nichts. */
  readonly drops?: readonly DropState[];
  /** Gegner und Bewohner. Fehlt in Ständen aus der Zeit davor. */
  readonly actors?: readonly ActorState[];
  /** Gestrandete Bosse. Fehlt in Ständen aus der Zeit davor. */
  readonly bosses?: readonly BossState[];
  /** Was gerade fliegt. Fehlt in Ständen aus der Zeit davor. */
  readonly projectiles?: readonly ProjectileState[];
  /** Pumpen, Lager, Rastplätze. Fehlt in Ständen aus der Zeit davor. */
  readonly placed?: readonly PlacedState[];
  /** Was beim Laden in keine Tasche mehr passte. Der nächste Rechenschritt meldet es als `itemsKept`, dann fehlt es wieder. */
  readonly kept?: KeptItems;
  /**
   * Fassung der Regeln, nach denen die Zufallshöhlen dieser Welt entstehen. Sie bleibt, solange es den Stand gibt, sonst lägen nach
   * einem Update plötzlich andere Gänge unter dem Hafen. Fehlt sie, gilt 1.
   */
  readonly caveVersion?: number;
  /** Fehlt in Ständen aus der Zeit davor, dann ist die Karte noch leer. */
  readonly chart?: ChartState;
  readonly dialogs: readonly DialogState[];
  readonly progress: ProgressState;
}

/** Inhalt des Browser-Speichers und der Exportdatei. */
export interface SaveGame {
  readonly game: "tiefstand";
  readonly version: number;
  /** Zeitpunkt als ISO-8601-Text. */
  readonly savedAt: string;
  readonly state: GameState;
}

/** `newer`: Die Datei stammt aus einer neueren Fassung des Spiels. `damaged`: Sie ist beschädigt oder gar kein Spielstand. */
export type SaveProblem = "damaged" | "newer";
