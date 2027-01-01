import { STEP_SECONDS, TILE_SIZE, type ActorId, type GameHandle, type PixelImage } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { Canvas, hash, mix } from "../art/stilprobe/pixels";
import type { Calm } from "./calm";
import { el } from "./dom";
import { liftOver, snap, toScreen, type Box } from "./place";
import { createWounds, DRAIN_SECONDS, drainedAt, trailOf, type WoundView } from "./wounds";

/** Abstand des Balkens zum Kopf, in Bildpunkten der Welt. */
const ABOVE = 5;
/** Schmal, aber breit genug, dass man auch bei Kleinen einen Treffer sieht. */
const [NARROW, WIDE] = [18, 64];
/** Ausschlag nach einem Treffer, in Bildpunkten der Welt, je Bild von so vielen Sekunden. */
const SHAKE = [2, -2, 1, -1, 1];
const SHAKE_SECONDS = 0.04;

/** Höhe des Balkens innen. Darüber ragen Kristalle, darunter tropft und bröckelt es. */
const [LIFE_ROWS, ABOVE_ROWS, BELOW_ROWS] = [4, 3, 5];

export const INK = 0x08131b;
export const EMPTY = 0x2c2a30;
export const LIFE = [0xff9468, 0xe2543a, 0xe2543a, 0xb23a2a];
export const LOST = 0xf4fbff;
/** Unter der Kruste kostet ein Treffer wenig. Das Verlorene ist dort rot, sonst sähe es aus wie noch mehr Salz. */
export const LOST_CRUSTED = 0xff7a52;
export const SALT = 0xd9ceb0;
export const SALT_LIGHT = 0xfdf6e2;
export const SALT_DARK = 0xa3987a;
const SALT_WET = 0x9fd8dc;
const CRACK = 0x4a2622;

/** Zuerst sieht man die Risse ganz, dann fallen die Stücke. */
const CRACK_SECONDS = 0.22;
const FALL_SECONDS = 0.45;
/** So lange dauert es, bis eine gebrochene Kruste weg ist. */
export const BREAK_SECONDS = CRACK_SECONDS + FALL_SECONDS;
const FALL_SPEED = 48;
const MELT_SECONDS = 0.75;
const GROW_SECONDS = 0.5;

export type LifebarLook = Pick<WoundView, "width" | "health" | "max" | "before" | "crust" | "secondsSinceHit">;

/** Zwischen zwei Rissen liegt ein Stück. `hits`: So viele schwere Treffer hat sie schon. */
const cracksAt = (length: number, hits: number, total: number): readonly number[] => {
  const count = Math.max(2, Math.round((length / 7) * (hits / total)));
  return hits === 0 ? [] : Array.from({ length: count }, (_, index) => Math.round(((index + 0.5) * length) / count));
};
/** So hoch steht das Salz an dieser Stelle über den Rand. Je zwei Punkte breit und ungleich, sonst sieht es aus wie ein Kamm. */
const crystalAt = (x: number) => {
  const lump = hash(x >> 1, 2, 71);
  return lump > 0.8 ? 2 : lump > 0.45 ? 1 : 0;
};
/** Ein Riss springt von Zeile zu Zeile. */
const zigzag = (row: number) => (Math.abs(row) % 2 === 0 ? 0 : 1);

/**
 * Das Salz auf dem Leben. Es reicht so weit wie das Leben, oben stehen Kristalle heraus, unten schaut an manchen Stellen das Rot
 * hervor. `left` und `top` sind die erste Spalte und Zeile im Balken, `rows` seine Höhe innen.
 */
export function paintSalt(canvas: Canvas, { left: start, top, length, rows }: { readonly left: number; readonly top: number; readonly length: number; readonly rows: number }, { left, total, change }: NonNullable<WoundView["crust"]>): void {
  const isBreaking = change?.kind === "broken" && change.seconds < BREAK_SECONDS;
  const isMelting = change?.kind === "dissolved" && change.seconds < MELT_SECONDS;
  if (left === 0 && !isBreaking && !isMelting) return;
  const seconds = change?.seconds ?? 0;
  const cracks = left === 0 && isBreaking ? cracksAt(length, total, total) : cracksAt(length, isMelting ? 0 : total - left, total);
  const fallen = isBreaking ? Math.max(0, seconds - CRACK_SECONDS) : 0;
  const melted = isMelting ? seconds / MELT_SECONDS : 0;
  const grown = change?.kind === "returned" ? Math.min(1, seconds / GROW_SECONDS) : 1;

  for (let x = 0; x < length; x++) {
    if (hash(x, 1, 71) > grown) continue;
    const piece = cracks.filter((crack) => crack < x).length;
    const drop = Math.round(fallen * fallen * FALL_SPEED * (0.7 + 0.6 * hash(piece, 3, 71)) + fallen * 8);
    // Beim Zerfließen sinkt die Oberkante, an manchen Stellen schneller, und unten hängen Tropfen heraus.
    const sunk = Math.round(melted * (rows + 2) * (0.7 + 0.6 * hash(x, 4, 71)));
    // Zuletzt reißt der Rest in einzelne Tropfen auf.
    if (hash(x >> 1, 7, 71) < melted * 2.2 - 1.2) continue;
    const run = hash(x >> 1, 5, 71) > 0.55 ? Math.round(melted * BELOW_ROWS * 1.4) : 0;
    const first = (isMelting ? 0 : -crystalAt(x)) + sunk;
    const last = rows - (hash(x, 6, 71) > 0.7 ? 2 : 1) + run;
    for (let row = first; row <= last; row++) {
      // Im Riss leuchtet das Rot durch, daneben liegt sein Schatten.
      if (cracks.some((crack) => crack + zigzag(row) === x)) {
        if (row < 0) canvas.set(start + x, top + row + drop, INK);
        continue;
      }
      const isShaded = cracks.some((crack) => crack + zigzag(row) === x - 1);
      const dry = isShaded ? CRACK : row <= 0 ? SALT_LIGHT : row === last ? SALT_DARK : SALT;
      canvas.set(start + x, top + row + drop, isMelting ? mix(dry, SALT_WET, 0.35 + 0.65 * melted) : dry);
    }
  }
}

