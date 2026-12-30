import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import { el, pixelArt, replay, setText } from "./dom";
import { placeOverFigure, type Surroundings } from "./note";
import type { Box } from "./place";
import { itemDef, itemName, ownPlayer } from "./views";

/** So lange steht ein Stück da. Kommt noch eines derselben Sorte, zählt die Zeile hoch und bleibt noch einmal so lang. */
const LOOT_MS = 2600;

export interface LootSign {
  readonly node: HTMLElement;
  /** Wo es gerade steht. `null`: Es gibt nichts zu zeigen. */
  box(): Box | null;
  update(player: PlayerState): void;
  destroy(): void;
}

/** Beute steht kurz mit Bild und Namen über der Figur. Dort schaut man im Kampf hin, nicht in die Ecke. */
export function createLootSign(game: GameHandle, around: Surroundings): LootSign {
  const { content } = game;
  const node = el("div", "over-figure loot");
  const lines = new Map<ItemId, { count: number; readonly line: HTMLElement; readonly words: HTMLElement; timer: number }>();
  let box: Box | null = null;
  const place = (player: PlayerState) => {
    box = lines.size > 0 ? placeOverFigure(node, player, content.tuning.player.height, around) : null;
  };

  const createLine = (item: ItemId) => {
    const words = el("span");
    return { count: 0, words, line: el("p", "", pixelArt(drawItem(itemDef(content, item)), 3), words), timer: 0 };
  };
  const stopListening = game.events.on("itemCollected", ({ player, item, count, source }) => {
    if (player !== game.localPlayer || source !== "loot") return;
    const entry = lines.get(item) ?? createLine(item);
    entry.count += count;
    setText(entry.words, `+${entry.count} ${itemName(content, item)}`);
    if (!lines.has(item)) node.append(entry.line);
    replay(entry.line, "bump");
    window.clearTimeout(entry.timer);
    entry.timer = window.setTimeout(() => {
      entry.line.remove();
      lines.delete(item);
      if (lines.size === 0) box = null;
    }, LOOT_MS);
    lines.set(item, entry);
    place(ownPlayer(game));
  });

  return {
    node,
    box: () => box,
    update: place,
    destroy() {
      stopListening();
      for (const { timer } of lines.values()) window.clearTimeout(timer);
    },
  };
}
