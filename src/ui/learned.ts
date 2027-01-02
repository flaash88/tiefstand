import type { GameEventMap, GameHandle, ItemId, KeptItems, PlayerState, RecipeId } from "../contracts";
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

/** So lange steht da, was beim Laden in den Hafen kam. Das liest man nur einmal und soll es finden. */
const KEPT_MS = 9000;

/** Wohin es kam, in einem Satz. */
export function whereKept({ storages, drops }: Pick<KeptItems, "storages" | "drops">): string {
  const words = texts.kept;
  if (storages.length === 0) return words.ground;
  const isOne = storages.length === 1;
  if (drops.length > 0) return isOne ? words.chestAndGround : words.both;
  return isOne ? words.chest : words.chests;
}

/** So viele Dinge stehen selbst da. Bleibt nur eines übrig, steht es statt „und 1 weitere“ da. */
export const shownOf = (count: number) => (count === MOST + 1 ? count : Math.min(count, MOST));

/** Neue Rezepte, kurz am rechten Rand, ohne anzuhalten: Bild und Name. Im Koop sehen es alle, denn das Wissen gehört allen. */
export function createLearnedNote(game: GameHandle) {
  const { content } = game;
  const line = (item: ItemId, count = 1) => el("li", "", pixelArt(drawItem(itemDef(content, item)), 2), el("span", "", itemName(content, item)), count > 1 ? el("small", "", `×${count}`) : "");
  const row = (id: RecipeId) => {
    const item = content.recipes.find((recipe) => recipe.id === id)?.result.item;
    return item === undefined ? [] : [line(item)];
  };
  const title = el("strong");
  const about = el("p");
  const list = el("ul");
  const node = el("div", "learned hidden", title, about, list);
  node.setAttribute("role", "status");
  let waiting: readonly Learned[] = [];
  let until = 0;
  let kept: KeptItems | null = null;
  const stopListening = [
    game.events.on("recipesLearned", (learned) => (waiting = queued(waiting, learned))),
    // Kommt gleich nach dem Laden und nur einmal. Darum steht es vor allem anderen.
    game.events.on("itemsKept", (items) => (kept = items)),
  ];
  const show = (name: string, text: string, rows: readonly HTMLElement[], ms: number) => {
    until = performance.now() + ms;
    title.textContent = name;
    about.textContent = text;
    about.classList.toggle("hidden", text === "");
    list.replaceChildren(...rows);
    node.classList.remove("hidden");
    replay(node, "arrives");
  };

  return {
    node,
    /** Im Gespräch, auf der Karte und beim Aufwachen wartet der Zettel. */
    update(player: PlayerState, isBusy: boolean) {
      if (performance.now() < until) return;
      const isWaiting = isBusy || Boolean(player.blackout || player.sleep);
      if (kept && !isWaiting) {
        const { items } = kept;
        const shown = shownOf(items.length);
        const rows = items.slice(0, shown).map(({ item, count }) => line(item, count));
        show(texts.kept.title, whereKept(kept), items.length > shown ? [...rows, el("li", "more", texts.kept.more.replace("{count}", String(items.length - shown)))] : rows, KEPT_MS);
        kept = null;
        return;
      }
      const [next, ...rest] = isWaiting ? [] : waiting;
      if (!next) return void node.classList.add("hidden");
      waiting = rest;
      show(next.recipes.length === 1 ? texts.learned.one : texts.learned.more, "", next.recipes.flatMap(row), READ_MS + EACH_MS * next.recipes.length);
    },
    destroy: () => stopListening.forEach((stop) => stop()),
  };
}
