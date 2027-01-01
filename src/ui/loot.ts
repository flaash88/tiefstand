import type { GameHandle, ItemId, ItemStack, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { catchOf } from "./catch";
import { el, pixelArt } from "./dom";
import { placeOverFigure, type Surroundings } from "./note";
import type { Box } from "./place";
import { itemDef, itemName, ownPlayer } from "./views";

/** So lange steht ein Fang da. */
const LOOT_MS = 2900;
/** Mehr passen nicht über die Figur. Der älteste macht Platz. */
const MOST = 3;

export interface LootSign {
  readonly node: HTMLElement;
  /** Wo es gerade steht. `null`: Es gibt nichts zu zeigen. */
  box(): Box | null;
  update(player: PlayerState): void;
  destroy(): void;
}

interface Card {
  readonly line: HTMLElement;
  readonly stacks: ItemStack[];
  /** Passte nicht in die Tasche und liegt noch da. */
  readonly left: ItemStack[];
  timer: number;
}

/**
 * Beute steht kurz mit Bild und Namen über der Figur. Dort schaut man im Kampf hin, nicht in die Ecke.
 * Jedes Tier hat seine Plätze: Blieb einer leer, war mehr zu holen.
 */
export function createLootSign(game: GameHandle, around: Surroundings): LootSign {
  const { content } = game;
  const node = el("div", "over-figure loot");
  const cards = new Set<Card>();
  let box: Box | null = null;
  const place = (player: PlayerState) => {
    box = cards.size > 0 ? placeOverFigure(node, player, content.tuning.player.height, around) : null;
  };
  const picture = (item: ItemId) => pixelArt(drawItem(itemDef(content, item)), 3);

  const remove = (card: Card) => {
    window.clearTimeout(card.timer);
    card.line.remove();
    cards.delete(card);
    if (cards.size === 0) box = null;
  };
  const addCard = (): Card => {
    const card: Card = { line: el("p"), stacks: [], left: [], timer: 0 };
    card.timer = window.setTimeout(() => remove(card), LOOT_MS);
    cards.add(card);
    const [oldest] = cards;
    if (oldest && cards.size > MOST) remove(oldest);
    node.append(card.line);
    return card;
  };

  /** Das Tier, dessen Stücke gerade kommen. Sie folgen ihm gleich, an derselben Stelle. */
  let settled: { readonly species: string; readonly x: number; readonly tick: number; card: Card | null } | null = null;
  const fillCard = ({ line, stacks, left }: Card, species: string | undefined) => {
    const def = content.species?.find(({ id }) => id === species);
    const { places, isWhole } = catchOf(def, [...stacks, ...left]);
    const taken = stacks.reduce((sum, { count }) => sum + count, 0);
    line.className = isWhole ? "whole" : "";
    line.replaceChildren(
      el("span", "places", ...places.map((got, index) => (got === null ? el("i", "missed") : el("i", index < taken ? "" : "lies", picture(got))))),
      el(
        "span",
        "names",
        ...stacks.map((stack) => el("span", "", `+${stack.count} ${itemName(content, stack.item)}`)),
        ...left.map((stack) => el("span", "lies", texts.pockets.lies.replace("{count}", String(stack.count)).replace("{item}", itemName(content, stack.item)))),
      ),
    );
    place(ownPlayer(game));
  };
  const stopListening = [
    game.events.on("strandedSettled", ({ species, at }) => {
      settled = { species, x: at.x, tick: game.state.tick, card: null };
    }),
    game.events.on("itemCollected", ({ player, item, count, source, at }) => {
      if (player !== game.localPlayer || source !== "loot") return;
      const from = settled && settled.x === at?.x ? settled : null;
      const card = from?.card ?? addCard();
      if (from) from.card = card;
      card.stacks.push({ item, count });
      fillCard(card, from?.species);
    }),
    // Was nicht hineinpasst, kommt als Ding am Boden. Es gehört trotzdem zum Fang, sein Platz ist nicht leer.
    game.events.on("itemDropped", ({ player, item, count, noSpace }) => {
      if (player !== game.localPlayer || !noSpace || !settled || game.state.tick - settled.tick > 1) return;
      settled.card ??= addCard();
      settled.card.left.push({ item, count });
      fillCard(settled.card, settled.species);
    }),
  ];

  return {
    node,
    box: () => box,
    update: place,
    destroy() {
      for (const stop of stopListening) stop();
      for (const { timer } of cards) window.clearTimeout(timer);
    },
  };
}
