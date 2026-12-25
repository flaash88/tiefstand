import type { PlayerState } from "./player";
import type { DialogState, PendingMessage, QuestState } from "./story";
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
  TileId,
  TilePos,
  VoiceId,
} from "./world";

/** Sobald es gespeicherte Stände gibt (F4): bei jeder Änderung an `GameState` erhöhen und eine Umwandlung schreiben. */
export const SAVE_VERSION = 1;

/** Abweichung von der Karte aus content/. `tile: null` bedeutet abgebaut. */
export interface TileChange extends TilePos {
  readonly tile: TileId | null;
}

/** Wer dem Öffnen einer Schleuse gerade zustimmt. */
export interface SluiceConsent {
  readonly sluice: ObjectId;
  readonly players: readonly PlayerId[];
}

/** Was in der Welt erreicht ist. Gehört allen Spielern gemeinsam. */
export interface ProgressState {
  readonly repairedSluices: readonly ObjectId[];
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
