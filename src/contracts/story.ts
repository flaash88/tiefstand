/**
 * Bausteine für Quests, Dialoge und Funksprüche. Alle drei verwenden dieselben Auslöser, Bedingungen und Folgen.
 * Ausgewertet werden sie nur in src/core, die Oberfläche zeigt das Ergebnis an.
 */

import type { EncounterState, SpeciesBehavior } from "./combat";
import type { ItemStack } from "./inventory";
import type { BasinLevel } from "./water";
import type {
  DecisionId,
  DecisionOptionId,
  DialogChoiceId,
  DialogId,
  DialogNodeId,
  ItemId,
  ObjectId,
  PlayerId,
  QuestId,
  QuestStepId,
  RadioMessageId,
  RecipeId,
  StationId,
  TilePos,
  Vec2,
  VoiceId,
} from "./world";

/** Etwas passiert in diesem Moment. */
export type Trigger =
  | { readonly on: "gameStart" }
  /** Die volle Stunde schlägt, jeden Tag aufs Neue. Pegeldienst: `hour: 19`. */
  | { readonly on: "hour"; readonly hour: number }
  | { readonly on: "itemCollected"; readonly item: ItemId }
  | { readonly on: "itemCrafted"; readonly recipe: RecipeId }
  | { readonly on: "objectUsed"; readonly object: ObjectId }
  /** Jemand hat am Funkgerät genau diese Frequenz eingestellt, siehe Befehl `tuneRadio`. */
  | { readonly on: "radioTuned"; readonly radio: ObjectId; readonly frequency: number }
  | { readonly on: "sluiceRepaired"; readonly sluice: ObjectId }
  /** Der Boss liegt wieder da und wartet auf den nächsten Versuch. */
  | { readonly on: "bossWaits"; readonly boss: ObjectId }
  | { readonly on: "waterLoweringStarted"; readonly sluice: ObjectId }
  | { readonly on: "waterLoweringFinished"; readonly sluice: ObjectId }
  | { readonly on: "voiceFound"; readonly voice: VoiceId }
  | { readonly on: "messageReceived"; readonly message: RadioMessageId }
  | { readonly on: "dialogEnded"; readonly dialog: DialogId }
  /** Ein Gestrandeter ist besiegt oder gerettet. Ohne Angabe zählt jede Art und jeder Ausgang. Nennt die Art beim Verhalten, siehe `SpeciesDef.behavior`. */
  | { readonly on: "strandedSettled"; readonly behavior?: SpeciesBehavior; readonly outcome?: EncounterState["outcome"] };

/** Etwas ist gerade so. Lässt sich jederzeit aus dem Zustand beantworten. */
export type Condition =
  /** Ohne `option`: Die Entscheidung ist gefallen, egal wie. */
  | { readonly is: "decided"; readonly decision: DecisionId; readonly option?: DecisionOptionId }
  | { readonly is: "quest"; readonly quest: QuestId; readonly status: QuestStatus }
  | { readonly is: "sluiceRepaired"; readonly sluice: ObjectId }
  | { readonly is: "sluiceOpened"; readonly sluice: ObjectId }
  /** Das Becken an diesem Handrad ist ganz leer oder ganz voll. Läuft gerade Wasser, gilt keines von beiden. */
  | { readonly is: "basin"; readonly wheel: ObjectId; readonly stands: BasinLevel }
  | { readonly is: "collected"; readonly pickup: ObjectId }
  | { readonly is: "stationBuilt"; readonly station: StationId }
  | { readonly is: "voiceFound"; readonly voice: VoiceId }
  | { readonly is: "messageReceived"; readonly message: RadioMessageId }
  | { readonly is: "dialogEnded"; readonly dialog: DialogId }
  /** Der Kampf gegen diesen Boss und alles, was danach kam, ist vorbei. */
  | { readonly is: "bossSettled"; readonly boss: ObjectId }
  /** Mindestens `times` Mal sind alle in seiner Arena gefallen, und er steht noch. */
  | { readonly is: "bossUnbeaten"; readonly boss: ObjectId; readonly times: number }
  /** Zählt beim auslösenden Spieler. Gibt es keinen, genügt es, wenn irgendeiner genug davon hat. */
  | { readonly is: "hasItems"; readonly item: ItemId; readonly count: number }
  /** So viele Spieler gehören gerade dazu (`here` oder `away`). Für Texte, die zu zweit anders klingen. */
  | { readonly is: "playersAtLeast"; readonly count: number }
  | { readonly is: "not"; readonly condition: Condition }
  | { readonly is: "any"; readonly conditions: readonly Condition[] };

