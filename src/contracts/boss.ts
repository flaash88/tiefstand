/** Bosse nach SPIELBUCH.md, Abschnitt 11. Längen in Feldern, Zeiten in Sekunden, Schaden in Leben. */

import type { Crust } from "./actors";
import type { Facing } from "./player";
import type { ItemStack } from "./inventory";
import type { Effect } from "./story";
import type { DecisionId, DecisionOptionId, ItemId, ObjectId, PlayerId, TileId, TilePos, Vec2 } from "./world";

export type BossId = string;
export type BossAttackId = string;

/** Rechteck ab (x,y) nach rechts unten. */
export interface Area extends TilePos {
  readonly width: number;
  readonly height: number;
}

// ---- Teil der Karte ----

/**
 * Kampfplatz eines Bosses, Teil von `MapObject`. (x,y) ist das Feld über dem Boden, auf dem er strandet. Dieser Boden ist von
 * `floor.from` bis `floor.to` eben, weiter bewegt er sich nicht. Was man darin bauen und lösen darf, sagt wie überall eine Zone mit `kind: "work"`.
 */
export interface BossArena {
  readonly boss: BossId;
  readonly arena: Area;
  readonly floor: { readonly from: number; readonly to: number };
  /** Offenes Feld vor dem Eingang. Hier bleibt das Bündel liegen, wenn in der Arena jemand ohnmächtig wird. */
  readonly outside: TilePos;
  /** Mitte jeder Säule, in Feldern von links. Man geht an ihnen vorbei, nur der Boss stößt dagegen. */
  readonly pillars?: readonly number[];
  /** Restsee in der Arena. Bei jedem Neubeginn ist er wieder voll. Liegt er höher als der Boden, läuft er beim Öffnen über ihn: so viele Felder weit, wie Wasser darin war. */
  readonly basin?: Area;
  /** Hier entsteht nach dem Kampf, was er für den Heimweg braucht. */
  readonly building: Area;
  /** Dorthin führt man ihn heim: ein x auf seinem Boden, neben dem tieferes Wasser liegt. */
  readonly homeX: number;
  /** Solange das Meer da ist, liegt er jeden Tag an einem anderen dieser Plätze, der Reihe nach. Fehlt es, immer an (x,y). */
  readonly grazing?: readonly TilePos[];
}

// ---- content/bosse.json ----

export interface BossFile {
  readonly bosses: readonly BossDef[];
}

export interface BossDef {
  readonly id: BossId;
  /** Wie er sich bewegt und kämpft. Zu jedem Eintrag gehört eine Umsetzung in src/core. */
  readonly behavior: "limeback";
  /** Näher als so viele Felder wacht er auf. Ein Treffer weckt ihn immer. */
  readonly wakesWithin: number;
  readonly wakeSeconds: number;
  /** Nach so vielen Angriffen liegt er `openSeconds` lang offen. */
  readonly openAfterAttacks: number;
  readonly openSeconds: number;
  /** Ruhe zwischen zwei Abschnitten. */
  readonly restSeconds: number;
  /** So viel mehr Leben hat er, wenn beim ersten Treffer beide in der Arena sind. */
  readonly sharedHealthFactor: number;
  readonly attacks: Readonly<Record<BossAttackId, BossAttackDef>>;
  readonly sections: readonly BossSectionDef[];
  /** Steine, die ein Angriff mit `rocks` von der Decke löst, und Säulen, die nachfallen. */
  readonly rocks?: { readonly damage: number; readonly fallSeconds: number; readonly width: number; readonly spread: number };
  readonly fates: BossFates;
}

