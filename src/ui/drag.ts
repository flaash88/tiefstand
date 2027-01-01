import type { ItemId, ItemPlace, PixelImage } from "../contracts";
import { el, pixelArt, setText } from "./dom";

/** So weit muss die Maus mit gedrückter Taste wandern, bis ein Klick zum Ziehen wird, in CSS-Bildpunkten. */
const PULL = 6;

/** Was an der Maus hängt. */
export interface Cargo {
  readonly item: ItemId;
  readonly count: number;
  /** Das Fach, aus dem es kommt. `null`: Es liegt nirgends, etwa ein Rezept oder ein Platz der Schnellleiste. */
  readonly from: ItemPlace | null;
  /** Der Platz der Schnellleiste, von dem es kommt. */
  readonly bar: number | null;
}

/** Ein Teil der Oberfläche, auf den man etwas ziehen kann. Die Teile werden der Reihe nach gefragt. */
export interface DropZone {
  /** Aus dem Klick wird ein Ziehen. */
  begin?(): void;
  /** Die Maus ist über `target`. Liefert, was beim Loslassen geschieht, und `null`, wenn sie nicht hier ist oder es nichts zu sagen gibt. */
  over(cargo: Cargo, target: Element | null): string | null;
  /** Losgelassen. Liefert, ob es hierher gehörte. */
  drop(cargo: Cargo, target: Element | null): boolean;
  /** Vorbei, mit oder ohne Ablegen. */
  end(): void;
}

export interface Drags {
  /** Das Ding unter der Maus. Es liegt über allem und nimmt keine Klicks. */
  readonly node: HTMLElement;
  addZone(zone: DropZone): void;
  /** Lässt sich von hier wegziehen. `cargo`: Was gerade da liegt, `isHalf` mit der rechten Taste. `null` heißt: nichts zu ziehen. */
  attach(source: HTMLElement, cargo: (isHalf: boolean) => Cargo | null): void;
  isActive(): boolean;
  cancel(): void;
  destroy(): void;
}

/** Ziehen mit der Maus. Der Browser hat dafür etwas Eigenes, aber mit verschwommenen Bildern und ohne Abbruch. */
export function createDrags(draw: (item: ItemId) => PixelImage): Drags {
  const label = el("span", "falls");
  const node = el("div", "carried-along hidden");
  const zones: DropZone[] = [];
  let held: { readonly source: HTMLElement; readonly cargo: Cargo; readonly x: number; readonly y: number; readonly pointer: number; readonly button: number } | null = null;
  let isPulling = false;

  const cancel = () => {
    const wasPulling = isPulling;
    held?.source.classList.remove("away", "halved");
    held = null;
    isPulling = false;
    if (!wasPulling) return;
    node.classList.add("hidden");
    document.documentElement.classList.remove("dragging");
    for (const zone of zones) zone.end();
  };
  const move = ({ pointerId, clientX, clientY, buttons }: PointerEvent) => {
    if (!held || pointerId !== held.pointer) return;
    // Außerhalb des Fensters losgelassen: Das hat uns niemand gesagt.
    if ((buttons & (held.button === 2 ? 2 : 1)) === 0) return cancel();
    const { cargo, source } = held;
    if (!isPulling) {
      if (Math.hypot(clientX - held.x, clientY - held.y) < PULL) return;
      isPulling = true;
      // Kein Klick mehr, auch wenn man über demselben Feld wieder loslässt.
      source.dispatchEvent(new PointerEvent("pointercancel"));
      for (const zone of zones) zone.begin?.();
      node.replaceChildren(pixelArt(draw(cargo.item), 4), ...(cargo.count > 1 ? [el("b", "", String(cargo.count))] : []), label);
      node.classList.remove("hidden");
      source.classList.add(held.button === 2 ? "halved" : "away");
      document.documentElement.classList.add("dragging");
    }
    node.style.transform = `translate(${Math.round(clientX)}px, ${Math.round(clientY)}px) translate(-50%, -50%)`;
    const target = document.elementFromPoint(clientX, clientY);
    // Alle hören es, damit auch aufhört zu leuchten, was die Maus eben verlassen hat.
    setText(label, zones.map((zone) => zone.over(cargo, target)).find((text) => text !== null) ?? "");
  };
  const drop = ({ pointerId, button, clientX, clientY }: PointerEvent) => {
    if (!held || pointerId !== held.pointer || button !== held.button) return;
    if (isPulling) {
      const { cargo } = held;
      const target = document.elementFromPoint(clientX, clientY);
      zones.some((zone) => zone.drop(cargo, target));
    }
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
    addZone: (zone) => void zones.push(zone),
    attach(source, cargo) {
      source.addEventListener("pointerdown", ({ button, pointerType, pointerId, clientX, clientY }) => {
        // Eine zweite Taste mitten im Ziehen ändert nichts daran, was man hält.
        if (pointerType !== "mouse" || (button !== 0 && button !== 2) || isPulling) return;
        const taken = cargo(button === 2);
        if (!taken) return;
        cancel();
        held = { source, cargo: taken, x: clientX, y: clientY, pointer: pointerId, button };
      });
    },
    destroy() {
      cancel();
      listeners.abort();
    },
  };
}
