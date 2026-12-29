import type { Facing } from "./player";
import type { PlayerId, Vec2, VoiceId } from "./world";

export type ActorId = string;
/** Art eines Gestrandeten. Zahlen und Verhalten stehen in den Inhalten, sobald der Kampf kommt. */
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
  /** Hierher kehrt es zurück, und hier kommt es wieder. */
  readonly home: Vec2;
  readonly health: number;
  /** So lange ist es noch nass. 0: trocken. Jede Berührung mit Schwall, Becken oder Meer beginnt die Zeit von vorn. */
  readonly wetSeconds: number;
  /** `null`: Diese Art verkrustet nie. Ob die Kruste gerade schützt, sagt `isCrusted` in src/core. */
  readonly crust: Crust | null;
  readonly action: ActorAction;
}

export interface Crust {
  /** Schwere Treffer, seit sie zuletzt ganz war. */
  readonly hits: number;
  /** So lange bleibt sie noch aufgebrochen. 0: nicht aufgebrochen. */
  readonly brokenSeconds: number;
}

/**
 * Was ein Gestrandeter gerade tut. Ein Angriff läuft immer in dieser Reihenfolge: `announce` sieht man kommen, `attack` trifft,
 * in `open` ist er verwundbar, danach wieder `idle`.
 */
export interface ActorAction {
  readonly phase: "idle" | "announce" | "attack" | "open";
  readonly elapsedSeconds: number;
  /** Auf wen er es abgesehen hat. */
  readonly target: PlayerId | null;
}

/** Jemand, der im Hafen lebt oder zu Gast ist. Name und Texte hängen an der Stimme. */
export interface ResidentState extends ActorBase {
  readonly kind: "resident";
  readonly voice: VoiceId;
}
