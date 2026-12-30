import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { createCandle } from "./candle";
import { el, pixelArt, replay, setText, setVar } from "./dom";
import type { Tooltip } from "./tooltip";
import { countOf, itemDef, itemName, levelView, metersText } from "./views";

/** So lange steht da, was man bekommen hat. */
const GAIN_MS = 2200;

export interface Hud {
  readonly nodes: readonly HTMLElement[];
  update(player: PlayerState, isThreatened: boolean): void;
  /** Zeigt auf der Messlatte, wohin das Meer sinken würde. `null` blendet es aus. */
  previewLevel(surfaceY: number | null): void;
  /** Bis hierher reicht oben rechts das Material. Mit vielen Sorten sind es mehrere Zeilen. */
  chipsBottom(): number;
  destroy(): void;
}

/** Immer sichtbar und nie im Weg: Messlatte links, Material rechts. Die Luft steht an der Figur, siehe breath.ts. */
export function createHud(game: GameHandle, tooltip: Tooltip): Hud {
  const level = createLevel(game);
  const materials = createMaterials(game, tooltip);
  const candle = createCandle(game, tooltip);
  level.node.append(candle.node);

  return {
    nodes: [level.node, materials.node],
    update(player, isThreatened) {
      level.update(player);
      candle.update(player, isThreatened);
      materials.update(player);
    },
    previewLevel: level.preview,
    chipsBottom: materials.bottom,
    destroy() {
      candle.destroy();
      materials.destroy();
    },
  };
}

const percent = (part: number) => `${(part * 100).toFixed(1)}%`;

/** Messlatte über die ganze Höhe der Karte: Meer, eigene Figur und der Salzrand, wo das Wasser früher stand. */
function createLevel(game: GameHandle) {
  const meters = el("strong");
  const clock = el("span", "clock");
  const sea = el("div", "sea");
  const saltLine = el("div", "salt-line");
  const goal = el("div", "goal hidden");
  const marker = el("div", "marker");
  const bundles = el("div", "bundles");
  const node = el(
    "div",
    "level",
    el("div", "staff", sea, saltLine, goal, bundles, marker),
    el("div", "reading", el("span", "", texts.hud.level), meters, clock),
  );

  return {
    node,
    preview(surfaceY: number | null) {
      goal.classList.toggle("hidden", surfaceY === null);
      if (surfaceY !== null) setVar(node, "--goal-y", percent(surfaceY / game.world.height));
    },
    update(player: PlayerState) {
      const view = levelView(game, player);
      setText(meters, metersText(view.meters));
      setText(clock, view.clock);
      setVar(node, "--sea-y", percent(view.surface));
      setVar(node, "--salt-y", percent(view.highestSurface));
      setVar(node, "--me-y", percent(view.player));
      while (bundles.childElementCount > view.bundles.length) bundles.lastElementChild?.remove();
      while (bundles.childElementCount < view.bundles.length) bundles.append(el("i"));
      for (const [index, mark] of [...bundles.children].entries()) setVar(mark as HTMLElement, "--y", percent(view.bundles[index] ?? 0));
      node.classList.toggle("sunk", view.surface > view.highestSurface);
      node.classList.toggle("sinking", view.sinking);
    },
  };
}

function createMaterials(game: GameHandle, tooltip: Tooltip) {
  const { content } = game;
  const chips = content.items
    .filter(({ kind }) => kind === "material")
    .map(({ id }) => {
      const amount = el("span");
      const chip = el("span", "chip hidden", pixelArt(drawItem(itemDef(content, id)), 2), amount);
      tooltip.attach(chip, () => [
        el("strong", "", itemName(content, id)),
        el("p", "", content.texts.items[id]?.description ?? ""),
      ]);
      return { id, amount, chip };
    });
  const strip = el("div", "chips", ...chips.map(({ chip }) => chip));
  const gains = el("div", "gains");
  const node = el("div", "materials", strip, gains);
  let seen: PlayerState["inventory"] | null = null;

  /** Mehrere gleiche Funde kurz hintereinander zählen in derselben Zeile hoch. */
  const recent = new Map<ItemId, { count: number; readonly line: HTMLElement; timer: number }>();
  const gained = (item: ItemId, count: number) => {
    const entry = recent.get(item) ?? { count: 0, line: el("p"), timer: 0 };
    entry.count += count;
    setText(entry.line, `+${entry.count} ${itemName(content, item)}`);
    if (!recent.has(item)) gains.prepend(entry.line);
    replay(entry.line, "bump");
    window.clearTimeout(entry.timer);
    entry.timer = window.setTimeout(() => {
      entry.line.remove();
      recent.delete(item);
    }, GAIN_MS);
    recent.set(item, entry);
  };
  const stopListening = [
    game.events.on("itemCollected", ({ player, item, count, source }) => {
      // Beute steht schon an der Figur, siehe loot.ts. Hier zählt nur die Anzahl neben dem Bild hoch.
      if (player === game.localPlayer && source !== "loot") gained(item, count);
    }),
    game.events.on("itemCrafted", ({ player, result }) => {
      if (player === game.localPlayer) gained(result.item, result.count);
    }),
    game.events.on("bundleCollected", ({ player, items }) => {
      if (player === game.localPlayer) for (const { item, count } of items) gained(item, count);
    }),
  ];

  return {
    node,
    bottom: () => strip.getBoundingClientRect().bottom,
    update({ inventory }: PlayerState) {
      if (inventory === seen) return;
      for (const { id, amount, chip } of chips) {
        const count = countOf(inventory, id);
        const isMore = seen !== null && count > countOf(seen, id);
        chip.classList.toggle("hidden", count === 0);
        setText(amount, String(count));
        if (isMore) replay(chip, "bump");
      }
      seen = inventory;
    },
    destroy() {
      for (const stop of stopListening) stop();
      for (const { timer } of recent.values()) window.clearTimeout(timer);
    },
  };
}
