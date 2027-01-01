/** Kampf nach SPIELBUCH.md, Abschnitt 4, 10 und 11. Längen in Feldern, Zeiten in Sekunden, Schaden in Leben. */

import type { ItemBase } from "./crafting";
import type { ItemStack } from "./inventory";
import type { Facing } from "./player";
import type { ActorId, SpeciesId } from "./actors";
import type { ItemId, ObjectId, PlayerId, Vec2 } from "./world";

// ---- Waffen, Hilfsmittel und Essen: Teile von content/gegenstaende.json ----

/** Drei Dinge trägt man: Nahkampf, Fernwaffe, Hilfsmittel. */
export type EquipmentSlot = "melee" | "ranged" | "gadget";

/**
 * Beim Drücken holt die Figur aus. Wer vor `heavy.windupSeconds` loslässt, schlägt leicht, frühestens nach `light.windupSeconds`.
 * Wer hält, schlägt schwer, sobald `heavy.windupSeconds` um ist.
 */
export interface WeaponDef extends ItemBase {
  readonly kind: "weapon";
  readonly slot: "melee" | "ranged";
  readonly light: AttackDef;
  readonly heavy: AttackDef;
}

export type AttackDef = StrikeDef | ShotDef;

interface AttackBase {
  readonly windupSeconds: number;
  readonly damage: number;
  readonly reach: number;
  /** Tempo, mit dem ein Kleiner zurückgestoßen wird, in Feldern pro Sekunde. */
  readonly knockback: number;
}

export interface StrikeDef extends AttackBase {
  readonly kind: "strike";
  /** So lange trifft er. Jeden Gegner höchstens einmal. */
  readonly activeSeconds: number;
  /** Nachschwingen. Lässt sich mit nichts abbrechen. */
  readonly recoverSeconds: number;
  /** Trifft rundherum statt nur nach vorn. */
  readonly around?: boolean;
  /** Zieht den Getroffenen heran, auch von der Decke. */
  readonly pulls?: boolean;
  /** Zählt als schwerer Treffer auf die Kruste, siehe `SpeciesDef.crustHits`. */
  readonly breaksCrust?: boolean;
  /** Wirft um und unterbricht so auch einen Angriff. */
  readonly knocksDown?: boolean;
  /** Breiter Schlag: trifft auch, wer schräg über oder unter dem Ziel ist. */
  readonly wide?: boolean;
  /**
   * Schlägt nicht von selbst zu, sondern stellt sich quer: Den ersten Angriff von vorn in `activeSeconds` fängt er ab, und nur dessen
   * Angreifer trifft er dann, wenn er in `reach` ist.
   */
  readonly counters?: CounterDef;
}

export interface CounterDef {
  /** So viel weiter fliegt ein Nasser. Fehlt es, fliegt er so weit wie jeder andere. */
  readonly wetThrowFactor?: number;
}

export interface ShotDef extends AttackBase {
  readonly kind: "shot";
  readonly speed: number;
  /** Zeit von Schuss zu Schuss. Dazwischen holt die Figur das Geschoss zurück. */
  readonly cycleSeconds: number;
  /** Näher als `within` zählt der Schaden nur mal `factor`. */
  readonly close?: { readonly within: number; readonly factor: number };
  /** So lange hängt ein Getroffener an der Leine. */
  readonly leashSeconds?: number;
}

/** Mit einer Waffe in der Hand liegt es auf der rechten Maustaste. Es ist immer nur eines ausgerüstet. Weitere Arten von `use` kommen mit Schwamm, Netz und Spritze. */
export interface GadgetDef extends ItemBase {
  readonly kind: "gadget";
  readonly use: GadgetUse;
}

export type GadgetUse = PourDef | ClampDef | WedgeDef;

/**
 * Klemmt eine Leine an einer Kante fest. Hat die Figur ein Tier am Haken, hält die Leine es, siehe `StrandedState.leash`. Sonst seilt
 * sie sich über die Kante ab, siehe `PlayerState.rope`. Bleibt immer in der Tasche.
 */
export interface ClampDef {
  readonly kind: "clamp";
  /** So lange hält sie ein Tier. */
  readonly holdSeconds: number;
  /** Höchstens so tief geht es an ihr hinunter. */
  readonly ropeLength: number;
  /** Felder pro Sekunde. */
  readonly descendSpeed: number;
}

