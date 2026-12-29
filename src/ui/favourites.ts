import type { RecipeId } from "../contracts";

const KEY = "tiefstand.lieblinge";

export interface Favourites {
  all(): ReadonlySet<RecipeId>;
  toggle(recipe: RecipeId): void;
}

/** Lieblinge gehören zum Gerät, nicht zum Spielstand: Wer neu anfängt, mag noch dasselbe. */
export function createFavourites(): Favourites {
  let all: ReadonlySet<RecipeId> = new Set();
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) all = new Set(saved.filter((id) => typeof id === "string"));
  } catch {
    // Ohne Speicher gelten sie bis zum Neuladen.
  }
  return {
    all: () => all,
    toggle(recipe) {
      const next = new Set(all);
      if (!next.delete(recipe)) next.add(recipe);
      all = next;
      try {
        localStorage.setItem(KEY, JSON.stringify([...all]));
      } catch {}
    },
  };
}
