import type { DialogChoiceId, DialogId, DialogNodeId, GameState, ItemId, RecipeId } from "../contracts";
import type { SaveSlotId } from "../contracts/modules";

const KEY = "tiefstand.gemerkt";

/** Eine Stelle in einem Gespräch und, wenn es dort etwas zu wählen gab, die Antwort. `tick`: wann das war. */
export type Heard = readonly [tick: number, node: DialogNodeId, choice?: DialogChoiceId];

/** Was sich die Oberfläche zu einem Spielstand merkt. Für die Spiellogik ist nichts davon wichtig. */
export interface Memories {
  /** Alles, was man je in der Tasche hatte. */
  readonly owned: readonly ItemId[];
  /** Dinge und Rezepte, die man schon angesehen hat. */
  readonly items: readonly ItemId[];
  readonly recipes: readonly RecipeId[];
  readonly pinned: RecipeId | null;
  readonly talks: Readonly<Record<DialogId, readonly Heard[]>>;
  /** Wo man etwas zuletzt gefunden hat. */
  readonly found: Readonly<Record<ItemId, readonly [x: number, y: number]>>;
}

export interface Memory {
  now(): Memories;
  change(next: Partial<Memories>): void;
  /** Der Spielstand ist gerade mit diesem Rechenschritt gespeichert worden. */
  saved(tick: number): void;
}

const isTexts = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string");
const isHeard = (value: unknown): value is Heard => Array.isArray(value) && typeof value[0] === "number" && isTexts(value.slice(1)) && (value.length === 2 || value.length === 3);
const isTalks = (value: unknown): value is Memories["talks"] =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((steps) => Array.isArray(steps) && steps.every(isHeard));

/** Fehlt es oder ist etwas darin kaputt, zählt nur, was stimmt. Vor M22 gab es das noch nicht. */
const spotsIn = (value: unknown): Memories["found"] =>
  Object.fromEntries(Object.entries(typeof value === "object" && value !== null ? value : {}).filter((entry): entry is [ItemId, [number, number]] => Array.isArray(entry[1]) && entry[1].length === 2 && entry[1].every(Number.isFinite)));

/** Was gespeichert liegt: das Gedächtnis und wohin es gehört. */
interface Stored extends Memories {
  readonly seed: number;
  /** Rechenschritt des Stands, zu dem es zuletzt gespeichert wurde. */
  readonly at: number;
  /** Bis hierher ist der Verlauf sicher. Fehlt es, ist noch nie jemand zu einer Sicherung zurückgekehrt. */
  readonly sure?: number;
}

/** Liest, was gespeichert ist. `null`: Es gehört zu einem anderen Spiel oder ist unbrauchbar. */
export function readMemories(text: string | null, { seed, tick }: Pick<GameState, "seed" | "tick">): Stored | null {
  try {
    const saved: unknown = JSON.parse(text ?? "null");
    if (typeof saved !== "object" || saved === null) return null;
    const { seed: from, at, sure, owned, items, recipes, pinned, talks, found } = saved as Partial<Record<keyof Stored, unknown>>;
    if (from !== seed || typeof at !== "number" || !isTexts(owned) || !isTexts(items) || !isTexts(recipes) || !isTalks(talks)) return null;
    const known = { seed, at: tick, owned, items, recipes, pinned: typeof pinned === "string" ? pinned : null, found: spotsIn(found) };
    const steps = Object.values(talks).flat();
    // Was nach dem letzten Speichern gesagt wurde, gibt es in diesem Stand nicht, auch wenn sonst alles zusammenpasst.
    const isSameRun = at === tick && steps.every(([when]) => when <= tick);
    // Bei einem anderen Stand derselben Welt, etwa einer Sicherung, ist nur sicher, was vor der frühesten Abzweigung liegt.
    const forked = Math.min(typeof sure === "number" ? sure : Infinity, isSameRun ? Infinity : Math.min(at, tick));
    const limit = at === tick ? tick : forked;
    const said = Object.entries(talks).flatMap(([dialog, heard]) => {
      const kept = heard.filter(([when]) => when <= limit);
      return kept.length > 0 ? [[dialog, kept] as const] : [];
    });
    // Was man schon angesehen hat, bleibt dagegen angesehen.
    return { ...known, talks: Object.fromEntries(said), ...(forked < Infinity ? { sure: forked } : {}) };
  } catch {
    return null;
  }
}

/**
 * Liegt neben dem Spielstand, je Platz einer. Der Startwert der Welt sagt, ob beides noch zusammengehört: Wer neu anfängt oder
 * eine fremde Datei öffnet, beginnt auch hier von vorn. `first`: womit ein Spiel ohne Gedächtnis beginnt. `storage`: `null` auf
 * Testkarte und im Übungsraum. Die teilen sich Karte oder Platz mit dem echten Spiel und dürfen dort nichts überschreiben.
 */
export function createMemory(
  { mapId, seed, tick }: Pick<GameState, "mapId" | "seed" | "tick">,
  slot: SaveSlotId | undefined,
  first: () => Memories,
  storage: () => Pick<Storage, "getItem" | "setItem"> | null = () => localStorage,
): Memory {
  const key = `${KEY}.${mapId}.${slot ?? 0}`;
  let saved: string | null = null;
  try {
    saved = storage()?.getItem(key) ?? null;
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
  let now: Stored = readMemories(saved, { seed, tick }) ?? { seed, at: tick, ...first() };
  const change = (next: Partial<Stored>) => {
    now = { ...now, ...next };
    try {
      storage()?.setItem(key, JSON.stringify(now));
    } catch {}
  };
  // Gleich festhalten, womit es beginnt. Sonst gälte nach dem Neuladen als neu, was man inzwischen verbraucht hat.
  change({});
  return { now: () => now, change, saved: (at) => change({ at }) };
}
