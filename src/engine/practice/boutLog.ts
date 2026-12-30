import { STEP_SECONDS, type GameEventMap, type GameEventName, type ItemId } from "../../contracts";

export interface BoutResult {
  readonly bout: string;
  readonly isWon: boolean;
  /** Vom ersten Angriff, egal von wem, bis zum Ende. */
  readonly seconds: number;
  /** Eigene Treffer, auch wenn der Haken nur zieht, und Angriffe ins Leere. */
  readonly landed: number;
  readonly missed: number;
  /** Schaden an den Gegnern, solange die Kruste schützte und ohne sie. */
  readonly crustedDamage: number;
  readonly bareDamage: number;
  /** So oft und so stark wurde die Figur getroffen. */
  readonly hits: number;
  readonly damage: number;
  readonly rescued: number;
  readonly used: readonly { readonly item: ItemId; readonly count: number; readonly heavy: number }[];
  /** Zeit des letzten gewonnenen Kampfs in derselben Lage. */
  readonly before: number | null;
}

/** Diese Ereignisse muss er hören. */
export const HEARD = ["attackSwung", "attackMissed", "waterPoured", "foodEaten", "strandedAnnounced", "strandedHit", "playerHurt", "strandedSettled", "playerBlackedOut"] as const satisfies readonly GameEventName[];
type Heard = (typeof HEARD)[number];

export interface BoutLog {
  begin(bout: string, actors: number): void;
  hear<K extends Heard>(name: K, payload: Readonly<GameEventMap[K]>, tick: number): void;
  /** `null`, solange der Kampf läuft. */
  readonly result: BoutResult | null;
}

const NOTHING = { landed: 0, missed: 0, crustedDamage: 0, bareDamage: 0, hits: 0, damage: 0, rescued: 0 };

/** Misst einen Kampf im Übungsraum mit. */
export function createBoutLog(): BoutLog {
  const best = new Map<string, number>();
  let bout = "";
  let left = 0;
  let startedAt: number | null = null;
  let tally = NOTHING;
  let used = new Map<ItemId, { count: number; heavy: number }>();
  let result: BoutResult | null = null;

  const use = (item: ItemId, isHeavy = false) => {
    const { count, heavy } = used.get(item) ?? { count: 0, heavy: 0 };
    used.set(item, { count: count + 1, heavy: heavy + (isHeavy ? 1 : 0) });
  };
  const finish = (isWon: boolean, tick: number) => {
    const seconds = (tick - (startedAt ?? tick)) * STEP_SECONDS;
    result = { bout, isWon, seconds, ...tally, used: [...used].map(([item, counts]) => ({ item, ...counts })), before: best.get(bout) ?? null };
    if (isWon) best.set(bout, seconds);
  };
  const reactions: { readonly [K in Heard]: (payload: Readonly<GameEventMap[K]>, tick: number) => void } = {
    attackSwung: ({ weapon, heavy }) => use(weapon, heavy),
    waterPoured: ({ gadget }) => use(gadget),
    foodEaten: ({ food }) => use(food),
    strandedAnnounced: () => {},
    attackMissed: () => {
      tally = { ...tally, missed: tally.missed + 1 };
    },
    strandedHit({ damage: dealt, crusted }) {
      const { crustedDamage, bareDamage } = tally;
      tally = { ...tally, landed: tally.landed + 1, crustedDamage: crustedDamage + (crusted ? dealt : 0), bareDamage: bareDamage + (crusted ? 0 : dealt) };
    },
    playerHurt: ({ damage }) => {
      tally = { ...tally, hits: tally.hits + 1, damage: tally.damage + damage };
    },
    strandedSettled({ outcome }, tick) {
      left--;
      if (outcome === "rescued") tally = { ...tally, rescued: tally.rescued + 1 };
      if (left <= 0) finish(true, tick);
    },
    playerBlackedOut: (_, tick) => finish(false, tick),
  };

  return {
    begin(next, actors) {
      bout = next;
      left = actors;
      startedAt = null;
      tally = NOTHING;
      used = new Map();
      result = null;
    },
    hear(name, payload, tick) {
      if (result) return;
      if (name === "strandedAnnounced" || name === "strandedHit" || name === "playerHurt") startedAt ??= tick;
      reactions[name](payload, tick);
    },
    get result() {
      return result;
    },
  };
}
