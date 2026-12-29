/** Wem man gerade zusetzt und was sein Lebensbalken zeigt. Ohne Browser, damit es sich testen lässt. */
import type { ActorId, GameContent, GameEventMap, GameState, SpeciesDef, SpeciesId, StrandedState, Vec2 } from "../contracts";
import { isCrusted, speciesOf, strandedOf } from "../core/stranded";

/** So lange bleibt der Balken nach dem letzten Treffer, in Sekunden der Spielzeit. */
export const SHOWN_SECONDS = 5;
/** In dieser Zeit rinnt weg, was ein Treffer gekostet hat. */
export const DRAIN_SECONDS = 0.45;
/** So lange sieht man noch, dass er leer ist. */
export const EMPTY_SECONDS = 0.6;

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
  readonly crust: { readonly left: number; readonly total: number } | null;
  readonly secondsSinceHit: number;
}

interface Wound {
  readonly species: SpeciesId;
  readonly at: Vec2;
  readonly before: number;
  readonly hitAt: number;
  readonly isLast: boolean;
}

export interface Wounds {
  hit(event: Pick<GameEventMap["strandedHit"], "actor" | "species" | "at" | "damage" | "isLast">, seconds: number): void;
  /** Alle, über denen gerade ein Balken steht. */
  views(state: GameState, seconds: number): readonly WoundView[];
}

export function createWounds(content: GameContent): Wounds {
  const wounds = new Map<ActorId, Wound>();
  /** Zuletzt gesehenes Leben. Der Treffer selbst sagt nur, was er gekostet hat. */
  const seen = new Map<ActorId, number>();
  const viewOf = (id: ActorId, wound: Wound, def: SpeciesDef, actor: StrandedState | undefined, seconds: number): WoundView => {
    const health = actor?.health ?? 0;
    const total = def.crustHits ?? 1;
    const { x, y } = actor?.position ?? wound.at;
    return {
      id,
      at: { x, y: y - def.height },
      width: def.width,
      health,
      max: Math.max(def.health, wound.before),
      before: Math.max(health, wound.before),
      crust: actor?.crust || def.crustHits ? { left: actor && isCrusted(actor) ? Math.max(1, total - (actor.crust?.hits ?? 0)) : 0, total } : null,
      secondsSinceHit: seconds - wound.hitAt,
    };
  };

  return {
    hit({ actor: id, species, at, damage, isLast }, seconds) {
      const last = wounds.get(id);
      // Treffen mehrere kurz hintereinander, rinnt alles zusammen weg.
      const before = last && seconds - last.hitAt < DRAIN_SECONDS ? last.before : (seen.get(id) ?? damage);
      wounds.set(id, { species, at, before, hitAt: seconds, isLast });
    },
    views(state, seconds) {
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
      seen.clear();
      for (const { id, health } of actors.values()) seen.set(id, health);
      return views;
    },
  };
}
