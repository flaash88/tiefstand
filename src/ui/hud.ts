import type { GameHandle, ItemId, PlayerState } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, replay, setText, setVar } from "./dom";
import type { Tooltip } from "./tooltip";
import { airView, countOf, itemDef, itemName, levelView, metersText } from "./views";

const NOTE_MS = 2200;

export interface Hud {
  readonly nodes: readonly HTMLElement[];
  update(player: PlayerState): void;
  /** Kurzer Satz in der Bildmitte unten. Der neue ersetzt den alten. */
  note(text: string): void;
  /** Zeigt auf der Messlatte, wohin das Meer sinken würde. `null` blendet es aus. */
  previewLevel(surfaceY: number | null): void;
  /** Was die Taste gerade benutzen würde, `null` für nichts. Am Handy steht es auf dem Knopf. */
  prompt(use: { readonly key: string; readonly label: string } | null): void;
  destroy(): void;
}

/** Immer sichtbar und nie im Weg: Luft oben in der Mitte, Messlatte links, Material rechts. */
export function createHud(game: GameHandle, tooltip: Tooltip): Hud {
  const air = createAir(game);
  const level = createLevel(game);
  const materials = createMaterials(game, tooltip);

  const noteNode = el("p", "note framed");
  noteNode.setAttribute("role", "status");
  let noteTimer = 0;
  const promptKey = el("kbd");
  const promptLabel = el("span");
  const promptNode = el("p", "prompt framed hidden", promptKey, promptLabel);

  return {
    nodes: [...air.nodes, level.node, materials.node, el("div", "messages", noteNode, promptNode)],
    update(player) {
      air.update(player);
      level.update(player);
      materials.update(player);
    },
    note(text) {
      setText(noteNode, text);
      replay(noteNode, "shown");
      window.clearTimeout(noteTimer);
      noteTimer = window.setTimeout(() => noteNode.classList.remove("shown"), NOTE_MS);
    },
    prompt(use) {
      promptNode.classList.toggle("hidden", !use);
      if (!use) return;
      setText(promptKey, use.key);
      setText(promptLabel, use.label);
    },
    previewLevel: level.preview,
    destroy() {
      window.clearTimeout(noteTimer);
      materials.destroy();
    },
  };
}

function createAir({ content }: GameHandle) {
  const row = el("div", "bubbles");
  const node = el("div", "air", row);
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", texts.hud.air);
  const vignette = el("div", "vignette");
  let bubbles: HTMLElement[] = [];

  return {
    nodes: [vignette, node],
    update(player: PlayerState) {
      const view = airView(player, content.tuning.air);
      if (bubbles.length !== view.bubbles.length) {
        bubbles = view.bubbles.map(() => el("i"));
        row.replaceChildren(...bubbles);
      }
      view.bubbles.forEach((fill, index) => {
        const bubble = bubbles[index];
        if (!bubble) return;
        setVar(bubble, "--fill", fill.toFixed(2));
        bubble.classList.toggle("gone", fill === 0);
      });
      node.classList.toggle("shown", view.visible);
      node.classList.toggle("low", view.danger > 0);
      setVar(vignette, "--danger", view.danger.toFixed(2));
      vignette.classList.toggle("low", view.danger > 0);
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
  const node = el(
    "div",
    "level",
    el("div", "staff", sea, saltLine, goal, marker),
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
    }, NOTE_MS);
    recent.set(item, entry);
  };
  const stopListening = [
    game.events.on("itemCollected", ({ player, item, count }) => {
      if (player === game.localPlayer) gained(item, count);
    }),
    game.events.on("itemCrafted", ({ player, result }) => {
      if (player === game.localPlayer) gained(result.item, result.count);
    }),
  ];

  return {
    node,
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
