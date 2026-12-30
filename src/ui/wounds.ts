/** Wem man gerade zusetzt und was sein Lebensbalken zeigt. Ohne Browser, damit es sich testen lässt. */
import type { ActorId, GameContent, GameEventMap, GameState, SpeciesDef, SpeciesId, StrandedState, Vec2 } from "../contracts";
import { isCrusted, speciesOf, strandedOf } from "../core/stranded";

/** So lange bleibt der Balken nach dem letzten Treffer, in Sekunden der Spielzeit. */
export const SHOWN_SECONDS = 5;
/** In dieser Zeit rinnt weg, was ein Treffer gekostet hat. Vorher steht es einen Augenblick hell da. */
export const DRAIN_SECONDS = 0.45;
const HOLD_SECONDS = 0.12;
/** So lange sieht man noch, dass er leer ist. */
export const EMPTY_SECONDS = 0.6;

/** So lange sieht man der Kruste an, was eben mit ihr geschehen ist. */
export const CRUST_SECONDS = 0.8;

/** Wie weit es schon weggeronnen ist, von 0 bis 1. */
export const drainedAt = (secondsSinceHit: number) => Math.min(1, Math.max(0, (secondsSinceHit - HOLD_SECONDS) / (DRAIN_SECONDS - HOLD_SECONDS)));
/** Bis hierher reicht der helle Teil gerade. */
export const trailOf = ({ health, before, secondsSinceHit }: Pick<WoundView, "health" | "before" | "secondsSinceHit">) =>
  Math.max(health, before - (before - health) * drainedAt(secondsSinceHit));

/** Was eben mit der Kruste geschehen ist und wie lange es her ist. */
export interface CrustChange {
  readonly kind: GameEventMap["crustChanged"]["change"];
  readonly seconds: number;
}

export interface WoundView {
  readonly id: ActorId;
  /** Mitte über dem Kopf, in Feldern. */
  readonly at: Vec2;
  /** Breite des Gegners, in Feldern. */
  readonly width: number;
  readonly health: number;
  readonly max: number;
  /** So viel Leben war es vor dem letzten Treffer. */
  readonly before: number;
  /** `left`: So viele schwere Treffer hält die Kruste noch. 0: Sie schützt gerade nicht. */
  readonly crust: { readonly left: number; readonly total: number; readonly change: CrustChange | null } | null;
  readonly secondsSinceHit: number;
}

interface Wound {
  readonly species: SpeciesId;
  readonly at: Vec2;
  readonly before: number;
  readonly max: number;
  readonly hitAt: number;
  readonly isLast: boolean;
}

export interface Wounds {
  hit(event: Pick<GameEventMap["strandedHit"], "actor" | "species" | "at" | "damage" | "isLast" | "crusted">, seconds: number): void;
  crustChanged(event: Pick<GameEventMap["crustChanged"], "actor" | "change">, seconds: number): void;
  /** Alle, über denen gerade ein Balken steht. */
  views(state: GameState, seconds: number): readonly WoundView[];
}

export function createWounds(content: GameContent): Wounds {
  const wounds = new Map<ActorId, Wound>();
  /** Zuletzt gesehenes Leben und das meiste, das er je hatte. Der Treffer selbst sagt nur, was er gekostet hat. */
  const seen = new Map<ActorId, { readonly health: number; readonly max: number }>();
  const changes = new Map<ActorId, { readonly kind: CrustChange["kind"]; readonly at: number }>();
  const changeOf = (id: ActorId, seconds: number): CrustChange | null => {
    const last = changes.get(id);
    const since = last ? seconds - last.at : CRUST_SECONDS;
    return last && since >= 0 && since < CRUST_SECONDS ? { kind: last.kind, seconds: since } : null;
  };
  const viewOf = (id: ActorId, wound: Wound, def: SpeciesDef, actor: StrandedState | undefined, seconds: number): WoundView => {
    const health = actor?.health ?? 0;
    const total = def.crustHits ?? 1;
    const { x, y } = actor?.position ?? wound.at;
    return {
      id,
      at: { x, y: y - def.height },
      width: def.width,
      health,
      max: Math.max(def.health, wound.max),
      before: Math.max(health, wound.before),
      crust:
        actor?.crust || def.crustHits
          ? { left: actor && isCrusted(actor) ? Math.max(1, total - (actor.crust?.hits ?? 0)) : 0, total, change: changeOf(id, seconds) }
          : null,
      secondsSinceHit: seconds - wound.hitAt,
    };
  };

  return {
    hit({ actor: id, species, at, damage, isLast, crusted }, seconds) {
      const last = wounds.get(id);
      const { health, max } = seen.get(id) ?? { health: damage, max: damage };
      // Rinnt vom letzten Treffer noch etwas weg, geht es von dort weiter.
      const before = last ? trailOf({ health, before: last.before, secondsSinceHit: seconds - last.hitAt }) : health;
      wounds.set(id, { species, at, before, max, hitAt: seconds, isLast });
      // Stirbt es unter der ganzen Kruste, meldet niemand mehr, dass sie bricht. Zu sehen sein soll es trotzdem.
      if (isLast && crusted) changes.set(id, { kind: "broken", at: seconds });
    },
    crustChanged({ actor, change }, seconds) {
      changes.set(actor, { kind: change, at: seconds });
    },
    views(state, seconds) {
      for (const [id, { at }] of changes) if (seconds < at || seconds - at >= CRUST_SECONDS) changes.delete(id);
      const actors = new Map(strandedOf(state).map((actor) => [actor.id, actor]));
      const views: WoundView[] = [];
      for (const [id, wound] of wounds) {
        const actor = actors.get(id);
        const def = speciesOf(content, wound);
        const since = seconds - wound.hitAt;
        const isOver = since < 0 || (actor ? actor.isRescued || since >= SHOWN_SECONDS : !wound.isLast || since >= EMPTY_SECONDS);
        if (!def || isOver) wounds.delete(id);
        else views.push(viewOf(id, wound, def, actor, seconds));
      }
      for (const id of seen.keys()) if (!actors.has(id)) seen.delete(id);
      for (const { id, health } of actors.values()) seen.set(id, { health, max: Math.max(health, seen.get(id)?.max ?? 0) });
      return views;
    },
  };
}