/** Ein Balken fürs Leben. Solange die Kruste schützt, liegt sie als Salz darauf. */
export function drawLifebar({ width, health, max, before, crust, secondsSinceHit }: LifebarLook): PixelImage {
  const inner = Math.min(WIDE, Math.max(NARROW, Math.round(width * TILE_SIZE)));
  const canvas = new Canvas(inner + 2, ABOVE_ROWS + LIFE_ROWS + 2 + BELOW_ROWS);
  const top = ABOVE_ROWS + 1;
  canvas.rect(0, top - 1, inner + 2, LIFE_ROWS + 2, INK);

  // Wer noch lebt, hat immer noch einen Punkt.
  const filled = health <= 0 ? 0 : Math.max(1, Math.round((health / max) * inner));
  const trail = Math.round((trailOf({ health, before, secondsSinceHit }) / max) * inner);
  // Der Schlag, der sie bricht, trifft noch durch sie hindurch. Darum platzt sie auch dort ab, wo eben noch Leben war.
  const isBreaking = crust?.change?.kind === "broken" && crust.change.seconds < BREAK_SECONDS;
  const isCrusted = crust !== null && (crust.left > 0 || isBreaking);
  canvas.rect(1, top, inner, LIFE_ROWS, EMPTY);
  if (trail > filled) canvas.rect(1 + filled, top, trail - filled, LIFE_ROWS, mix(isCrusted ? LOST_CRUSTED : LOST, LIFE[1] ?? 0, drainedAt(secondsSinceHit) * 0.6));
  if (filled > 0) for (const [row, color] of LIFE.entries()) canvas.rect(1, top + row, filled, 1, color);
  if (crust) {
    paintSalt(canvas, { left: 1, top, length: isBreaking ? Math.round((before / max) * inner) : filled, rows: LIFE_ROWS }, crust);
    canvas.outline(INK);
  }
  return canvas.toImage();
}

export const shakeAt = (secondsSinceHit: number): number => SHAKE[Math.floor(secondsSinceHit / SHAKE_SECONDS)] ?? 0;

export interface Lifebars {
  readonly node: HTMLElement;
  /** Wo gerade Balken stehen. */
  boxes(): readonly Box[];
  update(): void;
  destroy(): void;
}

interface Bar {
  readonly canvas: HTMLCanvasElement;
  look: string;
}

/** Ein schmaler Balken über jedem Gestrandeten, den eben jemand getroffen hat. Ohne Zahlen. */
export function createLifebars(game: GameHandle, settings: Pick<Calm, "isOn">, locate?: LocateWorld): Lifebars {
  const wounds = createWounds(game.content);
  const node = el("div", "lifebars");
  node.setAttribute("aria-hidden", "true");
  const bars = new Map<ActorId, Bar>();
  let placed: Box[] = [];
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const now = () => game.state.tick * STEP_SECONDS;
  const stopListening = [
    game.events.on("strandedHit", (hit) => wounds.hit(hit, now())),
    game.events.on("crustChanged", (event) => wounds.crustChanged(event, now())),
  ];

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
    // Ohne Bewegung ist das Salz einfach da oder weg.
    const crust = view.crust && calm.matches ? { ...view.crust, change: null } : view.crust;
    const look = JSON.stringify([view.health, crust, isDraining ? view.secondsSinceHit : null]);
    if (look !== bar.look) {
      bar.look = look;
      const image = drawLifebar({ ...view, crust });
      if (canvas.width !== image.width) canvas.width = image.width;
      if (canvas.height !== image.height) canvas.height = image.height;
      canvas.getContext("2d")?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
    }
    const dot = at.tile / TILE_SIZE;
    const [width, height] = [canvas.width * dot, canvas.height * dot];
    const [left, bottom] = [at.x - width / 2, at.y - (ABOVE - BELOW_ROWS) * dot];
    const top = bottom - height - liftOver({ left, right: left + width, top: bottom - height, bottom }, others);
    others.push({ left, right: left + width, top: top - dot, bottom: top + height });
    const shake = settings.isOn() ? 0 : shakeAt(view.secondsSinceHit) * dot;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.transform = `translate(${snap(left + shake)}px, ${snap(top)}px)`;
  };

  return {
    node,
    boxes: () => placed,
    update() {
      const views = wounds.views(game.state, now());
      placed = [];
      for (const view of views) show(view, placed);
      if (views.length === bars.size) return;
      for (const [id, { canvas }] of bars) {
        if (views.some((view) => view.id === id)) continue;
        canvas.remove();
        bars.delete(id);
      }
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
