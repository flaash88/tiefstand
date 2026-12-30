import type { ItemId, PixelImage } from "../contracts";
import { el, pixelArt } from "./dom";

/** So weit muss die Maus mit gedrückter Taste wandern, bis ein Klick zum Ziehen wird, in CSS-Bildpunkten. */
const PULL = 6;

export interface DragOptions {
  draw(item: ItemId): PixelImage;
  /** Zieht gerade jemand, und worüber ist die Maus? */
  onMove(item: ItemId, target: Element | null): void;
  /** Losgelassen. `from`: Der Platz, von dem es kam, oder `null` für alles aus dem Fenster. */
  onDrop(item: ItemId, from: number | null, target: Element | null): void;
  /** Vorbei, mit oder ohne Ablegen. */
  onEnd(): void;
}

export interface Drags {
  /** Das Ding unter der Maus. Es liegt über allem und nimmt keine Klicks. */
  readonly node: HTMLElement;
  /** Lässt sich von hier wegziehen. `item`: Was gerade da liegt, `null` heißt: nichts zu ziehen. */
  attach(source: HTMLElement, item: () => ItemId | null, from?: number): void;
  isActive(): boolean;
  cancel(): void;
  destroy(): void;
}

/** Ziehen mit der Maus. Der Browser hat dafür etwas Eigenes, aber mit verschwommenen Bildern und ohne Abbruch. */
export function createDrags({ draw, onMove, onDrop, onEnd }: DragOptions): Drags {
  const node = el("div", "carried-along hidden");
  let held: { readonly source: HTMLElement; readonly item: ItemId; readonly from: number | null; readonly x: number; readonly y: number; readonly pointer: number } | null = null;
  let isPulling = false;

  const cancel = () => {
    const wasPulling = isPulling;
    held?.source.classList.remove("away");
    held = null;
    isPulling = false;
    if (!wasPulling) return;
    node.classList.add("hidden");
    document.documentElement.classList.remove("dragging");
    onEnd();
  };
  const move = ({ pointerId, clientX, clientY, buttons }: PointerEvent) => {
    if (!held || pointerId !== held.pointer) return;
    // Außerhalb des Fensters losgelassen: Das hat uns niemand gesagt.
    if ((buttons & 1) === 0) return cancel();
    if (!isPulling) {
      if (Math.hypot(clientX - held.x, clientY - held.y) < PULL) return;
      isPulling = true;
      // Kein Klick mehr, auch wenn man über demselben Feld wieder loslässt.
      held.source.dispatchEvent(new PointerEvent("pointercancel"));
      node.replaceChildren(pixelArt(draw(held.item), 4));
      node.classList.remove("hidden");
      held.source.classList.add("away");
      document.documentElement.classList.add("dragging");
    }
    node.style.transform = `translate(${Math.round(clientX)}px, ${Math.round(clientY)}px) translate(-50%, -50%)`;
    onMove(held.item, document.elementFromPoint(clientX, clientY));
  };
  const drop = ({ pointerId, button, clientX, clientY }: PointerEvent) => {
    if (!held || pointerId !== held.pointer || button !== 0) return;
    if (isPulling) onDrop(held.item, held.from, document.elementFromPoint(clientX, clientY));
    cancel();
  };
  const listeners = new AbortController();
  const { signal } = listeners;
  window.addEventListener("pointermove", move, { signal });
  window.addEventListener("pointerup", drop, { signal, capture: true });
  window.addEventListener("pointercancel", cancel, { signal });
  window.addEventListener("blur", cancel, { signal });

  return {
    node,
    cancel,
    isActive: () => isPulling,
    attach(source, item, from) {
      source.addEventListener("pointerdown", ({ button, pointerType, pointerId, clientX, clientY }) => {
        const id = item();
        if (button !== 0 || pointerType !== "mouse" || id === null) return;
        cancel();
        held = { source, item: id, from: from ?? null, x: clientX, y: clientY, pointer: pointerId };
      });
    },
    destroy() {
      cancel();
      listeners.abort();
    },
  };
}
