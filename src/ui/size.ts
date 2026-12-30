import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, setVar } from "./dom";
import { letterSize, LETTER_SIZES, wholePixels } from "./lettering";

const KEY = "tiefstand.anzeige";
/** So viel größer oder kleiner als normal. */
const ZOOM = { small: 0.875, normal: 1, large: 1.25 } as const;
export type DisplaySize = keyof typeof ZOOM;
const SIZES = Object.keys(ZOOM) as readonly DisplaySize[];
/** So viel Platz braucht die Oberfläche mindestens. In einem kleineren Fenster wächst sie weniger, statt übereinanderzuliegen. */
const ROOM = { width: 1080, height: 610 } as const;
/** Bleibt bei der gewählten Größe weniger übrig, rücken Tasche und Craften enger zusammen (`data-tight`). */
const TIGHT = { width: 1240, height: 680 } as const;
/** So groß kann ein Punkt gemalter Bilder in den Stylesheets sein: `--p3` sind drei Bildpunkte. */
const DOTS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const zoomFor = (size: DisplaySize, width: number, height: number) => (size === "large" ? Math.max(1, Math.min(ZOOM.large, width / ROOM.width, height / ROOM.height)) : ZOOM[size]);

type Shelf = Pick<Storage, "getItem" | "setItem">;

/** Die Wahl gehört zum Gerät, nicht zum Spielstand. Ohne Speicher (privates Fenster) gilt sie bis zum Neuladen. */
export function createSizeChoice(storage: () => Shelf): { read(): DisplaySize; write(next: DisplaySize): void } {
  let now: DisplaySize = "normal";
  try {
    const saved = storage().getItem(KEY);
    now = SIZES.find((size) => size === saved) ?? now;
  } catch {}
  return {
    read: () => now,
    write(next) {
      now = next;
      try {
        storage().setItem(KEY, next);
      } catch {}
    },
  };
}

/**
 * Abschnitt „Größe der Anzeige“ in den Einstellungen. Das Stylesheet vergrößert damit alle Fenster und Anzeigen am PC (`--zoom`).
 * Pixelschrift und gemalte Bilder rasten dabei auf ganzen Bildpunkten des Geräts ein, sonst würden sie unscharf.
 */
export function createSizePanel(root: HTMLElement, signal: AbortSignal): HTMLElement {
  const choice = createSizeChoice(() => localStorage);
  const apply = () => {
    const zoom = zoomFor(choice.read(), window.innerWidth, window.innerHeight);
    const density = window.devicePixelRatio * zoom;
    root.dataset.size = choice.read();
    root.toggleAttribute("data-tight", window.innerWidth / zoom < TIGHT.width || window.innerHeight / zoom < TIGHT.height);
    setVar(root, "--zoom", String(zoom));
    for (const size of LETTER_SIZES) setVar(root, `--zoomed-t${size}`, `${letterSize(size, density)}px`);
    for (const dot of DOTS) setVar(root, `--zoomed-p${dot}`, `${wholePixels(dot, density)}px`);
  };
  window.addEventListener("resize", apply, { signal });

  const { title, levels } = texts.pause.size;
  const choices = SIZES.map((id) => {
    const node = button("size-choice", levels[id], levels[id]);
    node.setAttribute("role", "radio");
    onTap(node, () => {
      choice.write(id);
      show();
      // Die Seite ist jetzt anders hoch. Die Wahl soll im Bild bleiben.
      node.scrollIntoView({ block: "nearest" });
    });
    return { id, node };
  });
  const show = () => {
    for (const { id, node } of choices) node.setAttribute("aria-checked", String(id === choice.read()));
    apply();
  };
  show();
  const group = el("div", "size-choices", ...choices.map(({ node }) => node));
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", title);
  return el("div", "size", el("h2", "", title), group);
}