/** Ein Keil, der einen rollenden Igel aufhält, siehe `WedgeState`. Bleibt immer in der Tasche, aufgestellt ist je Figur nur einer. */
export interface WedgeDef {
  readonly kind: "wedge";
  readonly reach: number;
  /** So lange steht man daneben, bis er wieder aufrecht ist. */
  readonly raiseSeconds: number;
}

/**
 * Schüttet einen Guss Wasser. Zielt man auf Wasser in Reichweite und ist noch Platz, füllt derselbe Druck es auf. Ist es leer,
 * genügt jedes Wasser in Reichweite.
 */
export interface PourDef {
  readonly kind: "pour";
  /** So viele Güsse fasst es. */
  readonly charges: number;
  readonly windupSeconds: number;
  readonly recoverSeconds: number;
  readonly fillSeconds: number;
  readonly reach: number;
  /** So breit wird nass, wo der Guss landet. */
  readonly width: number;
}

export interface FoodDef extends ItemBase {
  readonly kind: "food";
  /** Die Hälfte sofort, der Rest nach und nach, siehe `CombatTuning.eating`. */
  readonly heals: number;
  readonly eatSeconds: number;
  /** Fehlt es, bleibt die Wirkung des vorigen Gerichts bestehen. */
  readonly boost?: FoodBoost;
}

/** Wirkung eines Gerichts. Es gilt immer nur eine. */
export interface FoodBoost {
  readonly seconds: number;
  readonly airBonusSeconds?: number;
  readonly damageFactor?: number;
}

// ---- Gestrandete: content/gegner.json. Namen kommen, wenn man sie braucht, nach content/texte/. ----

export interface SpeciesFile {
  readonly species: readonly SpeciesDef[];
}

/**
 * Wie sich eine Art bewegt, angreift und was Nässe mit ihr macht. Das steht im Code, die Zahlen in den Inhalten.
 * - `scuttle`: läuft seitlich an und kneift. Nass wird sie langsam und sucht kurz Schutz, siehe `wetFlight`.
 * - `cling`: klebt an der Decke und spuckt im Bogen. Nass rutscht er ab und fällt.
 * - `roll`: rollt bis zur Wand und liegt danach offen. Nass kann er nicht rollen. Hat er `wetAttack`, sticht er stattdessen ringsum zu.
 */
export type SpeciesBehavior = "scuttle" | "cling" | "roll";

export interface SpeciesDef {
  readonly id: SpeciesId;
  readonly behavior: SpeciesBehavior;
  readonly width: number;
  readonly height: number;
  readonly health: number;
  /** Beim Anlaufen, in Feldern pro Sekunde. */
  readonly speed: number;
  /** Tempo in nassem Zustand, als Anteil von `speed`. Fehlt es, bleibt es gleich. */
  readonly wetSpeedFactor?: number;
  /** Auf diese Entfernung bemerkt er jemanden, wenn nichts dazwischen ist. */
  readonly sight: number;
  /** So viele schwere Treffer brechen die Kruste. Fehlt es, verkrustet diese Art nie. */
  readonly crustHits?: number;
  /** Woraus er ist. Bestimmt Splitter und den Ton eines Treffers. */
  readonly hide: "shell" | "soft";
  /**
   * Hier zählt ein Treffer als Schwachstelle: von hinten, oder solange er liegt. Umgeworfen (`down`) liegt jeder, nach dem Angriff
   * (`open`) nur, wer rollt. Wer an der Decke klebt, hängt auch dann noch dort.
   */
  readonly weakness: "back" | "down";
  readonly attack: SpeciesAttack;
  /** Was nass an `attack` anders ist. Fehlt es, greift er nass genauso an wie trocken, nur `roll` dann gar nicht. */
  readonly wetAttack?: Partial<SpeciesAttack>;
  /** So flieht `scuttle` nach dem ersten Guss. Fehlt es, flieht sie nicht. */
  readonly wetFlight?: {
    readonly seconds: number;
    /** Ist nach dieser Zeit jemand dicht hinter ihr, hört sie auf zu fliehen und kneift. */
    readonly snapAfterSeconds: number;
  };
  /** Lässt er sicher zurück, je Spieler. */
  readonly drops: readonly ItemStack[];
  /**
   * Gibt es dazu, wenn jemand seine Schwäche ausgenutzt oder ihn gerettet hat, siehe `StrandedState.isOutwitted`. Fehlt es, ist es
   * noch einmal dasselbe wie `drops`.
   */
  readonly bonus?: readonly ItemStack[];
  /** Merkmale, an denen man einzelne Tiere wiedererkennt, etwa eine Kerbe im Panzer. Jedes Tier bekommt eines, gemalt nach `StrandedLook.mark`. */
  readonly marks?: readonly string[];
}

