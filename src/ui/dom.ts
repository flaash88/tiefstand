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

/** `scale`: So viele CSS-Pixel ist ein Grafikpixel groß. Immer ganzzahlig, sonst werden Pixel ungleich. */
export function pixelArt(image: PixelImage, scale: number, className = ""): HTMLCanvasElement {
  const canvas = el("canvas", `pixels ${className}`.trim());
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.style.width = `${image.width * scale}px`;
  canvas.style.height = `${image.height * scale}px`;
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Dieser Browser kann keine 2D-Grafik zeichnen");
  context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  return canvas;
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