/**
 * Wann etwas geschieht. Mindestens eines von beiden muss dastehen.
 * - nur `when`: sobald alle Bedingungen gelten
 * - nur `on`: sobald das Ereignis eintritt
 * - beides: wenn das Ereignis eintritt und dabei alle Bedingungen gelten
 *
 * Ein verpasstes Ereignis kommt nicht wieder. Wo etwas auch früher passiert sein kann, ist `when` die sichere Wahl.
 */
export interface Cue {
  readonly on?: Trigger;
  readonly when?: readonly Condition[];
}

/** Folge. Sichtbare Änderungen in der Welt entstehen über `when` an Kartenobjekten. */
export type Effect =
  | { readonly do: "decide"; readonly decision: DecisionId; readonly option: DecisionOptionId }
  /** Geht an den auslösenden Spieler. Gibt es keinen, bekommt jeder Spieler die volle Menge. */
  | ({ readonly do: "giveItems" } & ItemStack)
  /** Nimmt vom auslösenden Spieler. Nur zusammen mit der Bedingung `hasItems` verwenden. */
  | ({ readonly do: "takeItems" } & ItemStack)
  | { readonly do: "startQuest"; readonly quest: QuestId }
  | { readonly do: "startDialog"; readonly dialog: DialogId }
  | { readonly do: "sendMessage"; readonly message: RadioMessageId };

/** Eine Entscheidung, die sich das Spiel merkt. Sie gilt für alle Spieler, fällt einmal und bleibt. */
export interface DecisionDef {
  readonly id: DecisionId;
  readonly options: readonly DecisionOptionId[];
}

/** Der Augenblick, in dem eine Entscheidung gefallen ist. Darauf kommen Gespräche, Erinnerungswand und Epiloge zurück. */
export interface DecisionMemory {
  readonly decision: DecisionId;
  readonly option: DecisionOptionId;
  readonly day: number;
  /** Damaliger Pegel, siehe `WaterState.surfaceY`. */
  readonly surfaceY: number;
  /** Wo die Figur stand, die es ausgelöst hat. `null`, wenn es ohne jemanden geschah, etwa weil es zu spät war. */
  readonly position: Vec2 | null;
  /** Wer es entschieden hat. Bei gemeinsamen Entscheidungen alle, die zugestimmt haben. */
  readonly players: readonly PlayerId[];
}

/** `missed`: Es ist zu spät dafür. Auch das ist ein Ausgang und darf Folgen haben. */
export type QuestStatus = "active" | "done" | "missed";

export interface QuestDef {
  readonly id: QuestId;
  /** Fehlt es, beginnt die Quest nur durch die Folge `startQuest`. */
  readonly start?: Cue;
  /** Mindestens einer. Sie laufen der Reihe nach, der nächste beginnt, wenn der vorige erledigt ist. */
  readonly steps: readonly QuestStep[];
  readonly onDone?: readonly Effect[];
  /** Gilt vom Start bis zum Ende der Quest. Dann ist sie verpasst, egal bei welchem Schritt. */
  readonly missed?: { readonly cue: Cue; readonly effects?: readonly Effect[] };
}

