/** Formate der Dateien in content/. Beschreibung mit Regeln: content/README.md. */

import type { SpeciesId } from "./actors";
import type { Area, BossArena, BossDef, BossLesson, BossSpoils } from "./boss";
import type { ClothingDef } from "./clothing";
import type { CombatTuning, FoodDef, GadgetDef, SpeciesDef, WeaponDef } from "./combat";
import type { BenchDef, FineDef, HandiworkKind, HandiworkTuning, RecipeWay, UpgradeDef } from "./crafting";
import type { ItemStack } from "./inventory";
import type { PlacedKind } from "./placed";
import type { Facing } from "./player";
import type { Condition, Cue, DecisionDef, DialogDef, QuestDef } from "./story";
import type {
  ItemId,
  MapId,
  ObjectId,
  QuestId,
  QuestStepId,
  RadioMessageId,
  RecipeId,
  StationId,
  TileId,
  TilePos,
  VoiceId,
} from "./world";

/** content/kacheln.json */
export interface TileFile {
  readonly tiles: readonly TileDef[];
}

export interface TileDef {
  readonly id: TileId;
  /** Feste Felder blockieren die Figur und, solange `holdsWater` nichts anderes sagt, auch das Wasser. Alles andere ist offen. */
  readonly solid: boolean;
  /**
   * Hält es Wasser auf? Fehlt es, gilt dasselbe wie bei `solid`. Luke, Tür und Taucherglocke lassen die Figur durch und halten
   * trotzdem dicht (`solid: false, holdsWater: true`), ein Gitter ist umgekehrt.
   */
  readonly holdsWater?: boolean;
  /**
   * Trägt die Figur nur von oben, etwa ein Steg: Von unten kommt sie hindurch, mit S und Springen fällt sie hinunter.
   * Eine einzelne Lage hält sie auch seitlich nicht auf, zwei übereinander sind eine Wand.
   * Für alles andere, auch für Tiere, Geschosse und Wasser, bleibt das Feld so fest, wie `solid` und `holdsWater` sagen.
   */
  readonly oneWay?: boolean;
  readonly climbable: boolean;
  /** Wächst auf dem Feld darunter: Baut es jemand ab, löst sich der Bewuchs mit, auch mehrere Felder hoch. */
  readonly growth?: boolean;
  /** Fehlt der Eintrag, ist das Feld nicht abbaubar. */
  readonly mining?: TileMining;
  /**
   * Sinkt das Meer unter dieses Feld (y < surfaceY), verwandelt es sich in diese Kachel. Gilt auch für
   * feste Felder. Ausgenommen sind Felder, die in einem Restsee nass bleiben.
   */
  readonly whenDry?: TileId;
  /** Wächst so viele Tage nach dem Abbauen wieder nach. Fehlt es, bleibt abgebaut, was abgebaut ist. */
  readonly regrowDays?: number;
  /** Steht auf dem Feld darunter: Lässt sich nur auf festem Boden setzen, und baut jemand den Boden ab, kommt es mit zurück in die Tasche. */
  readonly stands?: boolean;
  /**
   * Untere Hälfte von etwas, das zwei Felder hoch ist: Diese Kachel steht immer direkt darüber. Gesetzt, benutzt und abgebaut wird
   * beides zusammen, `mining` zählt unten. Beide Hälften haben `stands`.
   */
  readonly carries?: TileId;
  /** Mit `interact` wird daraus diese Kachel, etwa aus der geschlossenen Tür die offene. */
  readonly turnsTo?: TileId;
  /** Leuchtet warm, so viele Felder weit. Um Ecken reicht es weniger weit, durch Wände nicht. */
  readonly light?: number;
}

export interface TileMining {
  readonly seconds: number;
  /** Nötige `miningPower`. Mit bloßen Händen hat man 0. */
  readonly power: number;
  readonly drops: readonly ItemStack[];
}

/** content/gegenstaende.json. Namen und Beschreibungen stehen in content/texte/gegenstaende.json. */
export interface ItemFile {
  readonly items: readonly ItemDef[];
}

export type ItemDef = MaterialDef | ToolDef | PlaceableDef | FixtureDef | WeaponDef | GadgetDef | FoodDef | ClothingDef | BagDef;

