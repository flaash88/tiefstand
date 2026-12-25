import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { el, replay } from "./dom";
import { questViews, type QuestView } from "./views";

/** So lange bleibt eine beendete Quest noch stehen. */
const FAREWELL_MS = 6000;
/** Am Handy ist kein Platz für eine Liste. Dort erscheint sie nur, wenn sich etwas ändert, und im Pausenmenü. */
const NEWS_MS = 7000;

export interface QuestList {
  /** Links unter der Messlatte. */
  readonly node: HTMLElement;
  /** Dieselbe Liste für das Pausenmenü. */
  readonly pauseNode: HTMLElement;
  /** `isCovered`: Am Handy läuft gerade Funk an derselben Stelle oder ein Gespräch. Die Neuigkeit wartet so lange. */
  update(isCovered: boolean): void;
  destroy(): void;
}

function entry({ id, title, hint }: QuestView): HTMLElement {
  const item = el("div", "quest", el("strong", "", title), el("p", "", hint));
  item.dataset.quest = id;
  return item;
}

/** Laufende Quests mit dem Hinweis zum aktuellen Schritt. */
export function createQuestList(game: GameHandle): QuestList {
  const node = el("div", "quests");
  node.setAttribute("role", "status");
  const pauseNode = el("div", "quests-paused");
  const farewells = new Map<string, number>();
  let seen: unknown = null;
  let seenFarewells = 0;
  let newsUntil = 0;
  let last = performance.now();

  const announce = (quest: string) => {
    newsUntil = performance.now() + NEWS_MS;
    // Erst nach dem Neuzeichnen, damit der richtige Eintrag aufleuchtet.
    requestAnimationFrame(() => {
      const item = node.querySelector<HTMLElement>(`[data-quest="${CSS.escape(quest)}"]`);
      if (item) replay(item, "news");
    });
  };
  const stopListening = [
    game.events.on("questStarted", ({ quest }) => announce(quest)),
    game.events.on("questStepDone", ({ quest }) => announce(quest)),
    game.events.on("questEnded", ({ quest }) => {
      farewells.set(quest, performance.now() + FAREWELL_MS);
      announce(quest);
    }),
  ];

  return {
    node,
    pauseNode,
    update(isCovered) {
      const now = performance.now();
      const passed = now - last;
      last = now;
      if (isCovered) {
        if (newsUntil > 0) newsUntil += passed;
        for (const [quest, until] of farewells) farewells.set(quest, until + passed);
      }
      for (const [quest, until] of farewells) if (until < now) farewells.delete(quest);
      if (now >= newsUntil) newsUntil = 0;
      node.classList.toggle("fresh", newsUntil > 0);
      node.classList.toggle("covered", isCovered);
      const { quests } = game.state.progress;
      if (quests === seen && farewells.size === seenFarewells) return;
      seen = quests;
      seenFarewells = farewells.size;
      const views = questViews(game);
      const active = views.filter(({ status }) => status === "active");
      node.replaceChildren(...views.filter(({ id, status }) => status === "active" || farewells.has(id)).map(entry));
      pauseNode.replaceChildren(
        el("h2", "", texts.quests.title),
        ...(active.length > 0 ? active.map(entry) : [el("p", "", texts.quests.none)]),
      );
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
