import type { ItemStack, ItemPlace } from "./inventory";
import type { PlacedId } from "./placed";
import type { ItemId, ObjectId, RecipeId, StationId, Vec2 } from "./world";

/** Werkplätze, gelernte Rezepte, Handwerk und Aufwerten nach SPIELBUCH.md, Abschnitt 9 und 11. */

/** Die Werkbank heißt überall so, auch solange sie noch nicht in den Inhalten steht. */
export const WORKBENCH = "workbench";

/** Was jeder Gegenstand haben kann. */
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

// ---- Werkplätze zum Hinstellen: Teil von content/gegenstaende.json ----

/** Nur bei `FixtureDef` mit `sets: "station"`. Gecraftet wird er wie jedes Ding, mit einem Rezept. */
export interface BenchDef {
  readonly station: StationId;
  /** So viele Felder breit, von (x,y) nach rechts. Überall darunter muss fester Boden sein. */
  readonly width: number;
  /** Ausbau am selben Platz: zuerst der Preis für Stufe 2, dann der für Stufe 3. Leer: Es bleibt bei einer Stufe. */
  readonly upgrades: readonly { readonly cost: readonly ItemStack[] }[];
  /** Steht er im Hafen, gilt er nicht am ausgebauten Rastplatz mit, etwa die Esse. */
  readonly needsFire?: boolean;
}

/** Ein Werkplatz, an dem die Figur gerade craften kann. Stehen zwei gleiche in der Nähe, zählt der mit der höheren Stufe. */
export interface StationInReach {
  readonly station: StationId;
  /** Ab 1. */
  readonly level: number;
  /** `null`: Er steht fest im Haus oder zählt über einen ausgebauten Rastplatz mit. */
  readonly placed: PlacedId | null;
  /** Nur bei `placed: null`: der nächste dieser Art, der in Reichweite steht, aber nicht so weit ausgebaut ist. Ihn kann man hier ausbauen. */
  readonly standing?: { readonly placed: PlacedId; readonly level: number };
}

// ---- Rezepte lernen: Teil von content/rezepte.json ----

/**
 * Auf diesem Weg lernt man ein Rezept. Gelerntes steht in `ProgressState.learned`, gehört allen und geht nie verloren.
 * - `station`: sobald in der Welt zum ersten Mal der Werkplatz aus `needs` in der Stufe `level` steht, ohne `needs` die Werkbank
 * - `material`: mit dem ersten Fund dieses Stoffs
 * - `loot`: mit dem ersten Stück dieser Beute
 * - `blueprint`: `interact` am Bauplan `object` auf der Karte. `place` ist der Schlüssel für das Wort am Schattenriss („irgendwo im Wrack“)
 */
export type RecipeWay =
  | { readonly by: "station" }
  | { readonly by: "material"; readonly item: ItemId }
  | { readonly by: "loot"; readonly item: ItemId }
  | { readonly by: "blueprint"; readonly object: ObjectId; readonly place: string };

// ---- Aufwerten und gut gelungene Stücke ----

export type UpgradeId = string;

/** content/rezepte.json. Verbessert ein vorhandenes Stück, es bleibt dabei an seinem Platz. */
export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly item: ItemId;
  /** Die wievielte Verbesserung das ist. 2 geht erst nach 1. */
  readonly step: 1 | 2;
  readonly needs: StationId;
  /** Nötige Stufe des Werkplatzes. Fehlt sie, genügt jede. */
  readonly level?: number;
  readonly cost: readonly ItemStack[];
  readonly gives: PieceBonus;
  /** Fehlt es, geht es immer per Knopf. */
  readonly handiwork?: HandiworkKind;
}

/**
 * Was ein Stück mehr kann als ein gewöhnliches seiner Art. Mehr ist immer besser. Mehrere zählen zusammen. Weitere Werte kommen mit den
 * Dingen, die sie brauchen.
 */
export interface PieceBonus {
  /** Schaden mal so viel, leicht und schwer. */
  readonly damageFactor?: number;
  /** So viele Felder weiter. */
  readonly reach?: number;
  /** So viele Sekunden früher kommt der schwere Angriff. */
  readonly heavySoonerSeconds?: number;
  /** Ein Schuss fliegt mal so schnell. */
  readonly shotSpeedFactor?: number;
  /** Baut mal so schnell ab. */
  readonly miningSpeedFactor?: number;
}