export interface ItemBase {
  readonly id: ItemId;
  /** So viele gehen in ein Fach. Fehlt es, gilt `BagTuning.stacks`. */
  readonly stack?: number;
  /**
   * Gehört zu einer Aufgabe, einer Schleuse oder einem Boss: Es braucht keinen Platz, bleibt immer bei der Figur und lässt sich weder
   * wegwerfen noch in eine Truhe legen.
   */
  readonly isImportant?: boolean;
  /** So wird es, wenn es gut gelingt. Fehlt es, gibt es davon keine gut gelungenen Stücke. */
  readonly fine?: FineDef;
}

/** Eine größere Tasche. Wer sie craftet, trägt sie sofort statt der alten, siehe `PlayerState.bag`. Sie liegt nie in einem Fach. */
export interface BagDef extends ItemBase {
  readonly kind: "bag";
  readonly slots: number;
}

export interface MaterialDef extends ItemBase {
  readonly kind: "material";
}

/**
 * `miningPower` wirkt, sobald man es besitzt, es zählt das Beste. Was Luft gibt, wirkt am Platz für Luft, siehe `WornSlot`.
 */
export interface ToolDef extends ItemBase {
  readonly kind: "tool";
  readonly miningPower?: number;
  readonly airBonusSeconds?: number;
  /** Sitzt an dieser Waffe, sobald man beides hat, und gibt ihr etwas Neues. */
  readonly fits?: WeaponFitting;
}

export interface WeaponFitting {
  readonly weapon: ItemId;
  /** So viel weiter wirft sie, wen sie umwirft. */
  readonly throwFactor: number;
}

export interface PlaceableDef extends ItemBase {
  readonly kind: "placeable";
  readonly places: TileId;
  /** Schaut die Figur beim Setzen nach links, wird es stattdessen diese Kachel. */
  readonly mirrored?: TileId;
}

/** Ein Ding mit eigenem Zustand, das man wie ein Bauteil wählt und aufstellt, siehe `PlacedState`. */
export interface FixtureDef extends ItemBase {
  readonly kind: "fixture";
  readonly sets: PlacedKind;
  /** So lange dauert es, das Ding wieder abzubauen. Fehlt es, bleibt es stehen. Eine Truhe muss dafür leer sein. */
  readonly takeSeconds?: number;
  /** Nur bei `tiltStep`. */
  readonly tilt?: TiltDef;
  /** Nur bei `lureStone`. */
  readonly lure?: LureDef;
  /** Nur bei `station`. */
  readonly bench?: BenchDef;
}

export interface TiltDef {
  /** Länger wird er nicht. */
  readonly fields: 1 | 2 | 3;
  /** So viele Felder sinkt er je Feld Länge höchstens. */
  readonly steepness: number;
}

export interface LureDef {
  /** So schnell ist, wer ihn schiebt. */
  readonly pushSpeed: number;
  /** So weit hört man einen Aufschlag. */
  readonly hearing: number;
  /** So lange gehen Tiere dem Klang nach. */
  readonly seconds: number;
}

/** content/rezepte.json */
export interface RecipeFile {
  readonly recipes: readonly RecipeDef[];
  readonly stations?: readonly StationDef[];
  readonly upgrades?: readonly UpgradeDef[];
}

/** Werkplatz, der fest im Haus steht und den man einmal aufbaut. Werkplätze zum Hinstellen sind Gegenstände, siehe `BenchDef`. */
export interface StationDef {
  readonly id: StationId;
  readonly cost: readonly ItemStack[];
}

/** Ordnung im Craften-Fenster. `diving`: Luft und Tauchen, `building`: Bauteile. */
export type RecipeGroup = "tool" | "diving" | "weapon" | "building" | "furniture" | "food" | "clothing";

