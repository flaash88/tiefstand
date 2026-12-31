/** Eddas Kreidestrich: wo das Wasser nach der nächsten Schleuse steht, siehe SPIELBUCH.md, Abschnitt 6. */
import { TILE_SIZE, type GameHandle } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { createWaterline, type Waterline } from "../core/waterline";
import { hashAt, noiseAt } from "./chartInk";
import { el } from "./dom";
import { snap } from "./place";

const KEY = "tiefstand.kreidestrich";

export interface Chalk {
  /** Der Strich, wie man ihn sieht. `null`: Es gibt keinen, oder er ist weggewischt. */
  line(): Waterline | null;
  /** Der Strich, auch wenn ihn jemand weggewischt hat. */
  drawn(): Waterline | null;
  isWiped(): boolean;
  toggle(): void;
  /** Einmal pro Bild, auch unter der Karte. Der Kern rechnet je Aufruf ein Stück. */
  update(): void;
}

/** Ein Strich und ein Schalter für die Welt und die Karte. Die Wahl gehört zum Gerät, nicht zum Spielstand. */
export function createChalk(game: Pick<GameHandle, "content" | "state">, storage: () => Pick<Storage, "getItem" | "setItem"> = () => localStorage): Chalk {
  const waterline = createWaterline(game.content);
  let drawn: Waterline | null = null;
  let isWiped = false;
  try {
    isWiped = storage().getItem(KEY) === "aus";
  } catch {}
  return {
    line: () => (isWiped ? null : drawn),
    drawn: () => drawn,
    isWiped: () => isWiped,
    toggle() {
      isWiped = !isWiped;
      try {
        storage().setItem(KEY, isWiped ? "aus" : "an");
      } catch {}
    },
    update() {
      drawn = waterline(game.state);
    },
  };
}

/** Ein Stück des Strichs, in Feldern. Am Fels ist die Kreide dicht, über dem offenen Wasser nur angedeutet. */
export interface Stroke {
  readonly left: number;
  readonly right: number;
  readonly y: number;
  readonly on: "rock" | "water";
}

/** Längere Stücke werden geteilt, damit nie ein Bild breiter wird, als man auf einmal sieht. */
const LONGEST = 24;
/** So weit reicht die Kreide auf den Fels. */
const ON_ROCK = 0.75;

/** `isRock`: Steht hier Fels, den schon jemand gesehen hat? Endet der Strich, weil dahinter alles unbekannt ist, bleibt er dort offen. */
export function strokesOf(marks: Waterline["marks"], isRock: (x: number, y: number) => boolean): readonly Stroke[] {
  return marks.flatMap(({ left, right, y }) => [
    ...(isRock(left - 1, y) ? [{ left: left - ON_ROCK, right: left, y, on: "rock" } as const] : []),
    ...Array.from({ length: Math.ceil((right - left) / LONGEST) }, (_, i): Stroke => ({ left: left + i * LONGEST, right: Math.min(right, left + (i + 1) * LONGEST), y, on: "water" })),
    ...(isRock(right, y) ? [{ left: right, right: right + ON_ROCK, y, on: "rock" } as const] : []),
  ]);
}

/** Über und unter der Linie, in Bildpunkten der Welt: Platz für die unruhige Hand und den Schatten. */
const ROOM = 3;
const DASH = 15;

/** Wie kräftig die Kreide an dieser Stelle liegt, von 0 bis 1. Alles hängt an der Stelle in der Welt, darum passen Stücke aneinander. */
export function chalkAt(px: number, y: number, on: Stroke["on"]): number {
  const grain = hashAt(px, y);
  if (on === "rock") return grain > 0.92 ? 0.45 : 0.9 + grain * 0.1;
  const inDash = (((px + Math.round(noiseAt(px, y, 40) * 6)) % DASH) + DASH) % DASH;
  return inDash > 9 || grain > 0.94 ? 0 : 0.68 + grain * 0.24;
}

function paint(canvas: HTMLCanvasElement, { left, right, y, on }: Stroke): void {
  const from = Math.round(left * TILE_SIZE);
  canvas.width = Math.round(right * TILE_SIZE) - from;
  canvas.height = 2 * ROOM + 1;
  const context = canvas.getContext("2d");
  if (!context) return;
  for (let x = 0; x < canvas.width; x++) {
    const px = from + x;
    const strength = chalkAt(px, y, on);
    if (strength === 0) continue;
    const row = ROOM + Math.round((noiseAt(px, y * 7, 18) - 0.5) * 2);
    const thick = on === "rock" ? 2 : 1;
    context.fillStyle = `rgb(8 19 27 / ${(strength * 0.55).toFixed(2)})`;
    context.fillRect(x, row + thick, 1, 1);
    context.fillStyle = `rgb(250 243 222 / ${strength.toFixed(2)})`;
    context.fillRect(x, row, 1, thick);
  }
}

export interface ChalkLine {
  readonly node: HTMLElement;
  update(): void;
}

/** Der Strich in der Welt. Jedes Stück ist ein kleines Bild, das mit der Welt nur noch verschoben wird. */
export function createChalkLine(chalk: Chalk, game: Pick<GameHandle, "world">, locate: LocateWorld | undefined): ChalkLine {
  const node = el("div", "chalk wiped");
  node.setAttribute("aria-hidden", "true");
  let shown: Waterline | null = null;
  let strokes: readonly { readonly key: string; readonly stroke: Stroke }[] = [];
  const pieces = new Map<string, HTMLCanvasElement>();

  const redraw = (line: Waterline) => {
    shown = line;
    const { world } = game;
    strokes = strokesOf(line.marks, (x, y) => world.isSolid(x, y) && (world.isSeen?.(x, y) ?? false)).map((stroke) => ({ key: `${stroke.left} ${stroke.right} ${stroke.y} ${stroke.on}`, stroke }));
    const keys = new Set(strokes.map(({ key }) => key));
    for (const [key, piece] of pieces) {
      if (keys.has(key)) continue;
      piece.remove();
      pieces.delete(key);
    }
  };

  return {
    node,
    update() {
      const line = chalk.line();
      if (line && line !== shown) redraw(line);
      if (node.classList.contains("wiped") !== (line === null)) node.classList.toggle("wiped", line === null);
      const place = strokes.length > 0 ? locate?.() : null;
      if (!place) return;
      const dot = place.tile / TILE_SIZE;
      for (const { key, stroke } of strokes) {
        const [left, top] = [place.left + stroke.left * place.tile, place.top + stroke.y * place.tile - ROOM * dot];
        const width = (stroke.right - stroke.left) * place.tile;
        const isNear = left < window.innerWidth && left + width > 0 && top < window.innerHeight && top + place.tile > 0;
        let piece = pieces.get(key);
        if (!piece) {
          // Gemalt wird erst, was ins Bild kommt.
          if (!isNear || !line) continue;
          piece = el("canvas");
          paint(piece, stroke);
          pieces.set(key, piece);
          node.append(piece);
        }
        piece.style.display = isNear ? "" : "none";
        if (!isNear) continue;
        piece.style.width = `${piece.width * dot}px`;
        piece.style.height = `${piece.height * dot}px`;
        piece.style.transform = `translate(${snap(left)}px, ${snap(top)}px)`;
      }
    },
  };
}
