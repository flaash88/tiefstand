import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { button, dropFocus, el, keepConfirmKeys, onTap } from "./dom";
import type { SavePanel } from "./saves";

export interface PauseMenu {
  readonly node: HTMLElement;
  open(): void;
  /** Liefert, ob das Menü die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

/** Tasten der Figur und der Fenster, die in der Pause nichts tun. */
const RESTING = /^(?:Key[A-Z]|Digit\d|Numpad\d|Arrow\w+|Space)$/;

/** Fängt Esc im Vollbild ab, soweit der Browser das kann. Sonst beendet jedes geschlossene Fenster das Vollbild. */
interface KeyboardLock {
  readonly keyboard?: { lock?(codes: readonly string[]): Promise<void>; unlock?(): void };
}

/** Vollbild ein oder aus. */
export function toggleFullscreen(): void {
  const { documentElement } = document;
  const change = document.fullscreenElement ? document.exitFullscreen() : documentElement.requestFullscreen({ navigationUI: "hide" });
  // Der Browser darf ablehnen, etwa in einem fremden Rahmen. Dann bleibt alles, wie es ist.
  change.catch(() => {});
}

/**
 * Pausenmenü mit Vollbild und Tastenübersicht. Es steht da, solange das Spiel pausiert, egal wer es angehalten hat.
 * Im Koop läuft die Welt dahinter weiter.
 */
export function createPauseMenu(
  game: GameHandle,
  quests: HTMLElement,
  /** Fehlt im Koop, dort liegt die Welt auf dem Server. */
  saves: SavePanel | null,
  /** Fehlt, wenn das Spiel keinen Klang hat. */
  volume: HTMLElement | null,
  onToggle: (isOpen: boolean) => void,
): PauseMenu {
  /** Im Koop gibt es keine Pause, dort weiß nur das Menü selbst, ob es offen ist. */
  let isWanted = false;
  let isShown = false;

  const resume = button("choice main", texts.pause.resume, el("kbd", "", "Esc"), texts.pause.resume);
  onTap(resume, close);
  const fullscreenLabel = el("span");
  const fullscreen = button("choice", texts.pause.fullscreen, el("kbd", "", "F"), fullscreenLabel);
  onTap(fullscreen, toggleFullscreen);
  fullscreen.classList.toggle("hidden", !document.fullscreenEnabled);

  const keys = texts.pause.controls.map(({ title, keys: rows }) =>
    el("div", "", el("h2", "", title), el("dl", "", ...rows.flatMap(({ key, does }) => [el("dt", "", key), el("dd", "", does)]))),
  );
  const box = el(
    "section",
    "menu framed",
    el("strong", "title", texts.pause.title),
    el("p", "", game.mode === "solo" ? texts.pause.solo : texts.pause.coop),
    el("div", "choices", resume, fullscreen),
    ...(volume ? [volume] : []),
    quests,
    ...(saves ? [saves.node] : []),
    el("div", "controls", ...keys),
  );
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", texts.pause.title);
  const node = el("div", "pause hidden", box);
  keepConfirmKeys(node);

  const check = () => {
    const isOpen = isWanted || game.paused;
    if (isOpen === isShown) return;
    isShown = isOpen;
    if (isOpen) saves?.reset();
    node.classList.toggle("hidden", !isOpen);
    dropFocus();
    onToggle(isOpen);
  };

  function open(): void {
    isWanted = true;
    game.setPaused(true);
    check();
  }
  function close(): void {
    isWanted = false;
    game.setPaused(false);
    check();
  }
  const fullscreenChanged = () => {
    const isFull = document.fullscreenElement !== null;
    fullscreenLabel.textContent = isFull ? texts.pause.window : texts.pause.fullscreen;
    fullscreen.setAttribute("aria-label", fullscreenLabel.textContent);
    const { keyboard } = navigator as Navigator & KeyboardLock;
    if (isFull) keyboard?.lock?.(["Escape"]).catch(() => {});
    else keyboard?.unlock?.();
  };
  fullscreenChanged();
  document.addEventListener("fullscreenchange", fullscreenChanged);
  // Wer das Spiel im Hintergrund lädt, findet das Menü schon vor. Erst danach, damit alle anderen Teile stehen.
  queueMicrotask(check);
  const stopListening = [game.events.on("gamePaused", check), game.events.on("gameResumed", check)];

  return {
    node,
    open,
    handleKey({ code, repeat }) {
      if (!isShown) return false;
      if (code === "Escape") {
        if (!repeat && !saves?.dismiss()) close();
        return true;
      }
      if (code === "KeyF") {
        if (!repeat) toggleFullscreen();
        return true;
      }
      return RESTING.test(code);
    },
    destroy() {
      document.removeEventListener("fullscreenchange", fullscreenChanged);
      for (const stop of stopListening) stop();
    },
  };
}
