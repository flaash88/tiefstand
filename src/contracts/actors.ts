import type { Facing } from "./player";
import type { ItemId, ObjectId, PlayerId, Vec2, VoiceId } from "./world";

export type ActorId = string;
/** Art eines Gestrandeten. Zahlen stehen in content/gegner.json, siehe `SpeciesDef`. */
export type SpeciesId = string;

/** Alles, was sich von selbst bewegt und ein Gedächtnis hat. Tiere ohne eigenes Gedächtnis malt weiter die Grafik. */
export type ActorState = StrandedState | ResidentState;

interface ActorBase {
  readonly id: ActorId;
  /** Mitte der Unterkante, wie bei der Figur. */
  readonly position: Vec2;
  readonly velocity: Vec2;
  readonly facing: Facing;
}

/** Ein gestrandetes Tier. */
export interface StrandedState extends ActorBase {
  readonly kind: "stranded";
  readonly species: SpeciesId;
  /** Hierher kehrt es zurück, und hier kommt es wieder. Gerettet: Um diese Stelle schwimmt es. */
  readonly home: Vec2;
  readonly health: number;
  /** So lange ist es noch nass. 0: trocken. Jede Berührung mit Schwall, Becken oder Meer beginnt die Zeit von vorn. */
  readonly wetSeconds: number;
  /** `null`: Diese Art verkrustet nie. Ob die Kruste gerade schützt, sagt `isCrusted` in src/core. */
  readonly crust: Crust | null;
  readonly action: ActorAction;
  /** Kartenobjekt, aus dem es kommt. Fehlt es, war es nur einmal da. */
  readonly spawn?: ObjectId;
  /** So lange lässt es sich nicht mehr umwerfen, holen oder halten. Fehlt es: 0. */
  readonly steadySeconds?: number;
  /**
   * Jemand hat seine Schwäche ausgenutzt, dann gibt es auch `SpeciesDef.bonus`: die Krabbe im Rücken getroffen, den Seestern mit dem
   * Haken von der Decke geholt, den Igel gegen eine Wand rollen lassen.
   */
  readonly isOutwitted?: boolean;
  /** Woran man es wiedererkennt, siehe `SpeciesDef.marks`. Steht vom ersten Augenblick an fest. Fehlt es, hat seine Art keine. */
  readonly mark?: string;
  /** Es ist wieder im Wasser, bleibt friedlich und lässt sich nicht mehr treffen. */
  readonly isRescued?: boolean;
  /**
   * Rechenschritt des letzten Treffers durch einen Spieler. Die Zeit seither ist `(GameState.tick - hitAtTick) * STEP_SECONDS`.
   * Fehlt es, wurde es noch nie getroffen.
   */
  readonly hitAtTick?: number;
  /** So lange kündigt es keinen neuen Angriff an. Fehlt es: 0. */
  readonly pauseSeconds?: number;
  /** So lange kommt es schon nicht an sein Ziel heran. Fehlt es: 0. */
  readonly unreachedSeconds?: number;
  /** So lange hat es sein Ziel schon nicht mehr gesehen. Fehlt es: 0. */
  readonly unseenSeconds?: number;
  /** So lange sucht es noch Deckung. Fehlt es: 0. */
  readonly coverSeconds?: number;
  /** Rechenschritt, in dem es auf dem Weg zur Deckung zuletzt umgedreht hat. Fehlt es: noch nie. */
  readonly coverTurnedAtTick?: number;
  /** Zu dieser Seite flieht es gerade, wenn es dabei woandershin schaut. 0 oder fehlt: Es läuft, wohin es schaut. */
  readonly coverSide?: -1 | 0 | 1;
  /** Wer es zuletzt mit dem Haken herangeholt hat. So lange kann er die Leine noch festklemmen. Fehlt oder `null`: niemand. */
  readonly hooked?: { readonly player: PlayerId; readonly secondsLeft: number } | null;
  /**
   * Hängt an einer festgeklemmten Leine: Es kommt näher an `at` heran, aber nie weiter weg als `length`, und die wird mit jedem Schritt
   * zur Klemme hin kürzer. `side`: auf welcher Seite der Klemme es hing, 1 ist rechts. An ihr vorbei auf die andere Seite darf es, zurück
   * dann nur bis zu ihr. Angreifen kann es trotzdem. Fehlt oder `null`: Es ist frei.
   */
  readonly leash?: { readonly player: PlayerId; readonly gadget: ItemId; readonly at: Vec2; readonly side: -1 | 1; readonly length: number; readonly secondsLeft: number } | null;
  /** Geht einem lauten Aufschlag nach, dorthin auf seiner Höhe. Fehlt oder `null`: nichts gehört. */
  readonly lured?: { readonly x: number; readonly secondsLeft: number } | null;
  /** Hängt am Haken: Nach `waitSeconds` geht es in `seconds` Sekunden `way` Felder zur Seite, nach rechts positiv. */
  readonly pull?: { readonly waitSeconds: number; readonly seconds: number; readonly way: number } | null;
}

export interface Crust {
  /** Schwere Treffer, seit sie zuletzt ganz war. */
  readonly hits: number;
  /** So lange bleibt sie noch aufgebrochen. 0: nicht aufgebrochen. */
  readonly brokenSeconds: number;
}

/**
 * Was ein Gestrandeter gerade tut. Ein Angriff läuft immer in dieser Reihenfolge: `announce` sieht man kommen, `attack` trifft,
 * in `open` ist er verwundbar, danach wieder `idle`. `down`: umgeworfen, heruntergeholt oder an der Leine. Das unterbricht alles andere.
 */
export interface ActorAction {
  readonly phase: "idle" | "announce" | "attack" | "open" | "down";
  readonly elapsedSeconds: number;
  /** Auf wen er es abgesehen hat. */
  readonly target: PlayerId | null;
  /** Wen dieser Angriff schon getroffen hat. */
  readonly struck?: readonly PlayerId[];
  /** Nass begonnen: Bis `open` vorbei ist, gilt `SpeciesDef.wetAttack`, auch wenn er inzwischen trocknet. */
  readonly wet?: boolean;
  /** Nur in `down`: Der schwere Haken hat ihn umgeworfen. Dann zählt jeder Treffer als Schwachstelle, egal von wo. */
  readonly isExposed?: boolean;
}

/** Jemand, der im Hafen lebt oder zu Gast ist. Name und Texte hängen an der Stimme. */
export interface ResidentState extends ActorBase {
  readonly kind: "resident";
  readonly voice: VoiceId;
}
