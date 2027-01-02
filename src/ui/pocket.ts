import type { GameContent, SlotStack } from "../contracts";
import { drawItem } from "../art/icons";
import { stackLimit } from "../core/bag";
import { worthOf } from "../core/inventory";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, setText, sizedArt } from "./dom";
import { createDot } from "./dot";
import { drawSign } from "./signs";
import { isSingle, itemDef, itemName } from "./views";

const STAR = [255, 206, 112] as const;

/** Was an einem Fach außer dem Ding noch steht. */
export interface PocketMarks {
  /** Taste auf der Schnellleiste. */
  readonly number?: number | null;
  readonly isNew?: boolean;
  readonly isHeld?: boolean;
  /** Passt es zum Suchwort? `null`: Es sucht gerade niemand. */
  readonly isFound?: boolean | null;
  /** Liegt dasselbe schon in der offenen Truhe? */
  readonly isSame?: boolean;
}

export interface Pocket {
  readonly node: HTMLButtonElement;
  show(stack: SlotStack | null, marks?: PocketMarks): void;
}

/** Ein Fach. Gezeichnet ist es auf dem Tuch oder im Holz, hier liegt nur, was darin steckt. */
export function createPocket(content: GameContent, id: string): Pocket {
  const count = el("span", "count");
  const key = el("kbd", "hidden");
  const star = sizedArt(drawSign("favourites", STAR), "star-of hidden");
  const dot = createDot();
  /** Ab der zweiten Verbesserung ein Strich für jede. Die erste und das gut Gelungene sieht man am Bild. */
  const better = el("span", "better");
  const picture = el("span", "holds");
  const node = button("cell pocket", texts.pockets.empty, picture, count, better, key, star, dot.node);
  node.id = id;
  node.tabIndex = -1;
  node.setAttribute("role", "option");
  let drawn: string | null = null;
  return {
    node,
    show(stack, { number = null, isNew = false, isHeld = false, isFound = null, isSame = false } = {}) {
      const item = stack?.item ?? null;
      // Den Beschlag und das eigene Zeichen trägt das Bild selbst.
      const look = item === null ? null : `${item} ${worthOf(stack?.piece)}`;
      if (look !== drawn) {
        drawn = look;
        picture.replaceChildren(...(item === null ? [] : [sizedArt(drawItem(itemDef(content, item), stack?.piece), "picture")]));
      }
      const isOne = item === null || isSingle(content, item);
      // Eine kleine 1 sagt nichts, was das Bild nicht schon sagt.
      setText(count, stack && !isOne && stack.count > 1 ? String(stack.count) : "");
      count.classList.toggle("full", stack !== null && !isOne && stack.count >= stackLimit(content, stack.item));
      better.dataset.upgrades = String(stack?.piece?.upgrades ?? 0);
      setText(key, number === null ? "" : String(number));
      key.classList.toggle("hidden", number === null);
      star.classList.toggle("hidden", stack?.isStarred !== true);
      dot.show(isNew);
      node.classList.toggle("vacant", stack === null);
      node.classList.toggle("in-hand", isHeld);
      node.classList.toggle("same", isSame);
      node.classList.toggle("found", isFound === true);
      node.classList.toggle("unfound", isFound === false);
      const label = stack === null ? texts.pockets.empty : [itemName(content, stack.item), ...(isOne ? [] : [String(stack.count)]), ...(isNew ? [texts.desk.isNew] : [])].join(", ");
      if (node.getAttribute("aria-label") !== label) node.setAttribute("aria-label", label);
    },
  };
}
