/** Eddas Kreidestrich: wo das Wasser nach der nächsten Schleuse steht, siehe SPIELBUCH.md, Abschnitt 6. */
import { art } from "../art";
import { TILE_SIZE, type GameHandle, type SluiceObject } from "../contracts";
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

/** Steht im Fenster dieser Schleuse etwas über den Strich? Er gehört zur nächsten, und bei der letzten gibt es keinen. */
export const hasChalk = ({ id, isLast }: Pick<SluiceObject, "id" | "isLast">, drawn: Pick<Waterline, "sluice"> | null, isAsking: boolean): boolean =>
  !isAsking && isLast !== true && (drawn === null || drawn.sluice === id);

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

/** Fels, den schon jemand gesehen hat. Alles andere bliebe sonst nicht geheim. */
export const seenRock = (world: Pick<GameHandle["world"], "isSolid" | "isSeen">) => (x: number, y: number): boolean => world.isSolid(x, y) && (world.isSeen?.(x, y) ?? false);

/** Endet der Strich, weil dahinter alles unbekannt ist, bleibt er dort offen. Geteilt wird an festen Stellen der Welt, so ändert sich beim Wachsen nur das letzte Stück. */
export function strokesOf(marks: Waterline["marks"], isRock: (x: number, y: number) => boolean): readonly Stroke[] {
  return marks.flatMap(({ left, right, y }) => {
    const strokes: Stroke[] = [];
    if (isRock(left - 1, y)) strokes.push({ left: left - ON_ROCK, right: left, y, on: "rock" });
    for (let from = left; from < right; ) {
      const to = Math.min(right, (Math.floor(from / LONGEST) + 1) * LONGEST);
      strokes.push({ left: from, right: to, y, on: "water" });
      from = to;
    }
    if (isRock(right, y)) strokes.push({ left: right, right: right + ON_ROCK, y, on: "rock" });
    return strokes;
  });
}

/** Seit wann die Kreide hier schon steht. `null`: Sie ist neu. Wächst ein Strich beim Erkunden, soll er nicht jedes Mal neu erscheinen. */
export function chalkedSince({ left, right, y }: Stroke, before: Iterable<{ readonly stroke: Stroke; readonly since: number }>): number | null {
  let since: number | null = null;
  for (const old of before) {
    if (old.stroke.y !== y || old.stroke.left > right || old.stroke.right < left) continue;
    since = Math.min(since ?? Infinity, old.since);
  }
  return since;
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
  /** `isDark`: Man schläft. Der Strich liegt über dem Spielbild und bliebe sonst im Schwarz stehen. */
  update(isDark: boolean): void;
}

/** Der Strich in der Welt. Jedes Stück ist ein kleines Bild, das mit der Welt nur noch verschoben wird. */
export function createChalkLine(chalk: Chalk, game: Pick<GameHandle, "state" | "world">, locate: LocateWorld | undefined): ChalkLine {
  const node = el("div", "chalk wiped");
  node.setAttribute("aria-hidden", "true");
  let shown: Waterline | null = null;
  let strokes: readonly { readonly key: string; readonly stroke: Stroke; readonly since: number | null }[] = [];
  let night = 0;
  const pieces = new Map<string, { readonly canvas: HTMLCanvasElement; readonly stroke: Stroke; readonly since: number }>();

  const redraw = (line: Waterline) => {
    shown = line;
    strokes = strokesOf(line.marks, seenRock(game.world)).map((stroke) => ({ key: `${stroke.left} ${stroke.right} ${stroke.y} ${stroke.on}`, stroke, since: chalkedSince(stroke, pieces.values()) }));
    const keys = new Set(strokes.map(({ key }) => key));
    for (const [key, piece] of pieces) {
      if (keys.has(key)) continue;
      piece.canvas.remove();
      pieces.delete(key);
    }
  };

  return {
    node,
    update(isDark) {
      const line = chalk.line();
      if (line && line !== shown) redraw(line);
      const isGone = isDark || line === null;
      if (node.classList.contains("wiped") !== isGone) node.classList.toggle("wiped", isGone);
      const place = strokes.length > 0 ? locate?.() : null;
      if (!place) return;
      const { clock } = game.state;
      // Kreide leuchtet nicht. In Zehnteln, damit sich nicht jedes Bild etwas ändert.
      const now = Math.round(10 * (art.landscape?.layerAlpha("night", { dryness: 0, minuteOfDay: clock.minuteOfDay }) ?? 0)) / 10;
      if (now !== night) node.style.setProperty("--night", String((night = now)));
      const dot = place.tile / TILE_SIZE;
      for (const { key, stroke, since } of strokes) {
        const [left, top] = [place.left + stroke.left * place.tile, place.top + stroke.y * place.tile - ROOM * dot];
        const width = (stroke.right - stroke.left) * place.tile;
        const isNear = left < window.innerWidth && left + width > 0 && top < window.innerHeight && top + place.tile > 0;
        let canvas = pieces.get(key)?.canvas;
        if (!canvas) {
          // Gemalt wird erst, was ins Bild kommt.
          if (!isNear || !line) continue;
          const time = performance.now();
          canvas = el("canvas");
          paint(canvas, stroke);
          // Das Einblenden geht dort weiter, wo das Stück davor gerade war.
          if (since !== null) canvas.style.animationDelay = `${Math.round(since - time)}ms`;
          pieces.set(key, { canvas, stroke, since: since ?? time });
          node.append(canvas);
        }
        canvas.style.display = isNear ? "" : "none";
        if (!isNear) continue;
        canvas.style.width = `${canvas.width * dot}px`;
        canvas.style.height = `${canvas.height * dot}px`;
        canvas.style.transform = `translate(${snap(left)}px, ${snap(top)}px)`;
      }
    },
  };
}
