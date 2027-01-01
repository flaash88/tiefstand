import type { PixelImage } from "../contracts";

type Child = Node | string;

/** Kurzform für `document.createElement` mit Klasse und Kindern. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: readonly Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export function button(className: string, label: string, ...children: readonly Child[]): HTMLButtonElement {
  const node = el("button", className, ...children);
  node.type = "button";
  node.setAttribute("aria-label", label);
  return node;
}

/** So weit darf der Finger beim Loslassen neben dem Knopf sein, in CSS-Pixeln. */
const TAP_SLACK = 10;

/**
 * Tipp auf einen Knopf. `click` reicht nicht: Steuert der andere Daumen gerade, schickt der Browser für den
 * zweiten Finger keines. Wer woanders aufkommt und hier loslässt, löst nichts aus.
 */
export function onTap(node: HTMLElement, handler: (isShift: boolean) => void): void {
  let finger: number | null = null;
  const isDisabled = () => node instanceof HTMLButtonElement && node.disabled;
  const end = () => {
    finger = null;
    node.classList.remove("down");
  };
  node.addEventListener("pointerdown", ({ pointerId, button: mouseButton }) => {
    if (isDisabled() || mouseButton !== 0) return;
    finger = pointerId;
    node.classList.add("down");
  });
  node.addEventListener("pointerup", ({ pointerId, clientX, clientY, shiftKey }) => {
    if (pointerId !== finger) return;
    end();
    const { left, right, top, bottom } = node.getBoundingClientRect();
    const isInside =
      clientX > left - TAP_SLACK && clientX < right + TAP_SLACK && clientY > top - TAP_SLACK && clientY < bottom + TAP_SLACK;
    if (isInside && !isDisabled()) handler(shiftKey);
  });
  // Kommt auch, wenn aus dem Tippen ein Scrollen wird.
  node.addEventListener("pointercancel", end);
  node.addEventListener("pointerleave", end);
  // Die Maus soll dem Knopf keinen Fokus geben, sonst drückt ihn danach die Leertaste, statt zu springen.
  node.addEventListener("mousedown", (event) => event.preventDefault());
  // Tastatur: `detail` ist nur dann 0, wenn kein Zeiger im Spiel war.
  node.addEventListener("click", ({ detail, shiftKey }) => {
    if (detail === 0) handler(shiftKey);
  });
}

const CONFIRM = new Set(["Space", "Enter", "NumpadEnter"]);

/** In einem Fenster bedient Leertaste oder Eingabe den gewählten Knopf und lässt die Figur in Ruhe. */
export function keepConfirmKeys(node: HTMLElement): void {
  node.addEventListener("keydown", (event) => {
    // Hat das Fenster selbst den Fokus und kein Knopf darin, gelten die Tasten des Spiels.
    if (!CONFIRM.has(event.code) || !(event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement)) return;
    event.stopPropagation();
    if (event.repeat) event.preventDefault();
  });
}

/** Nimmt einem Knopf den Fokus. Sonst löst die Leertaste nach dem Schließen den unsichtbaren Knopf aus, statt zu springen. */
export function dropFocus(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** Tab geht in einem Fenster im Kreis, nie in eines dahinter. Liefert, ob der Schritt damit schon getan ist. */
export function keepFocusIn(box: HTMLElement, isBack: boolean): boolean {
  const stops = [...box.querySelectorAll<HTMLElement>("button:enabled, input:enabled")].filter((part) => part.offsetParent !== null && part.tabIndex >= 0);
  const { activeElement } = document;
  const ahead = isBack ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  // Den Fokus kann auch ein Stück Text haben, das sich rollen lässt. Kommt danach kein Knopf mehr, geht es vorn weiter.
  const isNextInside = activeElement !== null && box.contains(activeElement) && stops.some((stop) => (activeElement.compareDocumentPosition(stop) & ahead) !== 0 && !stop.contains(activeElement));
  if (isNextInside) return false;
  (isBack ? stops.at(-1) : stops[0])?.focus();
  return true;
}

/**
 * `scale`: So viele CSS-Pixel ist ein Grafikpixel groß. Immer ganzzahlig, sonst werden Pixel ungleich. In Fenstern, die mit der
 * Größe der Anzeige wachsen, rückt das Stylesheet ihn auf ganze Bildpunkte des Geräts (`--p3` für drei, siehe size.ts).
 */
export function pixelArt(image: PixelImage, scale: number, className = ""): HTMLCanvasElement {
  const canvas = el("canvas", `pixels ${className}`.trim());
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.style.width = `calc(${image.width} * var(--p${scale}, ${scale}px))`;
  canvas.style.height = `calc(${image.height} * var(--p${scale}, ${scale}px))`;
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Dieser Browser kann keine 2D-Grafik zeichnen");
  context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  return canvas;
}

/** Wie `pixelArt`, aber wie groß ein Punkt ist, entscheidet das Stylesheet mit `--dot`. */
export function sizedArt(image: PixelImage, className: string): HTMLCanvasElement {
  const canvas = pixelArt(image, 1, className);
  canvas.style.width = `calc(${image.width} * var(--dot))`;
  canvas.style.height = `calc(${image.height} * var(--dot))`;
  return canvas;
}

export const onRightClick = (node: HTMLElement, act: () => void) =>
  node.addEventListener("pointerdown", (event) => {
    if (event.button === 2) act();
  });

/** Ein kurzer Rechtsklick. Er zählt erst beim Loslassen, denn mit der rechten Taste zieht man auch. */
export function onRightTap(node: HTMLElement, act: () => void): void {
  let isDown = false;
  node.addEventListener("pointerdown", (event) => void (isDown = event.button === 2));
  for (const type of ["pointercancel", "pointerleave"]) node.addEventListener(type, () => void (isDown = false));
  node.addEventListener("pointerup", (event) => {
    if (event.button === 2 && isDown) act();
    isDown = false;
  });
}

/** Schreibt nur, wenn sich etwas geändert hat. So darf die Anzeige jedes Bild nachsehen, ohne den Browser zu beschäftigen. */
export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function setVar(node: HTMLElement, name: `--${string}`, value: string): void {
  if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
}

/** Spielt eine CSS-Animation von vorn, auch wenn sie gerade läuft. */
export function replay(node: HTMLElement, className: string): void {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}