export interface SpeciesAttack {
  readonly damage: number;
  /** So nah muss jemand sein. 0: Er trifft nur durch Berührung. */
  readonly reach: number;
  /** Mindestens 0,4: Man sieht jeden Angriff kommen. */
  readonly announceSeconds: number;
  /** Wie lange er trifft, bei `roll` höchstens. */
  readonly attackSeconds: number;
  readonly openSeconds: number;
  /** Danach so lange bis zur nächsten Ankündigung. */
  readonly pauseSeconds: number;
  /** Tempo beim Angriff: so schnell rollt der eine, so schnell fliegt die Spucke des anderen. */
  readonly speed?: number;
  readonly knockback: number;
  /** Lässt sich mit nichts abfangen, etwa der große Schlag eines Bosses. */
  readonly breaksGuard?: boolean;
}

// ---- Regeln für alle: `combat` in content/spielwerte.json ----

/** Gemütlich, Normal, Rau. Leben, Luft und Schaden stellt jeder Spieler für sich ein. */
export type Difficulty = "gentle" | "normal" | "harsh";

export interface CombatTuning {
  readonly health: number;
  /** Heilt im Hafen von selbst, Leben pro Sekunde. */
  readonly harborHealPerSecond: number;
  /** Heilt beim Ausruhen am Rastplatz, Leben pro Sekunde. */
  readonly restHealPerSecond: number;
  /** So lange ist man nach einem Treffer sicher. */
  readonly graceSeconds: number;
  readonly dodge: {
    readonly distance: number;
    /** So lange dauert der Satz, und so lange trifft einen nichts. */
    readonly seconds: number;
    /** Pause danach. */
    readonly cooldownSeconds: number;
  };
  readonly crust: {
    /** So viel Schaden kommt durch, 0 bis 1. */
    readonly damageFactor: number;
    readonly brokenSeconds: number;
    readonly wetSeconds: number;
  };
  readonly weakSpotFactor: number;
  /** Erste Verbesserung einer Waffe. Bis es sie im Spiel gibt, rechnet nur die Probe damit. */
  readonly upgradeFactor: number;
  /** Wer umgeworfen, geholt oder gehalten wurde, ist danach so lange dagegen gefeit. */
  readonly steadySeconds: number;
  /** So lange liegt ein Umgeworfener oder Heruntergeholter. */
  readonly downSeconds: number;
  /** So viele greifen eine Figur höchstens zugleich an. */
  readonly attackers: number;
  readonly returnDays: number;
  /** Umkreis, in dem niemand wiederkommt. */
  readonly quietRadius: { readonly restPlace: number; readonly upgradedRestPlace: number };
  readonly eating: {
    /** So lange dauert die Pause bis zum nächsten Bissen. */
    readonly cooldownSeconds: number;
    /** In dieser Zeit kommt die zweite Hälfte der Heilung. */
    readonly healSeconds: number;
    readonly speedFactor: number;
  };
  readonly difficulties: Readonly<Record<Difficulty, DifficultyTuning>>;
}

export interface DifficultyTuning {
  readonly damageFactor: number;
  readonly airFactor: number;
  /** Was bei einer Ohnmacht liegen bleibt: nichts, das seit dem letzten sicheren Moment Gesammelte, oder alles Material. */
  readonly loses: "nothing" | "gathered" | "materials";
}

// ---- Zustand der Figur ----

/** Was die linke Maustaste gerade tut. `tool`: abbauen, und rechts wird gebaut. Sonst schlägt links zu, und rechts ist das Hilfsmittel. */
export type Hand = "tool" | "melee" | "ranged";