export interface QuestStep {
  readonly id: QuestStepId;
  /** Ist das `when` schon beim Beginn des Schritts erfüllt, ist er sofort erledigt. */
  readonly done: Cue;
  readonly effects?: readonly Effect[];
  /** Wohin der Kompass bei diesem Schritt zeigt. */
  readonly target?: QuestTarget;
  /** Hier hilft nur Warten. Der Kompass sagt das statt einer Richtung, auch wenn es ein `target` gibt. */
  readonly waitsFor?: QuestWait;
}

/**
 * Ziel eines Questschritts. Was die Figur noch nicht kennt oder was versteckt ist, steht immer als `area` da: die Gegend,
 * die jemand genannt hat, und nie die genaue Stelle.
 */
export type QuestTarget =
  /** Seinen Zugang kennt das Objekt selbst, siehe `MapObject.entrance`. */
  | { readonly to: "object"; readonly object: ObjectId }
  /** Rechteck ab (x,y) nach rechts unten, in Feldern der Karte. */
  | {
      readonly to: "area";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      /** Liegt die Gegend in einer Höhle: offenes Feld am Zugang. Dorthin führt der Kompass zuerst. */
      readonly entrance?: TilePos;
    };

/** Weitere Gründe kommen dazu, sobald Inhalte sie brauchen. */
export type QuestWait = Extract<Trigger, { readonly on: "hour" }>;

/** Stand einer begonnenen Quest. Gilt für alle Spieler gemeinsam. */
export interface QuestState {
  readonly quest: QuestId;
  readonly status: QuestStatus;
  /** Laufender Schritt, nach dem Ende null. */
  readonly step: QuestStepId | null;
}

export interface DialogDef {
  readonly id: DialogId;
  /** Fehlt es, beginnt das Gespräch nur durch die Folge `startDialog`. */
  readonly start?: Cue;
  /** Darf mehrmals geführt werden. Sonst genau einmal. */
  readonly repeats?: boolean;
  /** Der erste Knoten eröffnet das Gespräch. */
  readonly nodes: readonly DialogNode[];
}

/** Gesicht zum Text. Ohne Angabe schaut die Person ruhig. */
export type Mood = "laughing" | "silent";

export interface DialogNode {
  readonly id: DialogNodeId;
  /** `null` ist die erzählende Stimme, zum Beispiel beim Betrachten eines Gegenstands. */
  readonly speaker: VoiceId | null;
  readonly lines: readonly string[];
  readonly mood?: Mood;
  /** Weiter ohne Auswahl. Fehlen `next` und `choices`, endet hier das Gespräch. */
  readonly next?: DialogNodeId;
  readonly choices?: readonly DialogChoice[];
  /** Große Entscheidung: Erst wenn alle Spieler dasselbe gewählt haben, geht es weiter. Sonst wählt, wer angefangen hat. */
  readonly needsAll?: boolean;
}

export interface DialogChoice {
  readonly id: DialogChoiceId;
  readonly text: string;
  /** Nur sichtbar, solange alle Bedingungen gelten. Mindestens eine Auswahl pro Knoten kommt ohne aus. */
  readonly when?: readonly Condition[];
  readonly effects?: readonly Effect[];
  /** Fehlt es, endet das Gespräch. */
  readonly next?: DialogNodeId;
}

/** Ein laufendes Gespräch. Jeder Spieler führt höchstens eines, Mitspieler in der Nähe sehen es. */
export interface DialogState {
  readonly dialog: DialogId;
  readonly node: DialogNodeId;
  readonly startedBy: PlayerId;
  /** Bei `needsAll`: Wer bisher was gewählt hat. Bis zur Einigung änderbar. */
  readonly votes: Readonly<Record<PlayerId, DialogChoiceId>>;
}

/** Ein ausgelöster Funkspruch, der noch auf seine Zeit wartet. */
export interface PendingMessage {
  readonly message: RadioMessageId;
  /** Rechenschritt, in dem er eingeht. */
  readonly atTick: number;
}
