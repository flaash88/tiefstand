import type { GameHandle, ItemId, PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import type { Benches } from "./benches";
import { el, pixelArt, replay, setVar } from "./dom";
import type { Memory } from "./memory";
import { pinnedAs } from "./improving";
import { createInTheWay } from "./place";
import { pinView } from "./recipes";
import { itemDef, itemName, ownPlayer, pricedFor } from "./views";

/** So lange steht es nach dem Craften noch da. */
const DONE_MS = 1800;

export interface Pin {
  readonly node: HTMLElement;
  update(player: PlayerState, benches: Benches): void;
  destroy(): void;
}

/** Das angeheftete Rezept, klein am rechten Rand unter dem Material: was noch fehlt, und wenn nichts mehr fehlt, wo es weitergeht. */
export function createPin(game: GameHandle, memory: Memory, chipsBottom: () => number, locate?: LocateWorld): Pin {
  const { content } = game;
  const words = texts.pin;
  const node = el("div", "pinned hidden");
  node.setAttribute("role", "status");
  const isInTheWay = createInTheWay(game, locate);
  let shown = "";
  /** Bis dahin steht „Fertig“ da, auch wenn schon nichts mehr angeheftet ist. */
  let doneUntil = 0;
  /** Fertig, aber das Fenster zum Craften liegt noch darüber. Die Zeit läuft erst, wenn man es sieht. */
  let isWaiting = false;

  const icon = (item: string, scale: number) => pixelArt(drawItem(itemDef(content, item)), scale);
  const head = (item: ItemId, isImproved = false) => {
    const name = itemName(content, item);
    return el("div", "head", icon(item, 2), el("strong", "", isImproved ? words.improve.replace("{item}", name) : name));
  };

  const finished = (player: string, id: string | undefined, item: ItemId) => {
    if (player !== game.localPlayer || id !== memory.now().pinned) return;
    memory.change({ pinned: null });
    isWaiting = true;
    shown = "";
    node.replaceChildren(head(item), el("p", "", words.done));
    node.classList.remove("hidden", "done");
  };
  const stops = [
    game.events.on("itemCrafted", ({ player, recipe, result }) => finished(player, recipe, result.item)),
    game.events.on("itemUpgraded", ({ player, item, upgrades }) => finished(player, content.upgrades?.find((upgrade) => upgrade.item === item && upgrade.step === upgrades)?.id, item)),
  ];

  return {
    node,
    update(player, benches) {
      const { pinned } = memory.now();
      const recipe = pinnedAs(pricedFor(game), game.state, ownPlayer(game), pinned);
      const view = recipe ? pinView(content, recipe, player, benches) : null;
      if (!recipe || !view) {
        // Gefunden statt gecraftet, oder ein Rezept, das es nicht mehr gibt.
        if (pinned !== null) memory.change({ pinned: null });
        if (isWaiting && node.checkVisibility()) {
          isWaiting = false;
          doneUntil = performance.now() + DONE_MS;
          replay(node, "done");
        }
        if (!isWaiting && performance.now() >= doneUntil) node.classList.add("hidden");
        shown = "";
      } else {
        const now = JSON.stringify([recipe.id, view]);
        if (now !== shown) {
          shown = now;
          doneUntil = 0;
          isWaiting = false;
          node.classList.remove("hidden", "done");
          node.replaceChildren(
            head(recipe.result.item, recipe.improves !== undefined),
            ...view.missing.map(({ item, need, have }) => el("div", "lacks", icon(item, 2), el("span", "", itemName(content, item)), el("b", "", `${have}/${need}`))),
            ...(view.missing.length === 0 ? [el("p", "", view.status === "missingItems" ? "" : words[view.status])] : []),
          );
        }
      }
      const isPinned = !node.classList.contains("hidden");
      // Was man gerade bekommen hat, steht dann links daneben, im schmalen Fenster darunter, und bleibt dort, bis es verschwindet.
      const { parentElement: root } = node;
      if (isPinned) root?.classList.add("has-pin");
      else if (root?.classList.contains("has-pin") && !root.querySelector(".gains p")) root.classList.remove("has-pin");
      if (!isPinned) return;
      setVar(node, "--chips", `${Math.round(chipsBottom())}px`);
      const box = node.getBoundingClientRect();
      if (root) setVar(root, "--pinned", `${Math.round(box.bottom)}px`);
      node.classList.toggle("yielding", isInTheWay(box, player));
    },
    destroy() {
      for (const stop of stops) stop();
    },
  };
}