/** Alles zum Kämpfen, was einem einzelnen Spieler gehört. */
export interface FighterState {
  /** Über 0 bis `maxHealth`. Während einer Ohnmacht durch Treffer 0. */
  readonly health: number;
  readonly maxHealth: number;
  readonly equipment: Readonly<Record<EquipmentSlot, ItemId | null>>;
  readonly hand: Hand;
  /** Verbleibende Güsse je Hilfsmittel. Fehlt der Eintrag, ist es leer. */
  readonly charges: Readonly<Record<ItemId, number>>;
  /** Es geht immer nur eines: zuschlagen, schütten, essen oder ausweichen. */
  readonly action: FighterAction | null;
  /** So lange trifft einen nach einem Treffer nichts. 0: Man ist verwundbar. */
  readonly graceSeconds: number;
  /** So lange geht kein Ausweichen. */
  readonly dodgeCooldownSeconds: number;
  /** So lange geht kein Bissen. */
  readonly eatCooldownSeconds: number;
  /** Heilung, die nach dem Essen noch kommt. */
  readonly healing: { readonly amount: number; readonly secondsLeft: number } | null;
  readonly boost: { readonly food: ItemId; readonly secondsLeft: number } | null;
  /** Etwas zu früh gedrückt. Es kommt, sobald es geht. */
  readonly queued?: { readonly kind: "attack" | "gadget" | "dodge"; readonly secondsLeft: number } | null;
  /** Stoß nach einem Treffer: Tempo in Feldern pro Sekunde, nach rechts positiv. So lange lenkt man nicht. */
  readonly shove?: { readonly speed: number; readonly secondsLeft: number } | null;
  readonly difficulty: Difficulty;
}

export type FighterAction = AttackAction | PourAction | FillAction | EatAction | DodgeAction;

interface FighterActionBase {
  /** Seit Beginn der `phase`, ohne `phase` seit Beginn der Handlung. */
  readonly elapsedSeconds: number;
}

/** `windup` holt aus, `strike` trifft (oder das Geschoss ist unterwegs), `recover` schwingt nach. */
export interface AttackAction extends FighterActionBase {
  readonly kind: "attack";
  readonly weapon: ItemId;
  readonly phase: "windup" | "strike" | "recover";
  /** Beim Ausholen immer false: Ob es schwer wird, entscheidet erst das Halten. */
  readonly heavy: boolean;
  /** Beim Ausholen: Die Taste ist schon wieder los, es wird also ein leichter Schlag. */
  readonly isReleased?: boolean;
  /** Richtung mit Länge 1. */
  readonly aim: Vec2;
  /** Wen dieser Schlag schon getroffen hat. */
  readonly struck: readonly ActorId[];
}

export interface PourAction extends FighterActionBase {
  readonly kind: "pour";
  readonly gadget: ItemId;
  readonly phase: "windup" | "recover";
  readonly aim: Vec2;
}

export interface FillAction extends FighterActionBase {
  readonly kind: "fill";
  readonly gadget: ItemId;
}

export interface EatAction extends FighterActionBase {
  readonly kind: "eat";
  readonly food: ItemId;
}

export interface DodgeAction extends FighterActionBase {
  readonly kind: "dodge";
  readonly direction: Facing;
}

// ---- Geschosse und Gedächtnis ----

export type ProjectileId = string;

/** Etwas, das fliegt und trifft. Wasser aus dem Eimer gehört nicht dazu, das meldet `waterPoured`. */
export type ProjectileState = HarpoonState | SpitState;
export type ProjectileKind = ProjectileState["kind"];

interface ProjectileBase {
  readonly id: ProjectileId;
  /** Mitte. */
  readonly position: Vec2;
  readonly velocity: Vec2;
  /** Zurückgelegte Strecke. */
  readonly flown: number;
}

/** Hängt an der Leine und kommt immer zurück. */
export interface HarpoonState extends ProjectileBase {
  readonly kind: "harpoon";
  readonly player: PlayerId;
  readonly weapon: ItemId;
  readonly heavy: boolean;
  readonly isReturning: boolean;
  /** Wer gerade an der Leine hängt. */
  readonly caught: ActorId | null;
  /** Seit dem Abschuss. */
  readonly outSeconds?: number;
  readonly hasHit?: boolean;
}

export interface SpitState extends ProjectileBase {
  readonly kind: "spit";
  readonly actor: ActorId;
  readonly species: SpeciesId;
}

/**
 * Was aus einem Gestrandeten der Karte geworden ist. Besiegte kommen nach `CombatTuning.returnDays` wieder. Gerettete bleiben friedlich
 * und legen nach ebenso vielen Tagen ein Stück ab, das nächste erst, wenn es jemand geholt hat.
 */
export interface EncounterState {
  readonly spawn: ObjectId;
  readonly outcome: "defeated" | "rescued";
  readonly day: number;
  /** Merkmal des Tiers, siehe `StrandedState.mark`. */
  readonly mark?: string;
  /** So viele Geschenke hat er schon hergegeben, das letzte an diesem Tag. Fehlt es, noch keines. */
  readonly gifts?: { readonly count: number; readonly day: number };
}
