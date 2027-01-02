import type { GameHandle, TilePos } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt, setText } from "./dom";
import { drawMouse } from "./pixels";
import { liftOver, snap, toScreen, type Box } from "./place";
import { callingRadio } from "./views";

/** So weit über dem Boden des Felds beginnt der Hinweis, in Feldern: knapp über dem Kopf, damit er ihn nicht verdeckt. */
const ABOVE = 2.15;
const ABOVE_TALL = 2.95;
/** Über dem Funkgerät samt Regal. */
const ABOVE_RADIO = 2.4;
/** So nah kommt er dem Bildrand, in CSS-Bildpunkten. */
const MARGIN = 10;
/** So träge steigt er über die Luftblasen und wieder herunter. */
const LIFT_MS = 55;

type Thing = TilePos & { readonly id: string };

interface Use {
  /** Ein Ding der Karte oder etwas Gebautes, das sich umstellen lässt. */
  readonly object: Thing;
  /** Über Köpfen hängt kein Pfeil, siehe Spielbuch, Abschnitt 13. Wer dort steht, ist nicht zu verwechseln. */
  readonly isPerson?: boolean;
  /** Was E tut. `null`: gerade nichts, es geht nur um `other`. */
  readonly label: string | null;
  /** Eine zweite Möglichkeit mit eigener Taste, etwa am Bett. */
  readonly other?: string | null;
  /** Die Maus zeigt darauf. Dann geht auch ein Rechtsklick. */
  readonly isAimed: boolean;
  /** Höher als der Kopf, etwa eine ausgebaute Werkbank mit ihrer Lampe. */
  readonly isTall?: boolean;
}

export interface Prompt {
  readonly nodes: readonly HTMLElement[];
  /** Was die Taste gerade benutzen würde, `null` für nichts. Am Handy bleibt davon nur der Pfeil, der Name steht auf dem Knopf. */
  update(use: Use | null, inTheWay?: readonly (Box | null)[]): void;
  /** Wo der Hinweis gerade steht. */
  box(): Box | null;
}

/** Steht über dem Ding, um das es geht, und nie auf den Luftblasen. So muss niemand raten, was „Ansehen“ meint. */
export function createPrompt(game: GameHandle, chooseOther: () => void, locate?: LocateWorld): Prompt {
  const mouse = pixelArt(drawMouse("right"), 2, "hidden");
  const label = el("span");
  const first = el("span", "first", el("kbd", "", texts.prompt.key), mouse, label);
  const otherLabel = el("span");
  const other = button("other", "", el("kbd", "", texts.sleep.key), otherLabel);
  onTap(other, chooseOther);
  const box = el("p", "prompt framed", first, other);
  const node = el("div", "above hidden", box, el("i", "pointer"));
  /** Jemand hat gefunkt, und niemand hat je geantwortet: Das Gerät blinkt, bis man hingeht. */
  const calling = el("div", "above calling receiving hidden", el("div", "signal", el("i"), el("i"), el("i"), el("i")));

  /** Messen kostet jedes Mal ein neues Layout, darum nur, wenn sich der Inhalt ändert. */
  const sizes = new Map<HTMLElement, { readonly content: string; readonly half: number; readonly height: number }>();
  const sizeOf = (target: HTMLElement) => {
    const content = `${target.textContent} ${target.className} ${mouse.className} ${first.className} ${other.className}`;
    const known = sizes.get(target);
    if (known?.content === content && known.height > MARGIN) return known;
    const size = { content, half: target.offsetWidth / 2 + MARGIN, height: target.offsetHeight + MARGIN };
    sizes.set(target, size);
    return size;
  };

  let shown: { readonly id: string; readonly box: Box; readonly lift: number; readonly at: number } | null = null;

  const put = (target: HTMLElement, { id, x, y }: Thing, above: number, inTheWay: readonly (Box | null)[] = []) => {
    const at = toScreen(locate, { x: x + 0.5, y: y + 1 - above });
    const { innerWidth, innerHeight } = window;
    // Ein Zeichen am Rand, unter dem nichts ist, würde nur verwirren.
    const isInView = at !== null && at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight;
    target.classList.toggle("hidden", !isInView);
    if (!isInView) return null;
    const { half, height } = sizeOf(target);
    const left = Math.max(half, Math.min(innerWidth - half, at.x));
    const boxAt = (bottom: number): Box => ({ left: left - half, right: left + half, top: bottom - height, bottom });
    const wanted = liftOver(boxAt(at.y), inTheWay);
    const now = performance.now();
    const before = shown?.id === id ? shown : null;
    const lift = before ? wanted + (before.lift - wanted) * 0.5 ** ((now - before.at) / LIFT_MS) : wanted;
    const bottom = Math.max(height, at.y - lift);
    target.style.transform = `translate(${snap(left)}px, ${snap(bottom)}px) translate(-50%, -100%)`;
    return { id, box: boxAt(bottom), lift, at: now };
  };

  return {
    nodes: [calling, node],
    box: () => shown?.box ?? null,
    update(use, inTheWay) {
      if (use) {
        mouse.classList.toggle("hidden", !use.isAimed);
        first.classList.toggle("hidden", use.label === null);
        if (use.label !== null) setText(label, use.label);
        other.classList.toggle("hidden", !use.other);
        if (use.other) {
          setText(otherLabel, use.other);
          other.setAttribute("aria-label", use.other);
        }
        node.classList.toggle("person", use.isPerson ?? false);
        shown = put(node, use.object, use.isTall ? ABOVE_TALL : ABOVE, inTheWay);
      } else {
        shown = null;
        node.classList.add("hidden");
      }
      const radio = callingRadio(game);
      if (radio && use?.object.id !== radio.id) put(calling, radio, ABOVE_RADIO);
      else calling.classList.add("hidden");
    },
  };
}
