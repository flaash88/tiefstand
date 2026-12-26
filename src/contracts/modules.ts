/**
 * Einstiegspunkte der Browser-Module. `src/main.ts` ruft sie auf, niemand muss dort etwas ändern.
 * Nicht über index.ts erreichbar, weil src/core keine Browser-Typen kennt.
 */
import type { GameHandle } from "./game";
import type { InputSource } from "./input";
import type { SaveProblem } from "./save";
import type { RadioMessageId } from "./world";

export interface MountedUi {
  readonly input: InputSource;
  destroy(): void;
}

/** Stand unmittelbar vor dem Öffnen einer Schleuse. */
export interface SaveBackup {
  readonly id: string;
  /** Zeitpunkt als ISO-8601-Text. */
  readonly savedAt: string;
  /** Die wievielte Schleuse danach geöffnet wurde, ab 1. */
  readonly stage: number;
  /** Tag im Spiel, siehe `ClockState.day`. */
  readonly day: number;
}

/**
 * Spielstand mitnehmen und neu anfangen. Gespeichert wird von selbst, dafür braucht es keinen Knopf.
 * Laden und neu anfangen ersetzen das laufende Spiel unwiderruflich, die UI fragt vorher nach.
 */
export interface SaveControls {
  /** Der laufende Stand als Datei, zum Herunterladen oder Teilen. */
  exportSave(): File;
  /**
   * `null`, wenn es geklappt hat. Dann lädt sich die Seite gleich neu, die UI muss nichts umschalten.
   * Sonst der Grund, und das laufende Spiel bleibt, wie es ist. `notStored`: Der Browser kann nichts speichern.
   */
  importSave(file: Blob): Promise<SaveProblem | "notStored" | null>;
  /** „Bevor das Meer sank“, neueste zuerst. Sie werden nie überschrieben und bleiben auch nach `startOver`. */
  backups?(): readonly SaveBackup[];
  /** Kehrt zu einer Sicherung zurück. Ersetzt das laufende Spiel und antwortet wie `importSave`. */
  loadBackup?(id: SaveBackup["id"]): SaveProblem | "notStored" | null;
  /** Vergisst den Spielstand und lädt die Seite neu. */
  startOver(): void;
}

/** Was sich an der Darstellung einstellen lässt. Betrifft nur dieses Gerät, nicht das Spiel. */
export interface DisplayControls {
  readonly frameRateShown: boolean;
  /** Bildrate klein am Rand ein- oder ausblenden. */
  showFrameRate(shown: boolean): void;
}

/** Was sich einzeln lauter und leiser stellen lässt. `all` gilt für alles zusammen. Musik kommt dazu, sobald es welche gibt. */
export type SoundChannel = "all" | "world" | "radio";

/** Was die Oberfläche am Klang steuert. Betrifft nur dieses Gerät, nicht das Spiel. */
export interface SoundControls {
  /** 0 ist still, 1 volle Lautstärke. */
  volumeOf(channel: SoundChannel): number;
  /** Merkt sich das Gerät. Dazu erklingt eine kurze Probe. */
  setVolume(channel: SoundChannel, volume: number): void;
  /**
   * Es kommt gerade ein Funkspruch an, `noise` wie bei `RadioMessage`. `null`: Der Kanal ist wieder still. Darf jedes Bild
   * kommen. Nur die Oberfläche weiß, wann welche Zeile läuft, darum sagt sie es dem Klang.
   * `message`: welcher Spruch es ist. Fehlt es, rauscht nur der Kanal, etwa beim Drehen an der Frequenz.
   */
  radio(noise: number | null, message?: RadioMessageId): void;
}

/** Wo die Welt gerade am Bildschirm liegt, in CSS-Bildpunkten. */
export interface WorldPlace {
  /** Hier liegt der Nullpunkt der Welt, meist weit außerhalb des Bilds. */
  readonly left: number;
  readonly top: number;
  /** Kantenlänge eines Felds. */
  readonly tile: number;
}

/** Damit die Oberfläche etwas neben eine Figur stellen kann. `null`, solange noch nichts gezeichnet ist. */
export type LocateWorld = () => WorldPlace | null;

/**
 * Erfüllt sich einmal, sobald die Welt zu sehen ist, also mit dem ersten Bild, in dem der Vorhang aufgeht. Bis dahin zeigt
 * das Spielbild nur eine Farbe, und die Zeit im Spiel steht. Danach ist nichts mehr zu melden, auch nicht beim Pausieren.
 */
export type WorldShown = Promise<void>;

/**
 * src/ui/index.ts. `root` liegt bildschirmfüllend über dem Spielbild und lässt Berührungen durch, bis ein Kind
 * `pointer-events: auto` setzt. `saves` fehlt im Koop, dort liegt die Welt auf dem Server.
 */
export type MountUi = (
  root: HTMLElement,
  game: GameHandle,
  saves?: SaveControls,
  display?: DisplayControls,
  sound?: SoundControls,
  locate?: LocateWorld,
  worldShown?: WorldShown,
) => MountedUi;

export interface MountedAudio {
  readonly sound?: SoundControls;
  destroy(): void;
}

/** src/audio/index.ts. Browser erlauben Ton erst nach der ersten Berührung oder Taste. */
export type MountAudio = (game: GameHandle) => MountedAudio;
