import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap } from "./dom";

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

/** Knopf fürs Vollbild. Solange es ihn gibt, schließt Esc auch dort nur Fragen und Fenster. */
export function createFullscreenButton(className = ""): { readonly node: HTMLButtonElement; destroy(): void } {
  const label = el("span");
  const node = button(`choice ${className}`.trim(), texts.pause.fullscreen, el("kbd", "", "F"), label);
  onTap(node, toggleFullscreen);
  node.classList.toggle("hidden", !document.fullscreenEnabled);
  const changed = () => {
    const isFull = document.fullscreenElement !== null;
    label.textContent = isFull ? texts.pause.window : texts.pause.fullscreen;
    node.setAttribute("aria-label", label.textContent);
    const { keyboard } = navigator as Navigator & KeyboardLock;
    if (isFull) keyboard?.lock?.(["Escape"]).catch(() => {});
    else keyboard?.unlock?.();
  };
  changed();
  document.addEventListener("fullscreenchange", changed);
  return { node, destroy: () => document.removeEventListener("fullscreenchange", changed) };
}
