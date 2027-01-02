import { el } from "./dom";

const GAP = 10;
const EDGE = 8;

export interface Tooltip {
  readonly node: HTMLElement;
  /**
   * Zeigt den Hinweis, solange die Maus darüber steht oder der Knopf mit der Tastatur gewählt ist. Ohne Inhalt bleibt er weg.
   * `onlyMouse`: Wer mit der Tastatur wählt, liest dasselbe schon woanders.
   */
  attach(anchor: HTMLElement, content: () => readonly HTMLElement[], onlyMouse?: boolean): void;
  /** Schreibt den offenen Hinweis neu, etwa nach dem Herstellen. */
  refresh(): void;
  hide(): void;
}

/** Ein Hinweisfeld für die ganze Oberfläche. Am Handy gibt es kein Überfahren, dort steht der Text direkt in der Tasche. */
export function createTooltip(): Tooltip {
  const node = el("div", "tooltip framed hidden");
  node.setAttribute("role", "tooltip");
  let shown: { readonly anchor: HTMLElement; readonly content: () => readonly HTMLElement[] } | null = null;

  const refresh = () => {
    if (!shown) return;
    const content = shown.content();
    node.replaceChildren(...content);
    node.classList.toggle("hidden", content.length === 0);
    if (content.length === 0) return;
    const { left, right, top, bottom, width } = shown.anchor.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = node;
    // Am liebsten darüber, sonst darunter, passt beides nicht, dann daneben.
    let x = left + width / 2 - offsetWidth / 2;
    let y = top - offsetHeight - GAP;
    if (y < EDGE) y = bottom + GAP;
    if (y + offsetHeight > window.innerHeight - EDGE) {
      y = window.innerHeight - EDGE - offsetHeight;
      x = left - offsetWidth - GAP < EDGE ? right + GAP : left - offsetWidth - GAP;
    }
    x = Math.max(EDGE, Math.min(window.innerWidth - EDGE - offsetWidth, x));
    node.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(EDGE, y))}px)`;
  };
  const hide = () => {
    shown = null;
    node.classList.add("hidden");
  };

  return {
    node,
    refresh,
    hide,
    attach(anchor, content, onlyMouse = false) {
      const show = () => {
        shown = { anchor, content };
        refresh();
      };
      const leave = () => {
        if (shown?.anchor === anchor) hide();
      };
      anchor.addEventListener("pointerenter", ({ pointerType }) => pointerType === "mouse" && show());
      anchor.addEventListener("pointerleave", leave);
      anchor.addEventListener("focus", () => !onlyMouse && anchor.matches(":focus-visible") && show());
      anchor.addEventListener("blur", leave);
    },
  };
}