export interface BossSectionDef {
  readonly health: number;
  readonly width: number;
  readonly height: number;
  readonly speed: number;
  /** Nass ist er so viel langsamer. Fehlt es, bleibt er gleich schnell. */
  readonly wetSpeedFactor?: number;
  /** Nach so vielen schweren Treffern bricht die Kruste. Fehlt es, hat er in diesem Abschnitt keine. */
  readonly crustHits?: number;
  /** Nur bis zu dieser Höhe über dem Boden ist er verwundbar, darüber prallt alles ab. Fehlt es, überall. */
  readonly softHeight?: number;
  /** Zu treffen nur, wenn er offen oder benommen ist. */
  readonly isClosed?: boolean;
  /** So oft muss er gegen eine Säule prallen, bevor der Abschnitt enden kann. Jeder Aufprall gibt einen gleichen Teil seines Lebens frei. */
  readonly bumps?: number;
  readonly dazedSeconds?: number;
  /** Seine Angriffe, immer wieder in dieser Reihenfolge. */
  readonly pattern: readonly BossAttackId[];
  /** Löst alles, was jemand gebaut hat und woran er stößt. Es liegt danach wieder in der Tasche. */
  readonly shoves?: boolean;
  /** Pause nach jedem Angriff. */
  readonly pauseSeconds: number;
}

export interface BossAttackDef {
  readonly damage: number;
  readonly announceSeconds: number;
  /** So lange trifft er. Bei `speed` ist es die längste Zeit, die er unterwegs ist. */
  readonly attackSeconds: number;
  readonly recoverSeconds: number;
  readonly knockback: number;
  /** Lässt sich nicht abfangen. */
  readonly breaksGuard?: boolean;
  /** Was er trifft: von `from` bis `to` Feldern vor seiner Mitte, negativ dahinter, und bis `height` Felder über dem Boden. */
  readonly from: number;
  readonly to: number;
  readonly height: number;
  /** So schnell ist er dabei selbst unterwegs. */
  readonly speed?: number;
  /** So viele Steine fallen danach. */
  readonly rocks?: number;
}

/** Erlegen oder heimbringen. */
export type BossFate = "slay" | "release";

export interface BossFates {
  readonly decision: DecisionId;
  readonly slay: { readonly option: DecisionOptionId; readonly effects: readonly Effect[] };
  /** Für den Heimweg braucht er `count` Kacheln `tile` in `BossArena.building`. Sie bleiben bei ihm. */
  readonly release: { readonly option: DecisionOptionId; readonly effects: readonly Effect[]; readonly needs: { readonly tile: TileId; readonly count: number }; readonly walkSpeed: number };
}

// ---- Zustand ----

/**
 * `waiting`: Er liegt da und wartet, vor dem Kampf und wenn niemand in der Arena ist. `resting`: Ruhe zwischen zwei Abschnitten.
 * `yielded`: besiegt, nimmt keinen Schaden mehr, die Wahl steht aus. `leading`: folgt auf dem Heimweg. `settled`: Es ist entschieden.
 */
export type BossMode = "waiting" | "fighting" | "resting" | "yielded" | "leading" | "settled";

/** Ein Boss, sobald er gestrandet ist. Davor ist er nur zu sehen, siehe `BossFocus` und `peacefulBosses` in src/core. */
export interface BossState {
  /** Kartenobjekt, zu dem er gehört. */
  readonly id: ObjectId;
  readonly boss: BossId;
  readonly mode: BossMode;
  /** Ab 0. */
  readonly section: number;
  /** Leben im laufenden Abschnitt. */
  readonly health: number;
  /** Mitte der Unterkante. */
  readonly position: Vec2;
  readonly facing: Facing;
  /** Felder pro Sekunde zur Seite, nach rechts positiv. */
  readonly moving: number;
  readonly action: BossAction;
  /** Auf wen er es gerade abgesehen hat: alle, die in der Arena noch stehen. */
  readonly hunts: readonly PlayerId[];
  /** Angriffe in diesem Abschnitt. */
  readonly attacks: number;
  readonly pauseSeconds: number;
  readonly wetSeconds: number;
  readonly crust: Crust | null;
  /** Je Säule aus `BossArena.pillars`: Steht sie? */
  readonly pillars: readonly boolean[];
  /** Aufpraller gegen Säulen in diesem Abschnitt. */
  readonly bumps: number;
  readonly rocks: readonly FallingRock[];
  /** Hier liegt sein altes Haus, sobald er keines mehr trägt. */
  readonly wreckX?: number;
  /** Mit dem ersten Treffer steht fest, wie viel mehr Leben er in diesem Kampf hat. */
  readonly healthFactor?: number;
  /** So lange ist schon niemand mehr in der Arena. */
  readonly absentSeconds?: number;
  /** Alle in der Arena sind gefallen. `fromStart`: Der nächste Versuch beginnt wieder beim ersten Abschnitt. */
  readonly lost?: { readonly fromStart: boolean };
  /** So oft ist hier schon jemand gescheitert. */
  readonly losses: number;
  readonly hitAtTick?: number;
  /** Wer gerade was will. */
  readonly votes: Readonly<Record<PlayerId, BossFate>>;
  readonly fate?: BossFate;
}

