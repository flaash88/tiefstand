import type { GameHandle } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import type { Compass } from "./compass";
import { button, el, onTap, replay } from "./dom";
import { createInTheWay, overlaps, type Box } from "./place";
import { ownPlayer, questViews, type QuestView } from "./views";

/** So lange bleibt eine beendete Quest noch stehen. */
const FAREWELL_MS = 6000;
/** Am Handy ist kein Platz für eine Liste. Dort erscheint sie nur, wenn sich etwas ändert, und im Pausenmenü. */
const NEWS_MS = 7000;

export interface QuestList {
  /** Links unter der Messlatte. */
  readonly node: HTMLElement;
  /** Dieselbe Liste für das Pausenmenü. Hier wählt man, wohin der Kompass zeigt. */
  readonly pauseNode: HTMLElement;
  /** `isHidden`: Am Handy läuft gerade Funk an derselben Stelle oder ein Gespräch. Die Neuigkeit wartet so lange. `open`: das offene Fenster, unter dem nichts hervorschauen soll. */
  update(isHidden: boolean, open?: Box): void;
  destroy(): void;
}

function entry({ id, title, hint }: QuestView): HTMLElement {
  const item = el("div", "quest", el("strong", "", title), el("p", "", hint));
  item.dataset.quest = id;
  return item;
}

export interface QuestChoice {
  readonly node: HTMLElement;
  /** Einmal pro Bild. Baut nur neu, wenn sich etwas geändert hat. */
  update(): void;
}

/** Laufende Aufgaben als Knöpfe. Hier wählt man, wohin der Kompass zeigt: im Pausenmenü und auf der Karte. */
export function createQuestChoice(game: GameHandle, compass: Pick<Compass, "isOn" | "toggle" | "chosen" | "choose">): QuestChoice {
  const node = el("div", "quests-paused");
  let seen: readonly unknown[] = [];
  /** Ein Druck führt den Kompass zu dieser Aufgabe. War er aus, geht er damit wieder an. */
  const choice = ({ id, title, hint }: QuestView) => {
    const isLed = compass.isOn() && compass.chosen() === id;
    const item = button("quest", title, el("strong", "", title), ...(isLed ? [el("small", "", texts.compass.leads)] : []), el("p", "", hint));
    item.dataset.quest = id;
    item.setAttribute("aria-pressed", String(isLed));
    onTap(item, () => {
      compass.choose(id);
      if (!compass.isOn()) compass.toggle();
    });
    return item;
  };
  const toggle = () => {
    const label = compass.isOn() ? texts.compass.off : texts.compass.on;
    const link = button("link", label, label);
    link.dataset.quest = "";
    onTap(link, compass.toggle);
    return link;
  };

  return {
    node,
    update() {
      const current = [game.state.progress.quests, compass.isOn(), compass.chosen()];
      if (current.every((part, i) => part === seen[i])) return;
      seen = current;
      const active = questViews(game).filter(({ status }) => status === "active");
      // Wer mit der Tastatur wählt, bleibt auf seinem Knopf.
      const marked = document.activeElement instanceof HTMLElement && node.contains(document.activeElement) ? document.activeElement.dataset.quest : undefined;
      node.replaceChildren(...(active.length > 0 ? active.map(choice) : [el("p", "", texts.quests.none)]), toggle());
      if (marked !== undefined) node.querySelector<HTMLElement>(`[data-quest="${CSS.escape(marked)}"]`)?.focus();
    },
  };
}

/** Laufende Quests mit dem Hinweis zum aktuellen Schritt. */
export function createQuestList(game: GameHandle, compass: Pick<Compass, "isOn" | "toggle" | "chosen" | "choose">, locate?: LocateWorld): QuestList {
  const node = el("div", "quests");
  node.setAttribute("role", "status");
  const choice = createQuestChoice(game, compass);
  const farewells = new Map<string, number>();
  let seen: readonly unknown[] = [];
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

  const isInTheWay = createInTheWay(game, locate);

  return {
    node,
    pauseNode: choice.node,
    update(isHidden, open) {
      choice.update();
      // Im Pausenmenü steht sie weiter.
      const box = node.getBoundingClientRect();
      const isYielding = isInTheWay(box, ownPlayer(game)) || (open !== undefined && overlaps(box, open));
      const isCovered = isHidden || isYielding;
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
      node.classList.toggle("yielding", isYielding);
      const { quests } = game.state.progress;
      const current = [quests, farewells.size, compass.isOn(), compass.chosen()];
      if (current.every((part, i) => part === seen[i])) return;
      seen = current;
      const views = questViews(game);
      const active = views.filter(({ status }) => status === "active");
      node.classList.toggle("led", compass.isOn() && active.length > 1);
      node.replaceChildren(...views.filter(({ id, status }) => status === "active" || farewells.has(id)).map((view) => {
        const item = entry(view);
        item.classList.toggle("chosen", view.id === compass.chosen());
        return item;
      }));
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
