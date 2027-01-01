import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { button, dropFocus, el, keepConfirmKeys, keepFocusIn, onTap } from "./dom";
import { createDifficultyPanel } from "./difficulty";
import { createFullscreenButton } from "./fullscreen";
import { createHold } from "./hold";
import type { Readback } from "./readback";
import type { SavePanel } from "./saves";
import { createStuckButton } from "./stuck";
import { ownPlayer } from "./views";

const SECTIONS = ["quests", "readback", "settings", "controls", "saves"] as const;
export type PauseSection = (typeof SECTIONS)[number];

export interface PauseMenu {
  readonly node: HTMLElement;
  /** Ohne Angabe beginnt es bei der Aufgabe, oder beim Spielstand, solange das Speichern nicht klappt. */
  open(section?: PauseSection): void;
  isOpen(): boolean;
  /** Liefert, ob das Menü die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

/** So weit rollt ein Druck auf einen Pfeil, wenn es keinen Knopf mehr gibt. */
const SCROLL_STEP = 90;
const scroll = (page: HTMLElement, step: number) => page.scrollBy({ top: step * SCROLL_STEP });

/** Tasten der Figur und der Fenster, die in der Pause nichts tun. */
const RESTING = /^(?:Key[A-Z]|Digit\d|Numpad\d|Arrow\w+|Space)$/;

const keysOf = ({ title, keys: rows }: { readonly title: string; readonly keys: readonly { readonly key: string; readonly does: string }[] }) =>
  el("div", "", el("h2", "", title), el("dl", "", ...rows.map(({ key, does }) => el("div", "", el("dt", "", key), el("dd", "", does)))));

/**
 * Pausenmenü: links die Bereiche, rechts der gewählte. Es steht da, sobald das Spiel pausiert, egal wer es angehalten hat, und bis man weiterspielt. Karte und Eröffnung zeigen sich selbst.
 * Im Koop läuft die Welt dahinter weiter.
 */
export function createPauseMenu(
  game: GameHandle,
  quests: HTMLElement,
  readback: Readback,
  /** Fehlt im Koop, dort liegt die Welt auf dem Server. */
  saves: SavePanel | null,
  /** Fehlt, wenn das Spiel keinen Klang hat. */
  volume: HTMLElement | null,
  size: HTMLElement,
  /** „Wackeln und Blitze“. */
  shake: HTMLElement,
  /** „Selbst schmieden“. */
  byHand: { readonly node: HTMLElement; refresh(): void },
  /** Hält gerade etwas anderes das Spiel an, etwa die Karte? Dann bleibt das Menü zu. */
  isHeld: () => boolean,
  onToggle: (isOpen: boolean) => void,
): PauseMenu {
  const hold = createHold(game, isHeld);
  let isShown = false;
  let wanted: PauseSection | null = null;

  const resume = button("choice main", texts.pause.resume, el("kbd", "", texts.bag.closeKey), texts.pause.resume);
  onTap(resume, close);
  const stuck = createStuckButton(game, close);
  const fullscreen = createFullscreenButton();

  const difficulty = createDifficultyPanel(game);

  const fight = keysOf(texts.pause.fight);
  const [onTheWay, mouse, ...inWindows] = texts.pause.controls.map(keysOf);
  const keys = [onTheWay, mouse, fight, ...inWindows].filter((group) => group !== undefined);
  const contents: Readonly<Record<PauseSection, readonly HTMLElement[]>> = {
    quests: [quests],
    readback: [readback.node],
    settings: [difficulty.node, ...(volume ? [volume] : []), size, shake, byHand.node, el("div", "choices", fullscreen.node)],
    controls: [el("div", "controls", ...keys)],
    saves: saves ? [difficulty.reminder, saves.node] : [],
  };
  const sections = SECTIONS.filter((id) => contents[id].length > 0).map((id) => {
    const name = texts.pause.sections[id];
    const tab = button("section-tab", name, name);
    tab.id = `pause-${id}`;
    tab.dataset.section = id;
    tab.setAttribute("role", "tab");
    const page = el("div", "page-of-pause", el("strong", "title", name), ...contents[id]);
    page.setAttribute("role", "tabpanel");
    page.setAttribute("aria-labelledby", tab.id);
    page.tabIndex = -1;
    onTap(tab, () => show(id));
    return { id, tab, page };
  });
  const tabs = el("div", "tabs-of-pause", ...sections.map(({ tab }) => tab));
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-orientation", "vertical");
  const box = el(
    "section",
    "menu framed ruled",
    el("strong", "title", texts.pause.title),
    el("p", "", game.mode === "solo" ? texts.pause.solo : texts.pause.coop),
    el("div", "scale-line"),
    el("div", "parts", el("nav", "", resume, tabs, stuck.node), ...sections.map(({ page }) => page)),
  );
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", texts.pause.title);
  const node = el("div", "pause hidden", box);
  keepConfirmKeys(node);

  let shown: PauseSection = "quests";
  function show(id: PauseSection): void {
    // Eine offene Frage bleibt nicht unsichtbar stehen, sonst nähme sie das nächste Esc.
    if (id !== shown) saves?.dismiss();
    shown = id;
    for (const { id: other, tab, page } of sections) {
      const isChosen = other === id;
      tab.setAttribute("aria-selected", String(isChosen));
      tab.tabIndex = isChosen ? 0 : -1;
      page.classList.toggle("hidden", !isChosen);
      if (isChosen) page.scrollTop = 0;
    }
  }
  show(shown);

  /** Pfeile: links und rechts zwischen Bereichen und Inhalt, auf und ab darin. Regler behalten ihre Pfeile für sich. */
  function steer(code: string): void {
    const at = sections.findIndex(({ id }) => id === shown);
    const here = sections[at];
    if (!here) return;
    const { activeElement } = document;
    const step = code === "ArrowDown" ? 1 : code === "ArrowUp" ? -1 : 0;
    const inside = [...here.page.querySelectorAll<HTMLElement>("button, input")].filter((part) => part.offsetParent !== null);
    const marked = inside.findIndex((part) => part === activeElement);
    if (marked >= 0) {
      // Was nebeneinander zur Auswahl steht, ist eine Zeile: seitlich zum Nachbarn, auf und ab daran vorbei.
      const group = activeElement?.closest("[role=radiogroup]") ?? null;
      const neighbour = inside[marked + (code === "ArrowRight" ? 1 : -1)];
      if (step !== 0) {
        const next = (step > 0 ? inside.slice(marked + 1) : inside.slice(0, marked).toReversed()).find((part) => !group?.contains(part));
        const chosen = next?.closest("[role=radiogroup]")?.querySelector<HTMLElement>("[aria-checked=true]");
        if (next) (chosen ?? next).focus();
        else scroll(here.page, step);
      } else if (group && neighbour && group.contains(neighbour)) neighbour.focus();
      else if (code === "ArrowLeft") here.tab.focus();
    } else if (code === "ArrowRight") {
      // Steht dort nur Text, lässt er sich danach mit den Pfeilen rollen.
      (inside.find((part) => part.getAttribute("aria-checked") === "true") ?? inside[0] ?? here.page).focus();
    } else if (code === "ArrowLeft" && activeElement === here.page) {
      here.tab.focus();
    } else if (step !== 0 && (shown === "readback" || shown === "controls") && activeElement !== here.tab && here.page.scrollHeight > here.page.clientHeight) {
      // Mit der Maus geöffnet hat kein Knopf den Fokus. Wer dann einen Pfeil drückt, will weiterlesen.
      scroll(here.page, step);
    } else if (step !== 0) {
      const usable = sections.filter(({ tab }) => tab.offsetParent !== null);
      const last = usable.at(-1);
      // Unter dem letzten Bereich steht noch „Ich stecke fest“.
      if (activeElement === stuck.button) {
        if (step < 0) last?.tab.focus();
        return;
      }
      if (step > 0 && here === last && activeElement === here.tab && !stuck.button.disabled) {
        stuck.button.focus();
        return;
      }
      const next = usable[Math.max(0, Math.min(usable.length - 1, usable.indexOf(here) + step))];
      if (!next) return;
      show(next.id);
      next.tab.focus();
    }
  }

  const check = () => {
    const isOpen = hold.check();
    if (isOpen === isShown) return;
    isShown = isOpen;
    if (isOpen) {
      saves?.reset();
      difficulty.refresh();
      byHand.refresh();
      readback.refresh();
      stuck.refresh();
      fight.classList.toggle("hidden", !ownPlayer(game).fighter);
      show(wanted ?? (saves?.isFailing() ? "saves" : "quests"));
    }
    wanted = null;
    node.classList.toggle("hidden", !isOpen);
    dropFocus();
    onToggle(isOpen);
  };

  function open(section?: PauseSection): void {
    wanted = section ?? null;
    hold.hold();
    check();
  }
  function close(): void {
    hold.release();
    check();
  }
  // Wer das Spiel im Hintergrund lädt, findet das Menü schon vor. Erst danach, damit alle anderen Teile stehen.
  queueMicrotask(check);
  const stopListening = [game.events.on("gamePaused", check), game.events.on("gameResumed", check)];

  return {
    node,
    open,
    isOpen: () => isShown,
    handleKey({ code, repeat, shiftKey }) {
      if (!isShown) return false;
      if (code === "Escape") {
        if (!repeat && !saves?.dismiss()) close();
        return true;
      }
      if (code === "Tab") return keepFocusIn(box, shiftKey);
      if (code.startsWith("Arrow")) steer(code);
      return RESTING.test(code);
    },
    destroy() {
      fullscreen.destroy();
      difficulty.destroy();
      for (const stop of stopListening) stop();
    },
  };
}
