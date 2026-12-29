import { STEP_SECONDS, type GameEventMap, type GameEventName, type ItemId } from "../../contracts";

export interface BoutResult {
  readonly bout: string;
  readonly isWon: boolean;
  /** Vom ersten Angriff, egal von wem, bis zum Ende. */
  readonly seconds: number;
  readonly hits: number;
  readonly damage: number;
  readonly rescued: number;
  readonly used: readonly { readonly item: ItemId; readonly count: number; readonly heavy: number }[];
  /** Zeit des letzten gewonnenen Kampfs in derselben Lage. */
  readonly before: number | null;
}

/** Diese Ereignisse muss er hören. */
export const HEARD = ["attackSwung", "waterPoured", "foodEaten", "strandedAnnounced", "strandedHit", "playerHurt", "strandedSettled", "playerBlackedOut"] as const satisfies readonly GameEventName[];
type Heard = (typeof HEARD)[number];

export interface BoutLog {
  begin(bout: string, actors: number): void;
  hear<K extends Heard>(name: K, payload: Readonly<GameEventMap[K]>, tick: number): void;
  /** `null`, solange der Kampf läuft. */
  readonly result: BoutResult | null;
}

/** Misst einen Kampf im Übungsraum mit. */
export function createBoutLog(): BoutLog {
  const best = new Map<string, number>();
  let bout = "";
  let left = 0;
  let startedAt: number | null = null;
  let tally = { hits: 0, damage: 0, rescued: 0 };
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
    strandedHit: () => {},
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
      tally = { hits: 0, damage: 0, rescued: 0 };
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
