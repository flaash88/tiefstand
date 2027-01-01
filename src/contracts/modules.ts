/**
 * Einstiegspunkte der Browser-Module. `src/main.ts` ruft sie auf, niemand muss dort etwas ändern.
 * Nicht über index.ts erreichbar, weil src/core keine Browser-Typen kennt.
 */
import type { GameHandle } from "./game";
import type { InputSource } from "./input";
import type { SaveProblem } from "./save";
import type { PlayerId, RadioMessageId } from "./world";

/** Ein Stück Bildschirm in CSS-Bildpunkten. Ein `DOMRect` passt. */
export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface MountedUi {
  readonly input: InputSource;
  /** Was das offene Fenster an der Seite gerade verdeckt. Dahinter sieht man die Welt nicht. `null` oder weggelassen: nichts. */
  covered?(): ScreenRect | null;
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

/** Drei Plätze, jeder mit eigenem Spiel und eigenen Sicherungen. */
export type SaveSlotId = 1 | 2 | 3;

/** Was der Startbildschirm über einen Stand zeigt. Dafür wird der Stand selbst nicht gelesen. */
export interface SaveSummary {
  /** Zeitpunkt als ISO-8601-Text. */
  readonly savedAt: string;
  readonly openedSluices: number;
  /** Tag im Spiel, siehe `ClockState.day`. */
  readonly day: number;
  /** Gespielte Zeit. Pausen zählen nicht. */
  readonly playSeconds: number;
  /** Kleines Bild vom eigenen Hafen, 16:9. `null`: Es gibt noch keines, oder der Browser hatte keinen Platz dafür. */
  readonly picture: Blob | null;
}

export interface SaveSlot {
  readonly id: SaveSlotId;
  /** `null`: Hier liegt kein Spiel. */
  readonly summary: SaveSummary | null;
}

/** Die Plätze am Startbildschirm. Solange er steht, läuft kein Spiel. */
export interface SaveSlots {
  /** Immer alle drei, in fester Reihenfolge. */
  list(): Promise<readonly SaveSlot[]>;
  /**
   * Weiterspielen, auf einem freien Platz neu anfangen. `null`, wenn es geklappt hat: Dann räumt `main.ts` den Startbildschirm
   * mit `destroy` weg und baut das Spiel auf. Sonst der Grund, der Startbildschirm bleibt stehen, und der Stand liegt unverändert da.
   */
  play(slot: SaveSlotId): Promise<SaveProblem | null>;
  /**
   * Neu anfangen, auch wenn auf dem Platz schon ein Spiel liegt. Das ist dann weg, die UI fragt vorher nach. Seine Sicherungen
   * bleiben. Ein Stand, der sich nicht laden lässt, wird beiseitegelegt und nicht gelöscht.
   */
  playNew(slot: SaveSlotId): Promise<void>;
  /** Löscht das Spiel samt seinen Sicherungen, die UI fragt vorher nach. `false`: Der Browser ließ es nicht zu, alles ist noch da. */
  remove(slot: SaveSlotId): Promise<boolean>;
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
  /** Der Platz, auf dem dieses Spiel liegt. Alles hier gilt nur für ihn. */
  readonly slot?: SaveSlotId;
  /** Speichert und kehrt zum Startbildschirm zurück. Antwortet wie `importSave`: Bei `notStored` läuft das Spiel weiter. */
  toStart?(): Promise<"notStored" | null>;
  /** „Bevor das Meer sank“, neueste zuerst. Sie werden nie überschrieben und bleiben auch nach `startOver`. */
  backups?(): readonly SaveBackup[];
  /** Kehrt zu einer Sicherung zurück. Ersetzt das laufende Spiel und antwortet wie `importSave`. */
  loadBackup?(id: SaveBackup["id"]): Promise<SaveProblem | "notStored" | null>;
  /** Beginnt auf demselben Platz von vorn und lädt die Seite neu. */
  startOver(): void;
}

/** Was sich an der Darstellung einstellen lässt. Betrifft nur dieses Gerät, nicht das Spiel. */
export interface DisplayControls {
  readonly frameRateShown: boolean;
  /** Bildrate klein am Rand ein- oder ausblenden. */
  showFrameRate(shown: boolean): void;
  /**
   * Ohne Wackeln und Blitze. Solange niemand gewählt hat, gilt die Einstellung des Betriebssystems. Kann jederzeit wechseln, darum bei
   * jedem Bild neu fragen. Warnungen vor Angriffen bleiben davon unberührt.
   */
  readonly isCalm?: boolean;
  /** Merkt sich das Gerät. */
  setCalm?(calm: boolean): void;
}

/** Was sich einzeln lauter und leiser stellen lässt. `all` gilt für alles zusammen. */
export type SoundChannel = "all" | "world" | "radio" | "music";

/** Was die Oberfläche am Klang steuert. Betrifft nur dieses Gerät, nicht das Spiel. */
export interface SoundControls {
  /** 0 ist still, 1 volle Lautstärke. */
  volumeOf(channel: SoundChannel): number;
  /** Merkt sich das Gerät. Dazu erklingt eine kurze Probe. */
  setVolume(channel: SoundChannel, volume: number): void;
  /**
   * Der Schalter neben dem Regler der Musik. Merkt sich das Gerät. Der Regler behält seine Stellung. Wer ihn über 0 bewegt,
   * schaltet die Musik wieder ein, danach also neu fragen. Beim Einschalten erklingt eine kurze Probe.
   */
  isMusicOn?(): boolean;
  switchMusic?(isOn: boolean): void;
  /**
   * Es kommt gerade ein Funkspruch an, `noise` wie bei `RadioMessage`. `null`: Der Kanal ist wieder still. Darf jedes Bild
   * kommen. Nur die Oberfläche weiß, wann welche Zeile läuft, darum sagt sie es dem Klang.
   * `message`: welcher Spruch es ist. Fehlt es, rauscht nur der Kanal, etwa beim Drehen an der Frequenz.
   */
  radio(noise: number | null, message?: RadioMessageId): void;
  /**
   * Zeit der Eröffnung. Kommt jedes Bild. `null`: vorbei oder übersprungen, dann verstummt alles in höchstens 0,2 s, auch
   * angefangene Klänge.
   */
  opening?(seconds: number | null): void;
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
 * Ist der Stoff dieser Figur gerade nass gemalt? Im Wasser immer, danach noch rund zehn Sekunden, auch wenn sie nichts anhat.
 * Nur Anschein, darum steht es nicht im Zustand. So sieht die Figur in der Tasche aus wie die in der Welt.
 */
export type IsSoaked = (player: PlayerId) => boolean;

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
  isSoaked?: IsSoaked,
) => MountedUi;

export interface MountedStart {
  destroy(): void;
}

/**
 * src/ui/index.ts, der Startbildschirm. Er steht vor dem Spiel in demselben `root`, danach kommt `mountUi`. Nach einer
 * Rückkehr zu einer Sicherung, nach „Neu anfangen“ und nach dem Laden einer Datei geht es ohne ihn gleich ins Spiel.
 */
export type MountStart = (root: HTMLElement, slots: SaveSlots) => MountedStart;

export interface MountedAudio {
  readonly sound?: SoundControls;
  destroy(): void;
}

/** src/audio/index.ts. Browser erlauben Ton erst nach der ersten Berührung oder Taste. */
export type MountAudio = (game: GameHandle) => MountedAudio;
