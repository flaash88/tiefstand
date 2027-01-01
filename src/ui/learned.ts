import type { GameEventMap, GameHandle, PlayerState, RecipeId } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, replay } from "./dom";
import { itemDef, itemName } from "./views";

/** So lange steht ein Zettel da, und je Rezept darauf etwas länger. */
const READ_MS = 2600;
const EACH_MS = 500;
/** Mehr Rezepte stehen nicht auf einem Zettel. Der Rest kommt auf den nächsten. */
const MOST = 6;

type Learned = GameEventMap["recipesLearned"];

/** Verteilt Gelerntes auf Zettel. Was auf demselben Weg kam und noch wartet, steht beisammen. */
export function queued(waiting: readonly Learned[], next: Learned): readonly Learned[] {
  const last = waiting.at(-1);
  const isSame = last?.by === next.by && last.recipes.length < MOST;
  const all = [...new Set([...(isSame ? last.recipes : []), ...next.recipes])];
  const notes = Array.from({ length: Math.ceil(all.length / MOST) }, (_, index) => ({ ...next, recipes: all.slice(index * MOST, (index + 1) * MOST) }));
  return [...(isSame ? waiting.slice(0, -1) : waiting), ...notes];
}

/** Neue Rezepte, kurz am rechten Rand, ohne anzuhalten: Bild und Name. Im Koop sehen es alle, denn das Wissen gehört allen. */
export function createLearnedNote(game: GameHandle) {
  const { content } = game;
  const row = (id: RecipeId) => {
    const item = content.recipes.find((recipe) => recipe.id === id)?.result.item;
    return item === undefined ? [] : [el("li", "", pixelArt(drawItem(itemDef(content, item)), 2), el("span", "", itemName(content, item)))];
  };
  const title = el("strong");
  const list = el("ul");
  const node = el("div", "learned hidden", title, list);
  node.setAttribute("role", "status");
  let waiting: readonly Learned[] = [];
  let until = 0;
  const stopListening = game.events.on("recipesLearned", (learned) => (waiting = queued(waiting, learned)));

  return {
    node,
    /** Im Gespräch, auf der Karte und beim Aufwachen wartet der Zettel. */
    update(player: PlayerState, isBusy: boolean) {
      const now = performance.now();
      if (now < until) return;
      const [next, ...rest] = isBusy || player.blackout || player.sleep ? [] : waiting;
      if (!next) return void node.classList.add("hidden");
      waiting = rest;
      until = now + READ_MS + EACH_MS * next.recipes.length;
      title.textContent = next.recipes.length === 1 ? texts.learned.one : texts.learned.more;
      list.replaceChildren(...next.recipes.flatMap(row));
      node.classList.remove("hidden");
      replay(node, "arrives");
    },
    destroy: stopListening,
  };
}
