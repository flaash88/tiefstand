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
  /** Was gesagt wurde. Das zuletzt geführte Gespräch steht hinten. */
  readonly talks: Readonly<Record<DialogId, readonly Heard[]>>;
}

export interface Memory {
  now(): Memories;
  change(next: Partial<Memories>): void;
}

const isTexts = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string");
const isHeard = (value: unknown): value is Heard => Array.isArray(value) && typeof value[0] === "number" && isTexts(value.slice(1)) && (value.length === 2 || value.length === 3);
const isTalks = (value: unknown): value is Memories["talks"] =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((steps) => Array.isArray(steps) && steps.every(isHeard));

/** Wer zu einer Sicherung zurückkehrt, hat manches noch nicht gesagt. Was er schon angesehen hat, bleibt dagegen angesehen. */
const until = (talks: Memories["talks"], tick: number): Memories["talks"] =>
  Object.fromEntries(Object.entries(talks).flatMap(([dialog, steps]) => {
    const said = steps.filter(([at]) => at <= tick);
    return said.length > 0 ? [[dialog, said]] : [];
  }));

/** Liest, was gespeichert ist. `null`: Es gehört zu einem anderen Spiel oder ist unbrauchbar. */
export function readMemories(text: string | null, { seed, tick }: Pick<GameState, "seed" | "tick">): Memories | null {
  try {
    const saved: unknown = JSON.parse(text ?? "null");
    if (typeof saved !== "object" || saved === null) return null;
    const { seed: from, owned, items, recipes, pinned, talks } = saved as Partial<Record<keyof Memories | "seed", unknown>>;
    if (from !== seed || !isTexts(owned) || !isTexts(items) || !isTexts(recipes) || !isTalks(talks)) return null;
    return { owned, items, recipes, pinned: typeof pinned === "string" ? pinned : null, talks: until(talks, tick) };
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
  let now = readMemories(saved, { seed, tick }) ?? first();
  const change = (next: Partial<Memories>) => {
    now = { ...now, ...next };
    try {
      storage()?.setItem(key, JSON.stringify({ seed, ...now }));
    } catch {}
  };
  // Gleich festhalten, womit es beginnt. Sonst gälte nach dem Neuladen als neu, was man inzwischen verbraucht hat.
  change({});
  return { now: () => now, change };
}