/**
 * Ein Angriff läuft immer in dieser Reihenfolge: `announce` sieht man kommen, `attack` trifft, danach `recover` oder `open`. In `open`
 * und `dazed` zählt jeder Treffer als Schwachstelle. `wake`: Er richtet sich auf.
 */
export interface BossAction {
  readonly phase: "idle" | "wake" | "announce" | "attack" | "recover" | "open" | "dazed";
  readonly elapsedSeconds: number;
  /** Der laufende oder zuletzt geführte Angriff. */
  readonly attack?: BossAttackId;
  readonly struck?: readonly PlayerId[];
}

/** Ein Stein, der sich gelöst hat und in `secondsLeft` unten ankommt. */
export interface FallingRock {
  /** Mitte. */
  readonly x: number;
  readonly secondsLeft: number;
  /** Es ist eine neue Säule: ihr Platz in `BossArena.pillars`. */
  readonly pillar?: number;
}

/** Was die Oberfläche über den Boss in der Nähe zeigt. */
export interface BossFocus {
  readonly id: ObjectId;
  readonly boss: BossId;
  readonly mode: BossMode;
  readonly section: number;
  /** Volles Leben je Abschnitt. */
  readonly maxHealth: readonly number[];
  /** Leben im laufenden Abschnitt. */
  readonly health: number;
  readonly isCrusted: boolean;
  /** Kacheln, die für den Heimweg schon stehen, und wie viele es braucht. Nur solange die Wahl aussteht. */
  readonly house?: { readonly built: number; readonly needed: number };
  readonly votes: BossState["votes"];
  readonly losses: number;
}

// ---- Was danach bleibt ----

/** Was man lernt: von beiden Ausgängen einen, oder mit jedem. */
export interface BossLesson {
  readonly boss: BossId;
  /** Fehlt es, genügt jeder Ausgang. */
  readonly option?: DecisionOptionId;
}

/** Ein Rezept für die Werkbank, das zu einem Boss gehört. */
export interface SpoilsRecipe {
  /** Gegenstand, der dabei entsteht, und zugleich die Kennung des Rezepts. */
  readonly id: ItemId;
  readonly station: "harbor";
  readonly cost: readonly ItemStack[];
}

/** content/kalkruecken-belohnungen.json. Das Stück liegt danach auf der Karte, hier steht, was es lehrt. */
export interface BossSpoils {
  readonly boss: BossId;
  /** Waffen, deren zweite Verbesserung er lehrt. Verbessern gibt es noch nicht. */
  readonly upgrades: readonly ItemId[];
  readonly outcomes: readonly { readonly option: DecisionOptionId; readonly piece: ItemStack; readonly effect: string; readonly device: SpoilsRecipe }[];
  readonly memento: SpoilsRecipe;
  /** Was es kostet, nach der nächsten Schleuse den anderen Ausgang nachzulernen: so viele Stück Tierbeute nach Wahl. */
  readonly laterTrade: { readonly afterNextSluice: boolean; readonly anyLoot: number };
}
