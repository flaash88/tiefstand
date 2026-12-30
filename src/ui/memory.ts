import type { DialogChoiceId, DialogId, DialogNodeId, GameState, ItemId, RecipeId } from "../contracts";
import type { SaveSlotId } from "../contracts/modules";

const KEY = "tiefstand.gemerkt";

/** Eine Stelle in einem Gespräch und, wenn es dort etwas zu wählen gab, die Antwort. */
export type Heard = readonly [node: DialogNodeId, choice?: DialogChoiceId];

/** Was sich die Oberfläche zu einem Spielstand merkt. Für die Spiellogik ist nichts davon wichtig. */
export interface Memories {
  /** Alles, was man je in der Tasche hatte. */
  readonly owned: readonly ItemId[];
  /** Dinge und Rezepte, die man schon angesehen hat. */
  readonly items: readonly ItemId[];
  readonly recipes: readonly RecipeId[];
  readonly pinned: RecipeId | null;
  readonly talks: Readonly<Record<DialogId, readonly Heard[]>>;
}

export interface Memory {
  now(): Memories;
  change(next: Partial<Memories>): void;
}

const isTexts = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((entry) => typeof entry === "string");
const isHeard = (value: unknown): value is Heard => isTexts(value) && (value.length === 1 || value.length === 2);
const isTalks = (value: unknown): value is Memories["talks"] =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((steps) => Array.isArray(steps) && steps.every(isHeard));

/** Liest, was gespeichert ist. `null`: Es gehört zu einem anderen Spiel oder ist unbrauchbar. */
export function readMemories(text: string | null, seed: number): Memories | null {
  try {
    const saved: unknown = JSON.parse(text ?? "null");
    if (typeof saved !== "object" || saved === null) return null;
    const { seed: from, owned, items, recipes, pinned, talks } = saved as Partial<Record<keyof Memories | "seed", unknown>>;
    if (from !== seed || !isTexts(owned) || !isTexts(items) || !isTexts(recipes) || !isTalks(talks)) return null;
    return { owned, items, recipes, pinned: typeof pinned === "string" ? pinned : null, talks };
  } catch {
    return null;
  }
}

/**
 * Liegt neben dem Spielstand, je Platz einer. Der Startwert der Welt sagt, ob beides noch zusammengehört: Wer neu anfängt oder
 * eine fremde Datei öffnet, beginnt auch hier von vorn. `first`: womit ein Spiel ohne Gedächtnis beginnt.
 */
export function createMemory({ mapId, seed }: Pick<GameState, "mapId" | "seed">, slot: SaveSlotId | undefined, first: () => Memories): Memory {
  // Der Übungsraum nutzt denselben Platz, hat aber seine eigene Karte. Er soll hier nichts überschreiben.
  const key = `${KEY}.${mapId}.${slot ?? 0}`;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(key);
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
  let now = readMemories(saved, seed) ?? first();
  return {
    now: () => now,
    change(next) {
      now = { ...now, ...next };
      try {
        localStorage.setItem(key, JSON.stringify({ seed, ...now }));
      } catch {}
    },
  };
}
