import type { GameHandle } from "../contracts";
import type { SoundControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap } from "./dom";
import { noisyText, typingMs } from "./noise";

/** So verrauscht klingt der erste Pegeldienst. */
const NOISE = 0.35;
const LINE_GAP_MS = 500;
/** Wasserlinie je Seite, als Anteil der Bildhöhe von oben. Mit jeder Seite sinkt das Meer. */
const TIDE = [44, 54, 62, 69, 76];

export interface Intro {
  readonly node: HTMLElement;
  /** Liefert, ob der Anfang die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

/** Der Titel in groben Pixeln: klein gezeichnet, auf ganze Pixel gerundet und erst im Browser vergrößert. */
function drawTitle(title: string): HTMLElement {
  const canvas = document.createElement("canvas");
  const font = "800 25px Inter, system-ui, sans-serif";
  const measure = canvas.getContext("2d");
  if (!measure) return el("h1", "", title);
  measure.font = font;
  canvas.width = Math.ceil(measure.measureText(title).width) + 2;
  canvas.height = 24;
  const context = canvas.getContext("2d");
  if (!context) return el("h1", "", title);
  context.font = font;
  context.fillStyle = "#f8ecd0";
  context.fillText(title, 1, 21);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 3; index < image.data.length; index += 4) image.data[index] = (image.data[index] ?? 0) > 120 ? 255 : 0;
  context.putImageData(image, 0, 0);
  const heading = el("h1", "", canvas);
  heading.setAttribute("aria-label", title);
  heading.style.setProperty("--signs", String(canvas.width));
  return heading;
}

/** Titel und Vorgeschichte, nur bei einem neuen Spiel. Solange steht die Welt still. */
export function createIntro(game: GameHandle, onDone: () => void, sound?: SoundControls): Intro | null {
  if (game.state.tick > 0) return null;
  const { pages, title, next, land, skip } = texts.intro;
  /** -1 ist der Titel. */
  let page = -1;
  let frame = 0;

  const text = el("div", "intro-text");
  const forward = button("choice main", next, el("span", "", next), el("kbd", "", texts.dialog.nextKey));
  const skipButton = button("skip", skip, skip, el("kbd", "", "Esc"));
  const node = el("div", "intro", text, el("div", "intro-sea", forward, skipButton));
  onTap(forward, advance);
  onTap(skipButton, finish);

  function show(): void {
    cancelAnimationFrame(frame);
    sound?.radio(null);
    node.style.setProperty("--tide", `${TIDE[Math.min(page + 1, TIDE.length - 1)]}%`);
    node.classList.toggle("on-title", page < 0);
    // Auf der letzten Seite gibt es nichts mehr zu überspringen.
    skipButton.classList.toggle("hidden", page === pages.length - 1);
    const current = pages[page];
    if (!current) {
      text.replaceChildren(drawTitle(title));
      return;
    }
    const lines = current.lines.map((line, index) => {
      const shown = el("p", "", line);
      shown.style.animationDelay = `${0.35 + index * 0.9}s`;
      return shown;
    });
    text.replaceChildren(...lines);
    if ("radio" in current && current.radio) playRadio(current.radio, 1400);
    const label = page === pages.length - 1 ? land : next;
    forward.setAttribute("aria-label", label);
    if (forward.firstElementChild) forward.firstElementChild.textContent = label;
  }

  function playRadio(lines: readonly string[], delay: number): void {
    const from = performance.now() + delay;
    let start = 0;
    const nodes = lines.map((line) => {
      const entry = { line, start, node: el("p", "intro-radio") };
      entry.node.setAttribute("aria-label", line);
      start += typingMs(line, NOISE) + LINE_GAP_MS;
      return entry;
    });
    text.append(...nodes.map((entry) => entry.node));
    const draw = () => {
      const now = performance.now() - from;
      for (const entry of nodes) entry.node.textContent = now < entry.start ? "\u00a0" : noisyText(entry.line, NOISE, now - entry.start) || "\u00a0";
      const line = nodes.findLast((entry) => now >= entry.start);
      const isReceiving = line !== undefined && now < line.start + typingMs(line.line, NOISE);
      sound?.radio(line && now < start - LINE_GAP_MS ? (isReceiving ? NOISE : 0) : null);
      if (now < start) frame = requestAnimationFrame(draw);
    };
    draw();
  }

  function advance(): void {
    page++;
    if (page < pages.length) show();
    else finish();
  }

  function finish(): void {
    if (node.classList.contains("leaving")) return;
    cancelAnimationFrame(frame);
    sound?.radio(null);
    node.classList.add("leaving");
    node.addEventListener("transitionend", () => node.remove(), { once: true });
    // Falls der Übergang ausfällt, etwa bei reduzierter Bewegung.
    window.setTimeout(() => node.remove(), 1500);
    game.setPaused(false);
    onDone();
  }

  game.setPaused(true);
  show();

  return {
    node,
    handleKey({ code, repeat, target }) {
      if (node.classList.contains("leaving")) return false;
      if (repeat) return true;
      // Ist ein Knopf mit Tab gewählt, bekommt er seine Tasten selbst.
      if (target instanceof HTMLButtonElement && (code === "Enter" || code === "Space")) return false;
      if (["KeyE", "Space", "Enter", "NumpadEnter", "ArrowRight", "KeyD"].includes(code)) advance();
      else if (code === "Escape") finish();
      else return /^(?:Key|Digit|Arrow)/.test(code);
      return true;
    },
    destroy: () => cancelAnimationFrame(frame),
  };
}
