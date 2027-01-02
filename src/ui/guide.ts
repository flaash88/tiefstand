import type { GameHandle, ItemId, RecipeDef } from "../contracts";
import { isKnownRecipe, isLearned } from "../core/spoils";
import type { Compass } from "./compass";
import type { Memory } from "./memory";
import { spotText, stageText, unveil, whereText, type Unveiled } from "./origin";
import { crafterOf, itemName, ownPlayer, pricedFor } from "./views";

/** Was man über Stoffe und Rezepte schon weiß, und der Weg dorthin zurück. */
export interface Guide {
  /** Die Inhalte, wie man sie kennt, mit den eigenen Preisen. Jedes Mal dasselbe, solange sich nichts daran ändert. */
  unveiled(): Unveiled;
  /** Wo man etwas zuletzt gefunden hat, sonst das Gebiet. */
  where(item: ItemId): string;
  /** Das Rezept, aus dem es entsteht, wenn man es schon kennt und es nirgends herumliegt. */
  recipeOf(item: ItemId): RecipeDef | null;
  /** Dasselbe ohne „Zuletzt“ davor, für eine Zeile mit eigener Überschrift. */
  way(item: ItemId): string;
  /** Weiß man noch, wo man es zuletzt gefunden hat? */
  hasSpot(item: ItemId): boolean;
  isMarked(item: ItemId): boolean;
  /** Legt die Stelle auf den Kompass und nimmt sie wieder herunter. */
  toggle(item: ItemId): void;
}

export function createGuide(game: GameHandle, memory: Memory, compass: () => Compass): Guide {
  const { content } = game;
  let marked: { readonly item: ItemId; readonly mark: ReturnType<Compass["mark"]> } | null = null;
  let on: readonly unknown[] = [];
  let latest: Unveiled | null = null;

  const guide: Guide = {
    unveiled() {
      const priced = pricedFor(game);
      const player = crafterOf(game);
      const { state } = game;
      const { owned } = memory.now();
      const now = [priced, owned, player.inventory, state.progress.openedSluices, state.water.surfaceY];
      if (!latest || now.some((value, index) => value !== on[index])) {
        const unlearned = content.recipes.filter(({ id, lesson, learnedBy }) => learnedBy && !isKnownRecipe(content, state, { id, learnedBy }) && (!lesson || isLearned(content, state, lesson)));
        const next = unveil(priced, owned, player, state.progress.openedSluices.length, state.water.surfaceY, unlearned);
        // Dieselben Rezepte wie eben: Dann bleibt es auch derselbe Inhalt.
        const isSame = latest && on[0] === priced && latest.veiled.length === next.veiled.length && latest.veiled.every((recipe, index) => recipe === next.veiled[index]);
        latest = isSame && latest ? { ...next, content: latest.content, veiled: latest.veiled } : next;
      }
      on = now;
      return latest;
    },
    recipeOf: (item) => (stageText(game, item) !== null ? null : (guide.unveiled().content.recipes.find(({ result }) => result.item === item) ?? null)),
    where: (item) => whereText(game, memory.now(), guide.unveiled().isKnown(item), item, ownPlayer(game)),
    way: (item) => spotText(game, memory.now(), item, ownPlayer(game)) ?? stageText(game, item) ?? "",
    hasSpot: (item) => memory.now().found[item] !== undefined,
    isMarked: (item) => marked?.item === item && compass().mark() === marked.mark,
    toggle(item) {
      const at = memory.now().found[item];
      if (guide.isMarked(item) || !at) return compass().point(null);
      marked = { item, mark: { name: itemName(content, item), at: { x: at[0], y: at[1] } } };
      compass().point(marked.mark);
    },
  };
  return guide;
}
