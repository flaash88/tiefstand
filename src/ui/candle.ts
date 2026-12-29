import type { GameHandle, PixelImage, PlayerState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { el, replay } from "./dom";
import { candleView, type CandleView } from "./fight";
import type { Tooltip } from "./tooltip";

const WIDTH = 17;
/** So viele Bildpunkte Wachs sind 100 Leben. */
const WAX = 25;
const FLAME = 10;
const PLATE = 4;
/** Pixelbilder wechseln nicht öfter, das reicht dem Auge. */
const REDRAW_MS = 110;
/** So lange bleibt sie stehen, wenn wieder alles gut ist. */
const LINGER_MS = 1800;
/** In dieser Zeit rinnt weg, was ein Treffer gekostet hat. */
const DRAIN_MS = 650;

type Color = readonly [number, number, number, number];
const INK: Color = [11, 30, 42, 255];
const LIGHT: Color = [250, 243, 226, 255];
const SHADE: Color = [203, 189, 158, 255];
const GONE: Color = [203, 189, 158, 70];
const LOST: Color = [235, 246, 250, 255];
const COMING: Color = [250, 243, 226, 130];
const BRASS: Color = [168, 128, 74, 255];
const BRASS_DARK: Color = [110, 80, 48, 255];
const AMBER: Color = [255, 179, 71, 255];
const CORE: Color = [255, 240, 196, 255];
const SMOKE: Color = [196, 208, 210, 150];

/** Flammen bei gutem und bei wenig Leben, je drei Bilder. `a` Rand, `c` Kern. */
const FLAMES = [
  ["..a..", "..a..", ".aa..", ".aca.", "aacca", "accca", ".aca."],
  [".....", "..a..", "..aa.", ".aca.", "accaa", "accca", ".aca."],
  ["..a..", ".aa..", ".aaa.", ".aca.", "aacca", ".cca.", ".aca."],
];
const SMALL = [
  [".....", ".....", ".....", ".....", "..a..", "..a..", "..c.."],
  [".....", ".....", ".....", ".....", ".....", ".aa..", "..c.."],
  [".....", ".....", ".....", ".....", "..a..", ".ca..", "..c.."],
];

export interface CandleLook extends Pick<CandleView, "health" | "coming" | "max" | "isLow" | "isOut"> {
  /** Bis hierher stand sie vor dem letzten Treffer. */
  readonly before: number;
  readonly frame: number;
}

const waxOf = (value: number) => Math.round((value / 100) * WAX);

/** Eine Kerze auf einem Messingteller. Links Striche wie am Pegelmesser, je ein Viertel. */
export function drawCandle({ health, coming, max, isLow, isOut, before, frame }: CandleLook): PixelImage {
  const full = waxOf(max);
  // Solange noch Leben da ist, ist auch noch Wachs da.
  const wax = isOut ? 1 : Math.max(2, waxOf(health));
  const height = FLAME + full + PLATE;
  const data = new Uint8ClampedArray(WIDTH * height * 4);
  const dot = (x: number, y: number, color: Color) => {
    if (x >= 0 && x < WIDTH && y >= 0 && y < height) data.set(color, (y * WIDTH + x) * 4);
  };
  const row = (from: number, to: number, y: number, color: Color) => {
    for (let x = from; x <= to; x++) dot(x, y, color);
  };
  const [left, right] = [6, 12];
  const foot = FLAME + full;

  for (let quarter = 0; quarter <= 4; quarter++) {
    const y = foot - 1 - Math.round((quarter / 4) * (full - 1));
    row(quarter % 2 === 0 ? 0 : 1, 3, y, INK);
    row(quarter % 2 === 0 ? 0 : 1, 2, y, SHADE);
  }
  const top = foot - wax;
  const lostTop = foot - Math.max(wax, waxOf(before));
  const comingTop = Math.max(FLAME, top - waxOf(coming));
  for (let y = FLAME; y < foot; y++) {
    const isWax = y >= top;
    dot(left - 1, y, isWax || y >= lostTop ? INK : GONE);
    dot(right + 1, y, isWax || y >= lostTop ? INK : GONE);
    if (isWax) {
      row(left, right, y, LIGHT);
      row(right - 1, right, y, SHADE);
    } else if (y >= lostTop) row(left, right, y, LOST);
    else if (y >= comingTop) row(left, right, y, COMING);
  }
  row(left, right, FLAME - 1, GONE);
  // Der Rand oben ist ungleich, und außen ist etwas hinuntergeronnen.
  if (wax > 3) {
    row(left, right, top - 1, INK);
    row(left + 1, left + 2, top - 1, LIGHT);
    dot(left + 1, top - 2, INK);
    dot(left + 2, top - 2, INK);
    for (let y = top + 1; y < Math.min(foot, top + 6); y++) dot(left - 1, y, LIGHT);
  }
  row(3, 15, foot, INK);
  row(3, 15, foot + 1, BRASS);
  row(4, 14, foot + 2, BRASS_DARK);
  row(5, 13, foot + 3, INK);

  const middle = (left + right) / 2;
  dot(middle, top - 1, INK);
  dot(middle, top - 2, INK);
  if (isOut || isLow) {
    const drift = [0, 1, 1, 0][frame % 4] ?? 0;
    for (let step = 0; step < 4; step++) dot(middle + (((step + frame) >> 1) & 1) + (drift && step > 2 ? 1 : 0), top - (isOut ? 4 : 7) - step * 2, SMOKE);
  }
  if (!isOut) {
    const shape = (isLow ? SMALL : FLAMES)[frame % 3] ?? [];
    shape.forEach((line, y) => [...line].forEach((sign, x) => sign !== "." && dot(middle - 2 + x, top - 2 - shape.length + y + 1, sign === "a" ? AMBER : CORE)));
  }
  return { width: WIDTH, height, data };
}

export interface Candle {
  readonly node: HTMLElement;
  update(player: PlayerState, isThreatened: boolean): void;
  destroy(): void;
}

/** Leben als Kerze neben der Messlatte. Wer keinen Kratzer hat und niemandem begegnet, sieht sie nie. */
export function createCandle(game: GameHandle, tooltip: Tooltip): Candle {
  const canvas = el("canvas", "pixels");
  const context = canvas.getContext("2d");
  const node = el("div", "candle", canvas);
  node.setAttribute("role", "meter");
  node.setAttribute("aria-label", texts.hud.health);
  node.setAttribute("aria-valuemin", "0");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let shown: CandleView | null = null;
  let neededAt = -Infinity;
  let drawnAt = -Infinity;
  let lost = { from: 0, at: -Infinity };

  const amount = () => texts.hud.healthOf.replace("{now}", String(Math.ceil(shown?.health ?? 0))).replace("{max}", String(shown?.max ?? 0));
  tooltip.attach(node, () => [el("strong", "", texts.hud.health), el("p", "", amount())]);

  const stopListening = game.events.on("playerHurt", ({ player }) => {
    if (player !== game.localPlayer || !shown) return;
    lost = { from: shown.health, at: performance.now() };
    replay(node, "hit");
  });

  return {
    node,
    update(player, isThreatened) {
      const view = candleView(player, isThreatened);
      const now = performance.now();
      if (view?.visible) neededAt = now;
      const isShown = view !== null && now - neededAt < LINGER_MS;
      node.classList.toggle("shown", isShown);
      if (!view) return;
      const hasChanged = view.health !== shown?.health || view.max !== shown.max;
      shown = view;
      if (hasChanged) {
        node.setAttribute("aria-valuemax", String(view.max));
        node.setAttribute("aria-valuenow", String(Math.ceil(view.health)));
        node.setAttribute("aria-valuetext", amount());
        tooltip.refresh();
      }
      if (!isShown || (now - drawnAt < REDRAW_MS && !hasChanged)) return;
      drawnAt = now;
      const drained = Math.min(1, (now - lost.at) / DRAIN_MS);
      const { data, width, height } = drawCandle({ ...view, before: drained < 1 ? lost.from : 0, frame: calm.matches ? 0 : Math.floor(now / REDRAW_MS) });
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        canvas.style.width = `calc(${width} * var(--dot))`;
        canvas.style.height = `calc(${height} * var(--dot))`;
      }
      context?.putImageData(new ImageData(data, width, height), 0, 0);
    },
    destroy: stopListening,
  };
}
