import type { GameHandle } from "../contracts";
import type { LocateWorld, SoundControls, WorldShown } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { watchPresence } from "../engine/presence";
import { viewOf } from "../engine/view";
import { button, el, onTap } from "./dom";
import { type FilmOrder, OPENING_SECONDS, type Frame } from "./opening/film";
import { subtitleAt } from "./opening/subtitles";

/**
 * Sobald man mehr als das Haus sieht, läuft die Welt an, denn Wasser und Rauch sollen sich bewegen. Früher geht es nicht:
 * Nach fünf Sekunden springt die Uhr auf 16:40, und das Spiel soll um 16:30 beginnen.
 */
const WORLD_STARTS_AT = OPENING_SECONDS - 4.9;
/** Diese Tasten gehören dem Spiel und tun hier nichts. Alle anderen behält der Browser. */
const PLAYS = /^(?:Key|Digit|Numpad|Arrow|Shift|Space|Enter)/;
const LEAVE_MS = 700;

export interface Intro {
  readonly node: HTMLElement;
  /** Das erste Bild ist da, oder es kommt keines mehr. */
  readonly ready: Promise<void>;
  /** Der Film läuft noch. */
  isOpen(): boolean;
  /** Liefert, ob der Anfang die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

export interface IntroOptions {
  readonly game: GameHandle;
  readonly root: HTMLElement;
  /** Genau einmal, egal ob zu Ende geschaut oder übersprungen. */
  readonly onDone: () => void;
  readonly sound?: SoundControls | undefined;
  readonly locate?: LocateWorld | undefined;
  readonly worldShown?: WorldShown | undefined;
}

/** Die Eröffnung, nur bei einem neuen Spiel. Sie endet genau in der Spielansicht, die unter ihr schon läuft. */
export function createIntro({ game, root, onDone, sound, locate, worldShown }: IntroOptions): Intro | null {
  if (game.state.tick > 0) return null;
  // Ohne eigene Zeichenfläche für den Worker geht es gleich im Hafen los.
  if (!("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return null;
  const { lines, skip } = texts.intro;
  const canvas = el("canvas", "intro-film");
  const line = el("p", "intro-line");
  line.style.opacity = "0";
  const skipButton = button("skip", skip, skip, el("kbd", "", texts.bag.closeKey));
  const node = el("div", "intro waiting", canvas, line, skipButton);
  node.setAttribute("aria-label", lines.flat().join(" "));
  onTap(skipButton, finish);

  let isOver = false;
  let isWorldRunning = false;
  let watching = 0;
  let sent = "";

  let isReady: (() => void) | undefined;
  const ready = new Promise<void>((resolve) => {
    isReady = resolve;
  });
  const film = new Worker(new URL("./opening/film.worker.ts", import.meta.url), { type: "module", name: "opening" });
  const order = (message: FilmOrder) => film.postMessage(message, {});
  // Lässt sich der Film nicht zeigen, soll niemand vor einem dunklen Bild sitzen.
  film.addEventListener("error", finish);
  film.addEventListener("message", ({ data }: MessageEvent<number>) => follow(data));
  const surface = canvas.transferControlToOffscreen();
  film.postMessage({ kind: "canvas", canvas: surface }, { transfer: [surface] });

  let isPresent = watchPresence(window, (present) => {
    isPresent = present;
    if (!isOver) order({ kind: "run", isRunning: present });
  });
  order({ kind: "run", isRunning: isPresent });
  void worldShown?.then(() => order({ kind: "worldReady" }));
  if (!worldShown) order({ kind: "worldReady" });

  /** Liegt bildpunktgenau über dem Spiel. Sonst spränge die Welt, wenn der Nebel weg ist. */
  function measure(): void {
    if (isOver) return;
    const { width, height } = root.getBoundingClientRect();
    const density = window.devicePixelRatio || 1;
    const { cssPixel, zoom } = viewOf(width, height, density);
    const place = locate?.() ?? null;
    const pixel = cssPixel * zoom * density;
    const frame: Frame = {
      width: Math.max(1, Math.round(width * density)),
      height: Math.max(1, Math.round(height * density)),
      zoom: Math.max(1, Math.round(pixel)),
      world: place && { x: place.left * density, y: place.top * density },
    };
    const next = JSON.stringify(frame);
    if (next !== sent) order({ kind: "frame", frame });
    sent = next;
    watching = requestAnimationFrame(measure);
  }

  function follow(seconds: number): void {
    if (isOver) return;
    // Das allererste Bild ist gemeldet, bevor der Browser es zeigt. Es ist genauso dunkel, also wartet der Hintergrund eines länger.
    if (seconds > 0) node.classList.remove("waiting");
    isReady?.();
    sound?.opening?.(seconds);
    const shown = subtitleAt(lines, seconds);
    if (shown && line.textContent !== shown.text) line.textContent = shown.text;
    line.classList.toggle("on-air", shown?.isRadio ?? false);
    line.style.opacity = String(shown?.alpha ?? 0);
    // Zum Schluss gibt es nichts mehr zu überspringen.
    skipButton.classList.toggle("hidden", seconds > OPENING_SECONDS - 2);
    if (seconds >= WORLD_STARTS_AT) startWorld();
    if (seconds >= OPENING_SECONDS) finish();
  }

  function startWorld(): void {
    if (isWorldRunning) return;
    isWorldRunning = true;
    game.setPaused(false);
  }

  function finish(): void {
    if (isOver) return;
    isOver = true;
    isReady?.();
    sound?.opening?.(null);
    order({ kind: "stop" });
    cancelAnimationFrame(watching);
    startWorld();
    root.classList.remove("opening");
    node.classList.add("leaving");
    const leave = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LEAVE_MS, easing: "ease-in", fill: "forwards" });
    leave.addEventListener("finish", remove);
    // Die Anzeigen kommen erst jetzt dazu, sanft, damit das Bild selbst nicht springt.
    for (const part of root.querySelectorAll(":scope > :not(style, .loading, .intro, .rotate, .blackout, .vignette)")) {
      part.animate([{ opacity: 0 }, {}], { duration: LEAVE_MS, easing: "ease-out" });
    }
    onDone();
  }

  function remove(): void {
    film.terminate();
    node.remove();
  }

  game.setPaused(true);
  root.classList.add("opening");
  measure();

  return {
    node,
    ready,
    isOpen: () => !isOver,
    handleKey({ code, repeat }) {
      // Ein hastiges zweites Esc soll nicht gleich das Menü öffnen.
      if (isOver) return code === "Escape" && node.isConnected;
      const isOnSkip = document.activeElement === skipButton && /^(?:Enter|NumpadEnter|Space)$/.test(code);
      if (code === "Tab") skipButton.focus();
      else if (code === "Escape" || isOnSkip) {
        if (!repeat) finish();
      } else return PLAYS.test(code);
      return true;
    },
    destroy() {
      isOver = true;
      cancelAnimationFrame(watching);
        sound?.opening?.(null);
      film.terminate();
      root.classList.remove("opening");
    },
  };
}
