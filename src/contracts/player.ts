import type { ActorId } from "./actors";
import type { BossFocus } from "./boss";
import type { Outfit, WornState } from "./clothing";
import type { FighterState } from "./combat";
import type { ItemDef } from "./content";
import type { CraftSkill, HandiworkState, StationInReach } from "./crafting";
import type { InputFrame } from "./input";
import type { InventoryState } from "./inventory";
import type { PlacedId, TiltStepState } from "./placed";
import type { SleepUntil } from "./time";
import type { ItemId, ObjectId, PlayerId, TileId, TilePos, Vec2 } from "./world";

/** Darauf ist der Code ausgelegt. Versprochen und getestet sind zwei. */
export const MAX_PLAYERS = 4;

export type Facing = "left" | "right";

/** So viele Plätze der Schnellleiste belegt man selbst, die Zahlen 4 bis 9. Davor liegen fest Werkzeug, Nahkampf und Fernwaffe. */
export const HOTBAR_PLACES = 6;
/** Was dort liegen darf: alles, was man in die Hand nehmen, bauen oder essen kann. */
export const HOTBAR_KINDS: readonly ItemDef["kind"][] = ["placeable", "fixture", "weapon", "gadget", "food"];

/** Was auf den eigenen Plätzen der Schnellleiste liegt. Es sind nur Verweise, die Dinge selbst bleiben in `inventory`. */
export interface HotbarState {
  /** Genau `HOTBAR_PLACES` Einträge, jedes Ding höchstens einmal. Es bleibt auch liegen, wenn gerade keines mehr da ist. */
  readonly places: readonly (ItemId | null)[];
  /** Der Spieler hat sie einmal selbst geordnet. Ab dann legt sich Neues nicht mehr von selbst dazu. */
  readonly isArranged: boolean;
}

/** Was die Figur gerade tut. Bestimmt Bewegungsregeln, Grafik und Klang. */
export type PlayerPose = "idle" | "run" | "jump" | "fall" | "climb" | "swim";

/**
 * - `here`: spielt mit.
 * - `away`: Handy gesperrt oder Verbindung weg. Die Figur steht sicher in der Welt, verbraucht keine Luft und
 *   nimmt keine Eingaben an. Entscheidungen, die alle brauchen, warten auf sie.
 * - `gone`: ausgestiegen. Die Figur ist nicht in der Welt, ihr Besitz bleibt für die Rückkehr gespeichert.
 *   Entscheidungen warten nicht auf sie.
 *
 * Allein gibt es nur `here`, dort wird stattdessen pausiert.
 */
export type PlayerPresence = "here" | "away" | "gone";

/** Die Figur liegt reglos da und nimmt nichts an, bis sie am sicheren Ort aufwacht. In dieser Zeit wird das Bild dunkel. */
export interface Blackout {
  /** Luft oder Leben war zu Ende. */
  readonly cause: "air" | "health";
  readonly elapsedSeconds: number;
  readonly durationSeconds: number;
}

/** Im Gespräch geht die Figur von selbst neben die Person und bleibt dort, bis es endet. */
export interface TalkState {
  /** Die Person als Objekt der Karte. */
  readonly with: ObjectId;
  /** Dort steht die Figur am Ende, Mitte zwischen den Füßen. */
  readonly standX: number;
}

/** Die Figur hat sich hingelegt. Liegen alle, die nicht ausgestiegen sind, lange genug, springt die Zeit. */
export interface SleepState {
  /** Bett der Karte oder Rastplatz. */
  readonly in: ObjectId | PlacedId;
  /** Ein Bett heilt ganz, am Rastplatz döst man nur, das heilt zur Hälfte. */
  readonly isBed: boolean;
  /** Fehlt es, zählt, was als Nächstes kommt, siehe `PlayerFocus.sleepsUntil`. */
  readonly until?: SleepUntil;
  readonly seconds: number;
}

