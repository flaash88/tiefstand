import type { BossFate, BossId } from "./boss";
import type { WornSlot } from "./clothing";
import type { Difficulty, Hand } from "./combat";
import type { GameContent } from "./content";
import type { GameEvents } from "./events";
import type { PlacedId, StorageColor } from "./placed";
import type { HotbarState, PlayerFocus } from "./player";
import type { MapSignKind } from "./chart";
import type { GameState } from "./save";
import type { SleepUntil } from "./time";
import type {
  DecisionOptionId,
  DialogChoiceId,
  DialogId,
  DialogNodeId,
  ItemId,
  ObjectId,
  PlayerId,
  RecipeId,
  StationId,
  TilePos,
  WorldView,
} from "./world";

/** Was Fenster und Gespräche auslösen. Laufende Bewegung kommt über `InputFrame`. */
export type GameCommand =
  | { readonly type: "craft"; readonly recipe: RecipeId }
  /** Bauteil für `InputFrame.build` wählen, `null` legt es weg. */
  | { readonly type: "selectPlaceable"; readonly item: ItemId | null }
  /** Waffe oder Hilfsmittel an seinen Platz stecken. Was dort war, bleibt in der Tasche. */
  | { readonly type: "equip"; readonly item: ItemId }
  /** Kleidung oder Tauchzeug an seinen Platz ziehen. Was dort war, bleibt in der Tasche. Geht überall und jederzeit. */
  | { readonly type: "wear"; readonly item: ItemId }
  /** Einen Platz leeren. Das Teil bleibt in der Tasche, und der Platz bleibt leer, bis man etwas anzieht oder etwas Neues dafür craftet. */
  | { readonly type: "takeOff"; readonly slot: WornSlot }
  /** Belegt die eigenen Plätze der Schnellleiste neu, immer alle auf einmal. Man darf auch hinlegen, was man noch nicht hat. */
  | { readonly type: "arrangeHotbar"; readonly hotbar: HotbarState }
  /** Geht jederzeit. Das Nachschwingen des letzten Schlags bleibt. */
  | { readonly type: "takeInHand"; readonly hand: Hand }
  | { readonly type: "eat"; readonly item: ItemId }
  /**
   * „Ich stecke fest“: ein kurzes Stück den Weg zurück, den die Figur gekommen ist. Mehrmals gedrückt geht es weiter zurück, aber
   * langsamer als zu Fuß. Material, Luft und Leben bleiben. `notReady`: gleich nach dem letzten Mal, im Gespräch oder solange `isThreatened` gilt.
   */
  | { readonly type: "unstick" }
  /**
   * Sich hinlegen und wählen, bis wann. Geht auch noch im Liegen. Braucht ein Bett in Reichweite, für `morning` genügt ein Rastplatz.
   * `notReady`: solange `isThreatened` gilt, im Gespräch, im Kampf gegen einen Boss oder während das Meer sinkt.
   */
  | { readonly type: "sleep"; readonly until: SleepUntil }
  /** Ein Zeichen auf die Karte setzen. Steht auf dem Feld schon eines, ersetzt es das. Geht auch in der Pause. */
  | { readonly type: "setMapSign"; readonly at: TilePos; readonly kind: MapSignKind; readonly text: string }
  /** Auch die Zeichen der anderen. Geht auch in der Pause. */
  | { readonly type: "removeMapSign"; readonly at: TilePos }
  | { readonly type: "setDifficulty"; readonly difficulty: Difficulty }
  /** Werkplatz im Hafen aufbauen, einmal für alle. */
  | { readonly type: "buildStation"; readonly station: StationId }
  /**
   * Etwas aus der Tasche in eine Truhe in Reichweite legen. Ist weniger da als `count`, zählt, was da ist. Werkzeug, Waffen,
   * Hilfsmittel und Kleidung bleiben in der Tasche (`notReady`).
   */
  | { readonly type: "storeItem"; readonly storage: PlacedId; readonly item: ItemId; readonly count: number }
  /** Aus einer Truhe in Reichweite nehmen. Ist weniger da als `count`, zählt, was da ist. */
  | { readonly type: "takeItem"; readonly storage: PlacedId; readonly item: ItemId; readonly count: number }
  /** „Gleiches einräumen“: alles aus der Tasche, wovon in der Truhe schon etwas liegt. */
  | { readonly type: "storeMatching"; readonly storage: PlacedId }
  /** Name und Farbe einer Truhe in Reichweite. Ein leerer Name nimmt ihr den alten. */
  | { readonly type: "labelStorage"; readonly storage: PlacedId; readonly name: string; readonly color: StorageColor }
  | { readonly type: "repairSluice"; readonly sluice: ObjectId }
  /**
   * Dem Öffnen zustimmen oder die Zustimmung zurücknehmen. Die Schleuse öffnet, sobald alle Spieler zustimmen,
   * die nicht ausgestiegen sind. Allein reicht also die eigene. Unumkehrbar, die UI fragt vorher nach.
   */
  | { readonly type: "setSluiceConsent"; readonly sluice: ObjectId; readonly consent: boolean }
  /**
   * Seine Hand auf eine der beiden Antworten legen, `null` nimmt sie zurück. Entschieden ist, sobald alle Spieler dasselbe wollen, die
   * nicht ausgestiegen sind. Heim geht es erst, wenn `BossFocus.house` fertig ist. Unumkehrbar, die UI fragt vorher nach.
   */
  | { readonly type: "chooseFate"; readonly boss: ObjectId; readonly fate: BossFate | null }
  /**
   * Nach der nächsten Schleuse am Hafen lernen, was zu einem Ausgang gehört, den die Gruppe nicht erlebt hat. Kostet einmal eine
   * Tierbeute nach Wahl, `loot`. Danach kann es jeder bauen, und jeder bekommt das Stück. `notReady`: dafür ist es noch zu früh.
   */
  | { readonly type: "learnLesson"; readonly boss: BossId; readonly option: DecisionOptionId; readonly loot: ItemId }
  /** Weiterblättern. `node` ist der gerade gezeigte Knoten, damit ein doppelter Tipp nichts überspringt. */
  | { readonly type: "advanceDialog"; readonly dialog: DialogId; readonly node: DialogNodeId }
  | {
      readonly type: "chooseInDialog";
      readonly dialog: DialogId;
      readonly node: DialogNodeId;
      readonly choice: DialogChoiceId;
    }
  | TuneRadioCommand
  /** App in den Hintergrund oder zurück. Nur im Koop, allein stattdessen `GameHandle.setPaused`. */
  | { readonly type: "setAway"; readonly away: boolean };

