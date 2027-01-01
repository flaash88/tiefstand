import texts from "../../content/texte/oberflaeche.json";
import { el, sizedArt } from "./dom";
import { drawSign } from "./signs";

const DULL = [203, 178, 135] as const;

export interface Finder {
  readonly node: HTMLElement;
  readonly input: HTMLInputElement;
  /** R: hinein, alles markiert. */
  enter(): void;
  /** Liefert, ob etwas darin stand. */
  clear(): boolean;
  destroy(): void;
}

export interface FinderOptions {
  /** Lässt alle gehaltenen Tasten los, bevor jemand tippt. */
  release(): void;
  changed(): void;
  /** Fertig getippt: Hierhin geht der Fokus zurück. */
  rest(): void;
  /** Tab im Suchfeld. */
  tab(): void;
}

/** Das Suchfeld, in allen Fenstern dasselbe. */
export function createFinder({ release, changed, rest, tab }: FinderOptions): Finder {
  /** R hat es geöffnet und ist noch gedrückt. */
  let isStillR = false;
  const input = el("input", "search");
  input.type = "text";
  // Vorlesehilfen erfahren so beim Tippen, welcher Treffer gewählt ist.
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.autocomplete = "off";
  input.spellcheck = false;
  input.maxLength = 40;
  const node = el("label", "finder", sizedArt(drawSign("search", DULL), "sign"), input, el("kbd", "", texts.desk.keys.search));
  const leave = () => {
    if (document.activeElement === input) rest();
  };
  const clear = () => {
    if (!input.value) return false;
    input.value = "";
    changed();
    return true;
  };
  input.addEventListener("focus", release);
  input.addEventListener("input", changed);
  input.addEventListener("keydown", (event) => {
    // Was hier getippt wird, ist Text. Nichts davon darf die Figur, die Tasche oder das Vollbild erreichen.
    event.stopPropagation();
    if (event.isComposing) return;
    // Wer R etwas länger hält, will suchen und nicht „rrrr“ schreiben.
    if (isStillR && event.repeat && event.code === "KeyR") return event.preventDefault();
    if (event.key === "Escape") {
      clear();
      leave();
    } else if (event.key === "Enter" || event.key === "ArrowDown") leave();
    else if (event.key === "Tab") tab();
    else return;
    event.preventDefault();
  });
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  window.addEventListener("keyup", ({ code }) => void (isStillR &&= code !== "KeyR"), options);
  // Wer neben das Feld klickt, will nicht mehr tippen. Knöpfe nehmen sich den Fokus nicht selbst.
  window.addEventListener("pointerdown", ({ target }) => target instanceof Node && !node.contains(target) && leave(), options);
  return {
    node,
    input,
    clear,
    enter() {
      isStillR = true;
      input.focus();
      input.select();
    },
    destroy: () => listeners.abort(),
  };
}