/** Alles, was einem einzelnen Spieler gehört. */
export interface PlayerState {
  readonly id: PlayerId;
  readonly presence: PlayerPresence;
  /** Mitte der Unterkante der Figur (zwischen den Füßen). */
  readonly position: Vec2;
  /** Felder pro Sekunde, positiv nach rechts und unten. */
  readonly velocity: Vec2;
  readonly facing: Facing;
  readonly pose: PlayerPose;
  /** Restluft in Sekunden. An der Luft gleich `maxAirSeconds`. */
  readonly airSeconds: number;
  /** Höchster Luftvorrat, inklusive Boni aus Gegenständen. */
  readonly maxAirSeconds: number;
  readonly inventory: InventoryState;
  /** Die Tasche, die sie trägt, siehe `BagDef`. Fehlt es, ist es die vom Anfang. */
  readonly bag?: ItemId;
  /**
   * Der Teil von `inventory`, der bei einer Ohnmacht als Bündel liegen bliebe: Material, das seit dem letzten sicheren Moment
   * gefunden wurde. Fehlt in Ständen aus der Zeit davor, dann ist es nichts.
   */
  readonly gathered?: InventoryState;
  /** Fehlt oder `null`: Die Figur ist wach. */
  readonly blackout?: Blackout | null;
  /** Fehlt in Ständen aus der Zeit davor: volles Leben, nichts ausgerüstet, Werkzeug in der Hand. */
  readonly fighter?: FighterState;
  /** Fehlt es, trägt sie nichts. */
  readonly worn?: WornState;
  /** Rastplatz, an dem die Figur nach einer Ohnmacht aufwacht. Fehlt er oder steht er nicht mehr, ist es der Hafen. */
  readonly restPlace?: PlacedId | null;
  /** Ruht sich gerade an diesem Rastplatz aus und heilt. Jede Bewegung und jeder Treffer beendet es. Fehlt oder `null`: nein. */
  readonly resting?: PlacedId | null;
  /** Eben passte etwas nicht hinein. Solange bleibt `bagFull` still. */
  readonly isBagFull?: boolean;
  /** Was sie gerade mit der Hand macht. Fehlt oder `null`: nichts. */
  readonly handiwork?: HandiworkState | null;
  /** Fehlt es, hat sie noch nichts selbst gemacht, und der Schalter ist aus. */
  readonly skill?: CraftSkill;
  /** Jede Bewegung, jeder Treffer und jeder Verfolger beendet es. Fehlt oder `null`: Die Figur ist auf. */
  readonly sleep?: SleepState | null;
  /** Seilt sich gerade mit der Hangklemme ab. `at` ist die Kante, an der sie sitzt. Fehlt oder `null`: nein. */
  readonly rope?: Rope | null;
  /** Stationen ihres Wegs für „Ich stecke fest“, die jüngste zuletzt. Fehlt es, war sie noch nirgends. */
  readonly trail?: readonly Vec2[];
  /** So lange geht „Ich stecke fest“ noch nicht wieder. Fehlt es, geht es sofort. */
  readonly unstickSeconds?: number;
  /** Funde, die dieser Spieler schon hat, siehe `PickupObject.forEach`. Fehlt es, hat er noch keinen. */
  readonly finds?: readonly ObjectId[];
  /** Fehlt oder `null`: Die Figur redet mit niemandem, der in der Welt steht. */
  readonly talk?: TalkState | null;
  /** Bauteil, das `InputFrame.build` als Nächstes setzt. */
  readonly selectedPlaceable: ItemId | null;
  /** Fehlt in Ständen aus der Zeit davor: leer und noch nie geordnet. */
  readonly hotbar?: HotbarState;
  readonly control: PlayerControl;
}

