import type { WorldShown } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { drawBubble } from "./bubbles";
import { el, pixelArt, setVar } from "./dom";

/** Jede Blase hat ihre eigene Bahn, damit sich keine überdecken. Halbmesser und Abstand zur Mitte in Grafikpixeln, Dauer und Vorsprung in Sekunden. */
const BUBBLES = [
  { radius: 4.8, x: -2, seconds: 3.1, ahead: 0.4 },
  { radius: 2.4, x: 21, seconds: 2.3, ahead: 1.9 },
  { radius: 3.6, x: -19, seconds: 2.7, ahead: 1.6 },
  { radius: 1.6, x: 6, seconds: 1.9, ahead: 1.2 },
  { radius: 3.2, x: 13, seconds: 2.6, ahead: 0.7 },
  { radius: 2.6, x: -11, seconds: 2.2, ahead: 0.2 },
];
const SCALE = 3;
/** So lange nach dem Aufruf der Seite fällt das Warten auf. Auch wer lange gewartet hat, bis hier etwas läuft, soll kein Aufblitzen sehen. */
const NOTICED_MS = 800;
const AT_LEAST_MS = 200;
export const waitMs = (sinceStart: number) => Math.max(AT_LEAST_MS, NOTICED_MS - sinceStart);
/** So lange blendet die Anzeige aus und alles andere ein, während der Vorhang aufgeht. */
const FADE_MS = 500;

/** Dunkelheit deckt vom ersten Bild an, sonst schimmert die Welt durch eine Ohnmacht. */
const COMES_WITH_WORLD = ":scope > :not(style, .loading, .intro, .rotate, .blackout, .vignette)";

/** Was erst mit der Welt Sinn ergibt: handeln, Fächer, Taschen, Menü. Wer schon losläuft, darf die Taste halten. */
const NEEDS_WORLD = /^(?:Space|Escape|Key[BCEIJK]|(?:Digit|Numpad)[1-9])$/;
export const needsWorld = (code: string) => NEEDS_WORLD.test(code);

export interface Loading {
  readonly node: HTMLElement;
  /** Es gibt noch keine Welt zu sehen. */
  isOpen(): boolean;
  /** Liefert, ob das Laden die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
}

/**
 * Blasen und ein Satz, bis die Welt zu sehen ist. Knöpfe und Anzeigen bleiben so lange verborgen. Sichtbar wird das erst,
 * wenn es spürbar dauert. Wann, steht im Stil: Der Browser zählt und bewegt auch weiter, während das Spiel mit Malen
 * beschäftigt ist. Fehlt `worldShown`, gibt es nichts zu laden.
 */
export function createLoading(root: HTMLElement, worldShown: WorldShown | undefined, signal: AbortSignal, onShown: () => void): Loading {
  const bubbles = BUBBLES.map(({ radius, x, seconds, ahead }, index) => {
    const bubble = pixelArt(drawBubble(radius), SCALE, "rising");
    // Auf ganze Bildpunkte, sonst werden die Ränder unscharf.
    setVar(bubble, "--x", `${x * SCALE - Math.round((bubble.width * SCALE) / 2)}px`);
    setVar(bubble, "--seconds", `${seconds}s`);
    setVar(bubble, "--ahead", `${-ahead}s`);
    setVar(bubble, "--rest", `${index * 5 * SCALE}px`);
    return bubble;
  });
  const node = el("div", "loading", el("div", "stream", ...bubbles), el("p", "", texts.loading));
  node.setAttribute("role", "status");
  setVar(node, "--wait", `${Math.round(waitMs(performance.now()))}ms`);
  let isOpen = worldShown !== undefined;

  root.classList.toggle("no-world", isOpen);
  node.classList.toggle("hidden", !isOpen);
  void worldShown?.then(() => {
    if (signal.aborted) return;
    isOpen = false;
    root.classList.remove("no-world");
    // Von da weg, wo die Anzeige gerade ist. War sie noch gar nicht zu sehen, soll sie nicht zum Schluss aufblitzen.
    node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }], { duration: 0.7 * FADE_MS, easing: "ease-in", fill: "forwards" });
    onShown();
    // Nicht über den Stil: Fenster und Hinweise haben dort eigene Bewegungen, die sonst danach noch einmal anfingen.
    for (const part of root.querySelectorAll(COMES_WITH_WORLD)) part.animate([{ opacity: 0 }, {}], { duration: FADE_MS, easing: "ease-out" });
    window.setTimeout(() => node.remove(), FADE_MS);
  });

  return {
    node,
    isOpen: () => isOpen,
    handleKey: ({ code }) => isOpen && needsWorld(code),
  };
}