export interface RecipeDef {
  readonly id: RecipeId;
  /** Fehlt sie, folgt sie aus der Art des Ergebnisses. */
  readonly group?: RecipeGroup;
  /** `harbor`: an der Werkbank. */
  readonly station: "anywhere" | "harbor";
  /** Dazu muss dieser Werkplatz stehen. Dann ist `station` immer `harbor`. */
  readonly needs?: StationId;
  /** Nötige Stufe dieses Werkplatzes, ohne `needs` die der Werkbank. Fehlt sie, genügt jede. */
  readonly level?: number;
  /** So lernt man es. Fehlt es, kennt man es von Anfang an. */
  readonly learnedBy?: RecipeWay;
  /** Beim ersten Mal macht man es selbst. Fehlt es, geht es immer per Knopf. */
  readonly handiwork?: HandiworkKind;
  readonly cost: readonly ItemStack[];
  readonly result: ItemStack;
  /** Das kann erst jemand bauen, wenn die Gruppe es gelernt hat, siehe `isLearned` in src/core. Bis dahin zeigt es auch niemand an. */
  readonly lesson?: BossLesson;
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
    /** So lange nach der Kante zählt ein Sprung noch. */
    readonly jumpGraceSeconds: number;
    /** So lange vor der Landung zählt ein Sprung schon. */
    readonly jumpBufferSeconds: number;
    readonly gravity: number;
    readonly maxFallSpeed: number;
    /** Anteil der Schwerkraft unter Wasser, 0 bis 1. */
    readonly waterGravityFactor: number;
    /** Reichweite für Abbauen und Benutzen, ohne `buildReach` auch für Bauen. */
    readonly reach: number;
    /** Reichweite für Bauen. */
    readonly buildReach?: number;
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
  /** Fehlt es, gibt es keinen Kampf. */
  readonly combat?: CombatTuning;
  /** Fehlt es, hat alles in der Tasche Platz. */
  readonly bag?: BagTuning;
  /** Fehlt es, geht alles per Knopf. */
  readonly handiwork?: HandiworkTuning;
  /** So weit weg darf ein Werkplatz oder eine Truhe höchstens sein, um beim Craften zu zählen. */
  readonly stationReach?: number;
  readonly time: {
    /** Echte Dauer eines ganzen Spieltags. */
    readonly dayLengthSeconds: number;
    /** Uhrzeit am ersten Tag, Minuten seit Mitternacht. */
    readonly startMinuteOfDay: number;
    /** Nur am ersten Tag läuft die Uhr langsamer: bis zur Uhrzeit `until`, in Minuten seit Mitternacht, braucht sie so viele Sekunden. */
    readonly firstEvening?: { readonly until: number; readonly seconds: number };
    /** Fehlt es, kann niemand schlafen. Uhrzeiten in Minuten seit Mitternacht. */
    readonly sleep?: SleepTuning;
  };
}

export interface BagTuning {
  /** Fächer der Tasche, mit der man anfängt. Größere stehen bei den Gegenständen, siehe `BagDef`. */
  readonly slots: number;
  /** Fächer einer Truhe. */
  readonly storageSlots: number;
  /** So viele gehen je Art auf einen Stapel. Was fehlt, liegt einzeln. */
  readonly stacks: Readonly<Partial<Record<ItemDef["kind"], number>>>;
}

export interface SleepTuning {
  /** Bis dahin schläft man, wenn man bis zum Morgen schläft. */
  readonly morning: number;
  /** Kurz vor dem Pegeldienst. */
  readonly evening: number;
  /** Von `evening` bis dahin ist Pegeldienst. Wer sich dann hinlegt, ruht nur, bis er vorbei ist. */
  readonly dutyEnds: number;
  /** So lange liegt man, bevor die Zeit springt. */
  readonly fallAsleepSeconds: number;
}

/**
 * content/karten/<id>.json. Jede Datei ist ein Abschnitt und zählt ab ihrer eigenen linken oberen Ecke, auch Objekte, Zonen und
 * Wasserstände. Das Spiel bekommt daraus eine einzige Karte in den Koordinaten der Welt.
 */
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
  /** Oberkante der Salzschicht zu Beginn, in derselben Zählung wie `startSurfaceY`. Fehlt sie, gibt es keine. */
  readonly saltY?: number;
  readonly zones?: readonly MapZone[];
  /** Wo der Abschnitt in der Welt beginnt, nur nach links und oben negativ. Fehlt es, bei 0. Einmal veröffentlicht, bleibt es so. */
  readonly x?: number;
  readonly y?: number;
  /** Nur in der zusammengesetzten Karte: die Abschnitte, wie sie in ihren Dateien stehen. */
  readonly sections?: readonly MapFile[];
}