/**
 * Der Zeiger am Funkgerät ruht auf einer Frequenz, ganzzahlig in Kilohertz. Wer nur vorbeidreht, meldet nichts.
 * Geht nur in Reichweite des Funkgeräts. Ob dort jemand sendet, entscheiden die Inhalte über `radioTuned`.
 */
export interface TuneRadioCommand {
  readonly type: "tuneRadio";
  readonly radio: ObjectId;
  readonly frequency: number;
}

/** Befehl mit Absender. Den trägt ein, wer die Simulation betreibt, nie die Oberfläche. */
export interface PlayerCommand {
  readonly player: PlayerId;
  readonly command: GameCommand;
}

export type CommandFailure =
  | "missingItems"
  | "wrongPlace"
  | "alreadyDone"
  /** Vorbedingung fehlt, zum Beispiel Schleuse noch nicht repariert. */
  | "notReady"
  /** Abwesende Spieler können nur zurückkommen, Ohnmächtige nur aufwachen. */
  | "away"
  | "unknownId"
  /** Vor dem Öffnen einer Schleuse ließ sich der Stand nicht sichern. Sie bleibt zu, und die Zustimmung gilt nicht. */
  | "notStored"
  /** Vertrag steht, Spiellogik dafür fehlt noch. */
  | "notImplemented";

/**
 * Das laufende Spiel, wie UI, Grafik und Klang es sehen: lesen, zuhören, Befehle geben. Allein und im Koop gleich.
 * `state`, `world` und `paused` immer frisch vom Handle lesen, nicht zwischenspeichern.
 */
export interface GameHandle {
  readonly mode: "solo" | "coop";
  /** Der eigene Spieler auf diesem Gerät. Sein Zustand steht in `state.players` unter dieser ID. */
  readonly localPlayer: PlayerId;
  readonly content: GameContent;
  readonly state: GameState;
  readonly world: WorldView;
  readonly events: GameEvents;
  focusOf(player: PlayerId): PlayerFocus;
  /**
   * Befehl des eigenen Spielers. Er wirkt mit dem nächsten Rechenschritt, im Koop erst nach Antwort des Servers.
   * Das Ergebnis zeigt sich im Zustand und in Ereignissen, eine Ablehnung kommt als `commandRejected`.
   */
  dispatch(command: GameCommand): void;
  /** Im Koop immer false, dort läuft die Welt weiter. */
  readonly paused: boolean;
  /**
   * Im Koop ohne Wirkung. Während der Pause wartet auch jeder Befehl. Fenster, in denen man etwas tut
   * (Herstellen, Gespräche), pausieren deshalb nicht.
   */
  setPaused(paused: boolean): void;
}
