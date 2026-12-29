import { STEP_SECONDS, TILE_SIZE, type ActorId, type GameHandle, type PixelImage } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { Canvas, mix } from "../art/stilprobe/pixels";
import { el } from "./dom";
import { liftOver, snap, toScreen, type Box } from "./place";
import { createWounds, DRAIN_SECONDS, type WoundView } from "./wounds";

/** Abstand zum Kopf, in Bildpunkten der Welt. */
const ABOVE = 5;
/** Schmal, aber breit genug, dass man auch bei Kleinen einen Treffer sieht. */
const [NARROW, WIDE] = [18, 64];
/** So lange steht der verlorene Teil hell da, bevor er wegrinnt, in Sekunden. */
const HOLD_SECONDS = 0.12;
/** Ausschlag nach einem Treffer, in Bildpunkten der Welt, je Bild von so vielen Sekunden. */
const SHAKE = [2, -2, 1, -1, 1];
const SHAKE_SECONDS = 0.04;

const INK = 0x08131b;
const EMPTY = 0x22343e;
const LIFE = 0x4fb3c4;
const LIFE_LIGHT = 0x9fe0e2;
const LOST = 0xf4fbff;
const CRUST = 0xb9ad8c;
const CRUST_LIGHT = 0xf0e6cc;
const CRUST_GONE = 0x3c4a50;

export type LifebarLook = Pick<WoundView, "width" | "health" | "max" | "before" | "crust" | "secondsSinceHit">;

/** Unten das Leben, darüber je ein Stück Kruste für jeden schweren Treffer, den sie noch hält. */
export function drawLifebar({ width, health, max, before, crust, secondsSinceHit }: LifebarLook): PixelImage {
  const inner = Math.min(WIDE, Math.max(NARROW, Math.round(width * TILE_SIZE)));
  const top = crust ? 4 : 1;
  const canvas = new Canvas(inner + 2, top + 4);
  canvas.rect(0, 0, inner + 2, top + 4, INK);

  if (crust) {
    // Jedes Stück gleich breit, dazwischen ein dunkler Punkt. Der Rest geht an das letzte.
    const piece = Math.floor((inner + 1) / crust.total);
    for (let index = 0; index < crust.total; index++) {
      const left = 1 + index * piece;
      const length = index === crust.total - 1 ? inner + 1 - left : piece - 1;
      const isWhole = index < crust.left;
      canvas.rect(left, 1, length, 2, isWhole ? CRUST : CRUST_GONE);
      if (isWhole) canvas.rect(left, 1, length, 1, CRUST_LIGHT);
    }
  }

  // Wer noch lebt, hat immer noch einen Punkt.
  const filled = health <= 0 ? 0 : Math.max(1, Math.round((health / max) * inner));
  const drained = Math.min(1, Math.max(0, (secondsSinceHit - HOLD_SECONDS) / (DRAIN_SECONDS - HOLD_SECONDS)));
  const trail = Math.round((Math.max(health, before - (before - health) * drained) / max) * inner);
  canvas.rect(1, top, inner, 3, EMPTY);
  if (trail > filled) canvas.rect(1 + filled, top, trail - filled, 3, mix(LOST, LIFE, drained * 0.6));
  if (filled > 0) {
    canvas.rect(1, top, filled, 3, LIFE);
    canvas.rect(1, top, filled, 1, LIFE_LIGHT);
  }
  return canvas.toImage();
}

export const shakeAt = (secondsSinceHit: number): number => SHAKE[Math.floor(secondsSinceHit / SHAKE_SECONDS)] ?? 0;

export interface Lifebars {
  readonly node: HTMLElement;
  update(): void;
  destroy(): void;
}

interface Bar {
  readonly canvas: HTMLCanvasElement;
  look: string;
}

/** Ein schmaler Balken über jedem Gestrandeten, den eben jemand getroffen hat. Ohne Zahlen. */
export function createLifebars(game: GameHandle, locate?: LocateWorld): Lifebars {
  const wounds = createWounds(game.content);
  const node = el("div", "lifebars");
  node.setAttribute("aria-hidden", "true");
  const bars = new Map<ActorId, Bar>();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const now = () => game.state.tick * STEP_SECONDS;
  const stopListening = game.events.on("strandedHit", (hit) => wounds.hit(hit, now()));

  const barFor = (id: ActorId): Bar => {
    const known = bars.get(id);
    if (known) return known;
    const bar: Bar = { canvas: el("canvas"), look: "" };
    bars.set(id, bar);
    node.append(bar.canvas);
    return bar;
  };

  /** `others`: Balken, die schon stehen. Zwei nebeneinander liegen nie aufeinander. */
  const show = (view: WoundView, others: Box[]) => {
    const bar = barFor(view.id);
    const { canvas } = bar;
    const at = toScreen(locate, view.at);
    canvas.classList.toggle("hidden", at === null);
    if (!at) return;
    const isDraining = view.secondsSinceHit < DRAIN_SECONDS;
    const look = JSON.stringify([view.health, view.crust, isDraining ? view.secondsSinceHit : null]);
    if (look !== bar.look) {
      bar.look = look;
      const image = drawLifebar(view);
      if (canvas.width !== image.width) canvas.width = image.width;
      if (canvas.height !== image.height) canvas.height = image.height;
      canvas.getContext("2d")?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
    }
    const dot = at.tile / TILE_SIZE;
    const [width, height] = [canvas.width * dot, canvas.height * dot];
    const [left, bottom] = [at.x - width / 2, at.y - ABOVE * dot];
    const top = bottom - height - liftOver({ left, right: left + width, top: bottom - height, bottom }, others);
    others.push({ left, right: left + width, top: top - dot, bottom: top + height });
    const shake = calm.matches ? 0 : shakeAt(view.secondsSinceHit) * dot;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.transform = `translate(${snap(left + shake)}px, ${snap(top)}px)`;
  };

  return {
    node,
    update() {
      const views = wounds.views(game.state, now());
      const placed: Box[] = [];
      for (const view of views) show(view, placed);
      if (views.length === bars.size) return;
      for (const [id, { canvas }] of bars) {
        if (views.some((view) => view.id === id)) continue;
        canvas.remove();
        bars.delete(id);
      }
    },
    destroy: stopListening,
  };
}