/** Gedächtnis der Simulation zwischen zwei Schritten. Nur für src/core, Anzeigen nutzen `PlayerFocus`. */
export interface PlayerControl {
  /** Eingabe des letzten Schritts. Daran erkennt die Logik einen neuen Tastendruck. */
  readonly lastInput: InputFrame;
  /** Zeit seit dem letzten Bodenkontakt. Damit zählt ein Sprung kurz nach der Kante noch (ab F2). */
  readonly airborneSeconds: number;
  /** Restzeit, in der ein zu früher Sprung bei der Landung noch zählt (ab F2). */
  readonly jumpBufferSeconds: number;
  readonly mining: { readonly tile: TilePos; readonly seconds: number } | null;
  /** Zuletzt gesetztes Bauteil, solange die Taste gehalten wird. `seconds`: Zeit seither. Fehlt es, beginnt eine neue Reihe. */
  readonly building?: { readonly at: TilePos; readonly seconds: number } | null;
  /** So lange schaut die Figur noch zur Maus. Fehlt es, schaut sie dorthin, wohin sie läuft. */
  readonly lookSeconds?: number;
  /** Die Hand vom letzten Schlag: Linke und rechte Maustaste und E tun nichts, bis alle losgelassen sind. Fehlt es, gilt jede Taste. */
  readonly untilReleased?: boolean;
}

/**
 * Warum sich hier nichts bauen lässt:
 * - `tooFar`: außerhalb der Reichweite
 * - `blocked`: Fels oder Gebautes liegt dazwischen
 * - `occupied`: Dort steht oder liegt schon etwas, etwa ein Funkgerät oder ein Bündel.
 * - `someoneThere`: eine Figur, ein Tier oder der Platz, an dem man aufwacht
 * - `enemyNear`: Gleich daneben greift jemand an.
 * - `protected`: Hier wird nichts verändert, etwa am Hafen oder in der Salzschicht.
 * - `wet`: Dieses Ding braucht trockene Füße.
 * - `noSupport`: Hier hält nichts.
 */
export type BuildProblem = "tooFar" | "blocked" | "occupied" | "someoneThere" | "enemyNear" | "protected" | "wet" | "noSupport";

export interface BuiltTile extends TilePos {
  readonly tile: TileId;
}

export interface BuildPreview {
  readonly at: TilePos;
  readonly item: ItemId;
  /** `null`: Es geht. */
  readonly problem: BuildProblem | null;
  /** Diese Kacheln entstünden, `at` zuerst. Bei einem Ding mit eigenem Zustand fehlt es. */
  readonly tiles?: readonly BuiltTile[];
  /** So viele Felder breit, von `at` nach rechts. Fehlt es, eines. */
  readonly width?: number;
  /** Nur beim Steg an der Wand: So läge er. */
  readonly step?: Pick<TiltStepState, "x" | "y" | "side" | "fields">;
}

export interface Rope {
  readonly gadget: ItemId;
  readonly at: Vec2;
  /** Hier endet die Leine: Mitte der Unterkante der Figur, wenn sie ganz unten hängt oder steht. */
  readonly to: Vec2;
}

/** Was das Hilfsmittel auf der rechten Maustaste gerade täte. */
export type GadgetPreview =
  /** Die Leine reicht von der Kante `at` bis `to` hinunter. */
  | ({ readonly kind: "rope" } & Rope)
  /** Das Tier an diesem Haken ließe sich festklemmen, und zwar hier. */
  | { readonly kind: "leash"; readonly gadget: ItemId; readonly at: Vec2; readonly actor: ActorId }
  /** Hier stünde der Keil. `fallen`: Er liegt noch umgeklappt woanders und muss erst aufgerichtet werden. `null`: Es geht. */
  | { readonly kind: "wedge"; readonly gadget: ItemId; readonly at: TilePos; readonly problem: BuildProblem | "fallen" | null };