/** Rechteck ab (x,y) nach rechts unten, in dem eigene Regeln fürs Graben, Bauen und für das Wasser gelten. */
export type MapZone = CoreZone | WorkZone | BasinZone;

interface MapZoneBase extends TilePos {
  readonly id: string;
  readonly width: number;
  readonly height: number;
}

/** Fester Kern eines geschützten Orts: weder abzubauen noch zuzubauen. Beim Absenken läuft er immer leer. */
export interface CoreZone extends MapZoneBase {
  readonly kind: "core";
  /** Ausnahme für Quests: Hier bleibt beim Absenken Wasser stehen, wenn es nicht auslaufen kann. */
  readonly keepsWater?: boolean;
}

/** Schraffierte Arbeitsfläche. Von Anfang an geht hier nur, was die Aufgabe braucht. */
export interface WorkZone extends MapZoneBase {
  readonly kind: "work";
  /** Nur diese Kacheln lassen sich hier bauen und abbauen. */
  readonly tiles: readonly TileId[];
}

/** Becken, das ein Kampf oder eine Quest braucht. Ist es ausgelaufen, füllt es sich auch ohne Regen wieder. */
export interface BasinZone extends MapZoneBase {
  readonly kind: "basin";
}

interface MapObjectBase {
  readonly id: ObjectId;
  /** Offenes Feld, in dem das Objekt steht. */
  readonly x: number;
  readonly y: number;
  /** Steht es in einer Höhle: offenes Feld am Zugang. Dorthin führt der Kompass zuerst. */
  readonly entrance?: TilePos;
  /** Das Objekt ist nur da, solange alle Bedingungen gelten. So werden Folgen im Hafen sichtbar. */
  readonly when?: readonly Condition[];
}

/** Hier beginnen alle Figuren. Genau einer pro Karte, immer ohne `when`. */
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
  /** Die letzte von allen. Wo das Wasser danach steht, verrät das Spiel hier nicht. */
  readonly isLast?: boolean;
  /** Neue Oberkante der Salzschicht. Sie zieht als Erstes ab, noch bevor das Meer sinkt. Fehlt es, bleibt sie, wo sie ist. */
  readonly saltY?: number;
}

/** Fundort einer Stimme. */
export interface VoiceObject extends MapObjectBase {
  readonly kind: "voice";
  readonly voice: VoiceId;
  /** Dorthin schaut die Person, wenn niemand mit ihr redet. Fehlt es, nach rechts. */
  readonly facing?: Facing;
}

/** Einmalig aufzuheben, im Koop von einem der Spieler. */
export interface PickupObject extends MapObjectBase {
  readonly kind: "pickup";
  /** Ein Fund: Jeder Spieler bekommt ihn einmal, auch wer erst später dazukommt. Danach ist er nur für diesen Spieler weg. */
  readonly forEach?: boolean;
  readonly contents: ItemStack;
}

/** Hier strandet ein Tier, sobald das Feld trocken liegt. */
export interface StrandedObject extends MapObjectBase {
  readonly kind: "stranded";
  readonly species: SpeciesId;
}

/** Hier strandet ein Boss, sobald das Feld trocken liegt. */
export interface BossObject extends MapObjectBase, BossArena {
  readonly kind: "boss";
}

/** Hier kann man schlafen. Steht immer in einem geschlossenen Raum. */
export interface BedObject extends MapObjectBase {
  readonly kind: "bed";
}

/**
 * Handrad an einem Becken: `interact` lässt das Wasser ab und wieder ein, beliebig oft. Es kommt aus dem Meer und nur, solange das
 * noch so hoch steht wie am Anfang. Am Anfang ist das Becken voll.
 */
export interface WheelObject extends MapObjectBase {
  readonly kind: "wheel";
  /** Alles Offene in diesem Rechteck, voll bis zu seiner obersten Reihe. Rundum muss es dicht sein, auch zum Meer. */
  readonly basin: Area;
  /** So lange dauert es von voll bis leer. */
  readonly seconds: number;
}

