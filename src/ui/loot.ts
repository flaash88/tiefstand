import type { GameHandle, ItemId, ItemStack, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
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
    const card: Card = { line: el("p"), stacks: [], timer: 0 };
    card.timer = window.setTimeout(() => remove(card), LOOT_MS);
    cards.add(card);
    const [oldest] = cards;
    if (oldest && cards.size > MOST) remove(oldest);
    node.append(card.line);
    return card;
  };

  /** Das Tier, dessen Stücke gerade kommen. Sie folgen ihm gleich, an derselben Stelle. */
  let settled: { readonly species: string; readonly x: number; card: Card | null } | null = null;
  const stopListening = [
    game.events.on("strandedSettled", ({ species, at }) => {
      settled = { species, x: at.x, card: null };
    }),
    game.events.on("itemCollected", ({ player, item, count, source, at }) => {
      if (player !== game.localPlayer || source !== "loot") return;
      const from = settled && settled.x === at?.x ? settled : null;
      const card = from?.card ?? addCard();
      if (from) from.card = card;
      card.stacks.push({ item, count });
      const def = content.species?.find(({ id }) => id === from?.species);
      const { places, isWhole } = catchOf(def, card.stacks);
      card.line.className = isWhole ? "whole" : "";
      card.line.replaceChildren(
        el("span", "places", ...places.map((got) => (got === null ? el("i", "missed") : el("i", "", picture(got))))),
        el("span", "names", ...card.stacks.map((stack) => el("span", "", `+${stack.count} ${itemName(content, stack.item)}`))),
      );
      place(ownPlayer(game));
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
