import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { el, replay, sizedArt } from "./dom";
import { boostView } from "./fight";
import { drawRing, ringStep } from "./ring";
import type { Tooltip } from "./tooltip";
import { itemDef, itemName, ownPlayer } from "./views";

/** So lange blinkt der Ring, bevor es vorbei ist. */
const LAST_SECONDS = 15;
const LEFT = [243, 234, 212] as const;
const GONE = [44, 74, 84] as const;

export interface Effect {
  readonly node: HTMLElement;
  update(player: PlayerState): void;
}

/** Wie lange ein Gericht noch wirkt. In der letzten Minute steht es in Sekunden da. */
export function boostText(name: string, secondsLeft: number): string {
  const { boost, boostSeconds } = texts.hotbar.food;
  const left = secondsLeft > 60 ? boost.replace("{minutes}", String(Math.ceil(secondsLeft / 60))) : boostSeconds.replace("{seconds}", String(Math.ceil(secondsLeft)));
  return left.replace("{food}", name);
}

/** Was gerade wirkt: das Gericht in einem Ring, der abläuft. Steht neben der Schnellleiste und ist sonst nicht da. */
export function createEffect(game: GameHandle, tooltip: Tooltip): Effect {
  const { content } = game;
  const ring = el("span", "ring");
  const picture = el("span", "picture");
  const node = el("div", "effect hidden", ring, picture);
  node.setAttribute("role", "img");
  let food: ItemId | null = null;
  let step = -1;
  let left = "";
  tooltip.attach(node, () => {
    const boost = boostView(content, ownPlayer(game));
    if (!boost) return [];
    const name = itemName(content, boost.food);
    return [el("strong", "", name), el("p", "", content.texts.items[boost.food]?.description ?? ""), el("small", "", boostText(name, boost.secondsLeft))];
  });

  return {
    node,
    update(player) {
      const boost = boostView(content, player);
      node.classList.toggle("hidden", !boost);
      if (!boost) {
        if (food !== null && node.matches(":hover")) tooltip.hide();
        else if (food !== null) tooltip.refresh();
        food = null;
        return;
      }
      if (boost.food !== food) {
        food = boost.food;
        picture.replaceChildren(sizedArt(drawItem(itemDef(content, food)), "dish"));
        node.setAttribute("aria-label", itemName(content, food));
        replay(node, "begins");
      }
      // Dieselbe Zeile steht auch im Hinweis am Platz des Essens.
      const text = boostText(itemName(content, food), boost.secondsLeft);
      if (text !== left) {
        left = text;
        tooltip.refresh();
      }
      const next = ringStep(boost.secondsLeft, boost.seconds);
      node.classList.toggle("ending", boost.secondsLeft <= LAST_SECONDS);
      if (next === step) return;
      step = next;
      ring.replaceChildren(sizedArt(drawRing(step, LEFT, GONE), "circle"));
    },
  };
}