/** Bauplan: `interact` zeichnet ihn ins Skizzenbuch, und alle lernen die Rezepte, deren `learnedBy` auf ihn zeigt. */
export interface BlueprintObject extends MapObjectBase {
  readonly kind: "blueprint";
  /** Aussehen wie bei `PropObject`. */
  readonly look: string;
}

/** Alles andere, was herumsteht: Schachbrett, Becken, Bank. Was beim Benutzen passiert, steht in Quests und Dialogen. */
export interface PropObject extends MapObjectBase {
  readonly kind: "prop";
  /** Aussehen. Den Namen vereinbaren Karte und src/art. */
  readonly look: string;
  /** Lässt sich mit `interact` benutzen. */
  readonly usable: boolean;
}

export type MapObject =
  | SpawnObject
  | HarborObject
  | RadioObject
  | SluiceObject
  | VoiceObject
  | PickupObject
  | StrandedObject
  | BossObject
  | BedObject
  | WheelObject
  | BlueprintObject
  | PropObject;
export type MapObjectKind = MapObject["kind"];

/** content/quests.json. Titel und Hinweise stehen in content/texte/quests.json. */
export interface QuestFile {
  readonly quests: readonly QuestDef[];
}

/** content/entscheidungen.json */
export interface DecisionFile {
  readonly decisions: readonly DecisionDef[];
}

/** content/texte/gegenstaende.json, ein Eintrag je Gegenstand */
export interface ItemTextFile {
  readonly items: Readonly<Record<ItemId, ItemText>>;
}

export interface ItemText {
  readonly name: string;
  readonly description: string;
}

/** content/texte/quests.json, ein Eintrag je Quest */
export interface QuestTextFile {
  readonly quests: Readonly<Record<QuestId, QuestText>>;
}

export interface QuestText {
  readonly title: string;
  /** Hinweis je Schritt. */
  readonly steps: Readonly<Record<QuestStepId, string>>;
}

/** content/texte/stimmen.json. Alle, die in Funksprüchen und Dialogen sprechen. */
export interface VoiceFile {
  readonly voices: readonly VoiceDef[];
}

export interface VoiceDef {
  readonly id: VoiceId;
  /** Anzeigename, solange man die Stimme nicht gefunden hat. */
  readonly unknownName: string;
  readonly name: string;
}

/** content/texte/dialoge.json */
export interface DialogFile {
  readonly dialogs: readonly DialogDef[];
}

/** content/texte/funk.json. Löst ein Moment mehrere Sprüche aus, kommen sie in der Reihenfolge der Datei. */
export interface RadioFile {
  readonly messages: readonly RadioMessage[];
}

export interface RadioMessage {
  readonly id: RadioMessageId;
  readonly voice: VoiceId;
  /** Fehlt es, kommt der Spruch nur durch die Folge `sendMessage`. */
  readonly start?: Cue;
  /** Kommt bei jedem Auslösen wieder, zum Beispiel jeden Abend. Sonst genau einmal. Braucht dann ein `start.on`. */
  readonly repeats?: boolean;
  /** Wartezeit nach dem Auslöser. */
  readonly delaySeconds: number;
  /** Rauschen über dem Text: 0 ist klar, 1 unverständlich. */
  readonly noise: number;
  readonly lines: readonly string[];
}

/** Alle Inhalte zusammen, wie sie das laufende Spiel bekommt. */
export interface GameContent {
  readonly tiles: readonly TileDef[];
  readonly items: readonly ItemDef[];
  readonly recipes: readonly RecipeDef[];
  readonly stations?: readonly StationDef[];
  readonly upgrades?: readonly UpgradeDef[];
  readonly species?: readonly SpeciesDef[];
  readonly bosses?: readonly BossDef[];
  readonly spoils?: readonly BossSpoils[];
  readonly tuning: TuningFile;
  readonly map: MapFile;
  readonly quests: readonly QuestDef[];
  readonly decisions: readonly DecisionDef[];
  readonly texts: {
    readonly items: ItemTextFile["items"];
    readonly quests: QuestTextFile["quests"];
    readonly voices: readonly VoiceDef[];
    readonly dialogs: readonly DialogDef[];
    readonly messages: readonly RadioMessage[];
  };
}
