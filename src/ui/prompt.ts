import type { GameHandle, MapObject } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { el, setText } from "./dom";
import { snap, toScreen } from "./place";
import { callingRadio } from "./views";

/** So weit über dem Boden des Felds beginnt der Hinweis, in Feldern: knapp über dem Kopf, damit er ihn nicht verdeckt. */
const ABOVE = 2.15;
/** Über dem Funkgerät samt Regal. */
const ABOVE_RADIO = 2.4;
/** So nah kommt er dem Bildrand, in CSS-Bildpunkten. */
const MARGIN = 10;

export interface Prompt {
  readonly nodes: readonly HTMLElement[];
  /** Was die Taste gerade benutzen würde, `null` für nichts. Am Handy bleibt davon nur der Pfeil, der Name steht auf dem Knopf. */
  update(use: { readonly object: MapObject; readonly key: string; readonly label: string } | null): void;
}

/** Steht direkt über dem Ding, um das es geht. So muss niemand raten, was „Ansehen“ meint. */
export function createPrompt(game: GameHandle, locate?: LocateWorld): Prompt {
  const key = el("kbd");
  const label = el("span");
  const box = el("p", "prompt framed", key, label);
  const node = el("div", "above hidden", box, el("i", "pointer"));
  /** Jemand hat gefunkt, und niemand hat je geantwortet: Das Gerät blinkt, bis man hingeht. */
  const calling = el("div", "above calling receiving hidden", el("div", "signal", el("i"), el("i"), el("i"), el("i")));

  /** Messen kostet jedes Mal ein neues Layout, darum nur, wenn sich der Inhalt ändert. */
  const sizes = new Map<HTMLElement, { readonly content: string; readonly half: number; readonly height: number }>();
  const sizeOf = (target: HTMLElement) => {
    const content = target.textContent ?? "";
    const known = sizes.get(target);
    if (known?.content === content && known.height > 0) return known;
    const size = { content, half: target.offsetWidth / 2 + MARGIN, height: target.offsetHeight + MARGIN };
    sizes.set(target, size);
    return size;
  };

  const put = (target: HTMLElement, { x, y }: MapObject, above: number) => {
    const at = toScreen(locate, { x: x + 0.5, y: y + 1 - above });
    const { innerWidth, innerHeight } = window;
    // Ein Zeichen am Rand, unter dem nichts ist, würde nur verwirren.
    const isInView = at !== null && at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight;
    target.classList.toggle("hidden", !isInView);
    if (!isInView) return;
    const { half, height } = sizeOf(target);
    const left = Math.max(half, Math.min(innerWidth - half, at.x));
    target.style.transform = `translate(${snap(left)}px, ${snap(Math.max(height, at.y))}px) translate(-50%, -100%)`;
  };

  return {
    nodes: [calling, node],
    update(use) {
      if (use) {
        setText(key, use.key);
        setText(label, use.label);
        // Über Köpfen hängt kein Pfeil, siehe Spielbuch, Abschnitt 13. Wer dort steht, ist nicht zu verwechseln.
        node.classList.toggle("person", use.object.kind === "voice");
        put(node, use.object, ABOVE);
      } else node.classList.add("hidden");
      const radio = callingRadio(game);
      if (radio && use?.object.id !== radio.id) put(calling, radio, ABOVE_RADIO);
      else calling.classList.add("hidden");
    },
  };
}