/** Je Spieler aus dem Zustand abgeleitete Angaben für die Anzeige. Werden nicht gespeichert. */
export interface PlayerFocus {
  /**
   * Feld, das Abbauen oder Bauen gerade treffen würde. Ohne `InputFrame.aim` wählt es die Logik, niemand muss genau tippen.
   * Steht dort eine Kachel, wird abgebaut, sonst gebaut.
   */
  readonly targetTile: TilePos | null;
  /** Fortschritt des laufenden Abbaus, 0 bis 1. */
  readonly miningProgress: number;
  /**
   * Was `InputFrame.build` mit dem gewählten Bauteil gerade täte. `null`: Nichts gewählt, die Hände sind nicht frei, oder dort steht schon
   * eine Kachel. Ohne freien Zielpunkt ist es das Feld, das die Figur von selbst wählt.
   */
  readonly buildPreview?: BuildPreview | null;
  /** Objekt in Reichweite, mit dem `interact` etwas auslöst. */
  readonly nearbyObject: ObjectId | null;
  /**
   * Benutzbares Objekt in Reichweite unter `InputFrame.aim`. Dann ist es auch `nearbyObject`. So weiß die Oberfläche,
   * ob ein Klick benutzen oder bauen soll.
   */
  readonly aimedObject?: ObjectId | null;
  /**
   * Bauteil in Reichweite, das `interact` umstellt, siehe `TileDef.turnsTo`: die Tür, ein Wegzeichen. Dann ist `nearbyObject` immer
   * `null`. Bei zwei Feldern Höhe ist es das untere. `isAimed`: Der Zielpunkt liegt darauf, ein Klick darf es also benutzen.
   */
  readonly nearbyTile?: (BuiltTile & { readonly isAimed: boolean }) | null;
  /**
   * Truhe in Reichweite, die `interact` öffnet. Dann sind `nearbyObject` und `nearbyTile` immer `null`. `isAimed`: Der Zielpunkt liegt
   * darauf, ein Klick darf sie also öffnen.
   */
  readonly nearbyStorage?: { readonly id: PlacedId; readonly isAimed: boolean } | null;
  /** Werkplatz in Reichweite, dessen Craften `interact` öffnet. `isAimed` wie bei `nearbyStorage`. */
  readonly nearbyStation?: { readonly id: PlacedId; readonly isAimed: boolean } | null;
  /** Alle Werkplätze, die beim Craften gerade gelten. */
  readonly stations?: readonly StationInReach[];
  /** Gekippter Steg in Reichweite, den `interact` zurückstellt. Alles andere geht vor. */
  readonly nearbyStep?: PlacedId | null;
  /** Diesen Stein schiebt die Figur gerade vor sich her. */
  readonly pushes?: PlacedId | null;
  /** Rastplatz in Reichweite, an dem `interact` ausruhen lässt. Solange `isThreatened` gilt, ist es keiner. */
  readonly nearbyRestPlace?: PlacedId | null;
  /**
   * Bis wann `interact` hier schlafen lässt: am Bett sofort, am Rastplatz, sobald man dort schon ruht. `null`: Hier geht es nicht, oder
   * es ist gerade Pegeldienst, dann legt man sich nur hin. Bis zu einer anderen Zeit geht es mit dem Befehl `sleep`.
   */
  readonly sleepsUntil?: SleepUntil | null;
  /** Ein Gestrandeter hat es auf die Figur abgesehen. Dann zeigt sich die Kerze, und Hinweise treten zurück. */
  readonly isThreatened?: boolean;
  /** Der Boss, in dessen Arena die Figur steht, bis sein Schicksal entschieden ist. Sonst `null`. */
  readonly boss?: BossFocus | null;
  /** Beim Ausholen mit Eimer oder Fernwaffe: So würde es fliegen, von der Hand bis zum Ziel. Sonst `null`. */
  readonly trajectory?: readonly Vec2[] | null;
  /** Was Hangklemme oder Prallkeil gerade täten. `null`: nichts davon in der Hand, oder hier gibt es nichts zu tun. */
  readonly gadgetPreview?: GadgetPreview | null;
  /** Was sie gerade anhat, auch im Schlaf. */
  readonly outfit?: Outfit;
  /** Steht die Figur im Hafen? Dann gehen auch Rezepte mit `station: "harbor"`. */
  readonly inHarbor: boolean;
}