/** Für jedes Ding fest vorgegeben, Zufall gibt es keinen. */
export interface FineDef {
  /** Höchstens ein Zehntel mehr. */
  readonly gives: PieceBonus;
  /** So viel kostet es, ein gewöhnliches Stück nachzubessern. */
  readonly refineCost: readonly ItemStack[];
}

// ---- Handwerk ----

/** `forge`: an der Esse. Werkbank, Nähtisch und Küche bekommen ihren eigenen Handgriff später. */
export type HandiworkKind = "forge";

/** `handiwork` in content/spielwerte.json. Zeiten in Sekunden. */
export interface HandiworkTuning {
  readonly forge: ForgeTuning;
}

export interface ForgeTuning {
  /** So lange braucht es im Feuer von kalt bis ganz heiß. */
  readonly heatSeconds: number;
  /** So lange hält die Glut von ganz heiß bis kalt. */
  readonly coolSeconds: number;
  /** Von einem richtigen Moment bis zum nächsten: So lange wandert die helle Stelle. Wer einen verpasst, wartet etwas länger auf den nächsten. */
  readonly beatSeconds: number;
  /** So weit davor und danach sitzt ein Schlag noch. */
  readonly windowSeconds: number;
  /** So viele Schläge braucht ein Stück. */
  readonly blows: number;
  /** So viele davon müssen sitzen, damit es gut gelingt. */
  readonly fineBlows: number;
}

/** Was entsteht: etwas Neues, eine Verbesserung an dem Stück bei `at` oder dasselbe Stück, diesmal gut gelungen. */
export type WorkTarget =
  | { readonly kind: "recipe"; readonly recipe: RecipeId }
  | { readonly kind: "upgrade"; readonly upgrade: UpgradeId; readonly at: ItemPlace }
  | { readonly kind: "refine"; readonly item: ItemId; readonly at: ItemPlace };

/** `good`: Er sitzt. Die anderen zählen auch, nur gelingt das Stück dann vielleicht nicht gut. */
export type BlowResult = "good" | "early" | "late";

/**
 * Die Figur steht am Werkplatz und arbeitet. Jede Bewegung, jeder Treffer und `stopWork` beenden es. Bezahlt wird erst mit dem letzten
 * Schlag, bis dahin ist alles Material noch da. Alle sehen diesen Zustand, zu zweit kann man also zuschauen.
 */
export interface HandiworkState {
  readonly kind: HandiworkKind;
  readonly work: WorkTarget;
  readonly placed: PlacedId;
  /** Hier steht die Figur dabei, auf dieser Höhe der Welt von links. Sie geht von selbst hin, erst dann wird das Eisen heiß. */
  readonly standX?: number;
  /** Hier stand sie, als sie anfing. Von dort zählen die Truhen bis zum letzten Schlag, sonst fehlte am Amboss, was eben noch da war. */
  readonly from?: Vec2;
  /**
   * `heating`: liegt im Feuer, bis es ganz heiß ist, Schläge gehen nicht. `working`: liegt auf dem Amboss und kühlt ab. Bei 0 kommt es von selbst
   * zurück ins Feuer, die Schläge bis dahin bleiben.
   */
  readonly phase: "heating" | "working";
  /** Glut, 0 ist kalt, 1 ganz heiß. */
  readonly heat: number;
  /** Zeit bis zum richtigen Moment für den nächsten Schlag. Unter 0: gerade vorbei. Beim Erhitzen `null`. */
  readonly momentInSeconds: number | null;
  /** Der erste zuerst. */
  readonly blows: readonly BlowResult[];
  /** So viele braucht es insgesamt. */
  readonly blowsNeeded: number;
}

/** Was ein Spieler mit der Hand schon kann. Gehört ihm selbst. */
export interface CraftSkill {
  /** Einmal selbst gemacht: Ab dann geht es auch per Knopf. */
  readonly made: readonly (RecipeId | UpgradeId)[];
  /** Diese Dinge gelingen ihm immer gut, auch per Knopf. */
  readonly fine: readonly ItemId[];
  /** Der Schalter „alles per Knopf“. Was noch nicht selbst gemacht ist, wird dann das gewöhnliche Stück. */
  readonly byButton: boolean;
}
