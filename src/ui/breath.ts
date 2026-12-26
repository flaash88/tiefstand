import type { GameHandle, PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { TILE_SIZE } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { pulseAt } from "../audio/heartbeat";
import { BUBBLES_SIZE, drawBubbles, POP_SECONDS } from "./bubbles";
import { el, replay, setVar } from "./dom";
import { airView } from "./views";

const TOUCH_SCALE = 1.5;
/** Pixelbilder wechseln nicht öfter, das reicht dem Auge und spart Arbeit. */
const REDRAW_MS = 40;
/** So träge folgen die Blasen der Figur und schwingen bei einer Kehrtwende hinüber. */
const FOLLOW_MS = 45;
const TURN_MS = 90;
/** Springt die Figur weiter, in Feldern, wurde sie versetzt. */
const TELEPORT = 3;
/** So lange verblassen sie nach dem Auftauchen, siehe `.breath` im Stylesheet. */
const FADE_MS = 250;
const MAX_FRAME_MS = 100;
/** So viel Abstand hält der Satz zum Bildrand, in CSS-Bildpunkten. Am Handy stehen dort Messlatte und Knöpfe. */
const LINE_MARGIN = 80;
/** Erst wenn der Kopf wirklich unten ist, nicht schon beim Wippen an der Oberfläche. */
const FIRST_DIVE_SECONDS = 0.7;
const SEEN_KEY = "tiefstand.getaucht";

export interface Breath {
  readonly nodes: readonly HTMLElement[];
  update(player: PlayerState): void;
}

/** Luft an der Figur: zehn Blasen im Bogen hinter ihr, und der Bildrand, der sich schließt, wenn sie ausgeht. */
export function createBreath(game: GameHandle, isTouch: () => boolean, locate?: LocateWorld): Breath {
  const { tuning } = game.content;
  const canvas = el("canvas", "pixels");
  canvas.width = canvas.height = BUBBLES_SIZE;
  const context = canvas.getContext("2d");
  const line = el("p", "first-dive", "");
  line.setAttribute("role", "status");
  const node = el("div", "breath", canvas, line);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", texts.hud.air);
  const vignette = el("div", "vignette");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const firstDive = rememberDive(game.state.tick === 0);
  let at: { x: number; y: number } | null = null;
  let facing = 1;
  let filled = 0;
  let pops: { readonly index: number; readonly since: number }[] = [];
  let last = performance.now();
  let drawnAt = -Infinity;
  let visibleAt = -Infinity;
  let shownDanger = -1;
  let lineWidth = 0;

  /** Mitte der Figur am Bildschirm und die Größe eines Felds, beides in CSS-Bildpunkten. */
  const figure = ({ position }: PlayerState) => {
    const place = locate?.();
    // Ohne Auskunft der Engine: Die Kamera hält die eigene Figur in der Mitte.
    if (!place) return { x: window.innerWidth / 2, y: window.innerHeight / 2, tile: 3 * TILE_SIZE };
    const { left, top, tile } = place;
    return { x: left + position.x * tile, y: top + (position.y - tuning.player.height / 2) * tile, tile };
  };

  const follow = (player: PlayerState, delta: number) => {
    const { x, y, tile } = figure(player);
    const share = 1 - 0.5 ** (delta / FOLLOW_MS);
    if (!at || Math.hypot(x - at.x, y - at.y) > TELEPORT * tile) at = { x, y };
    else at = { x: at.x + (x - at.x) * share, y: at.y + (y - at.y) * share };
    const size = (BUBBLES_SIZE * tile) / TILE_SIZE;
    node.style.transform = `translate(${snap(at.x - size / 2)}px, ${snap(at.y - size / 2)}px)`;
    setVar(node, "--size", `${size}px`);
    setVar(vignette, "--x", `${Math.round(at.x - window.innerWidth / 2)}px`);
    setVar(vignette, "--y", `${Math.round(at.y - window.innerHeight / 2)}px`);
    // Am Kartenrand steht die Figur am Bildrand. Der Satz soll dort ganz zu lesen sein.
    const reach = lineWidth / 2 + LINE_MARGIN;
    setVar(line, "--shift", `${Math.round(Math.max(reach, Math.min(window.innerWidth - reach, at.x)) - at.x)}px`);
    const side = player.facing === "right" ? 1 : -1;
    facing = calm.matches ? side : side + (facing - side) * 0.5 ** (delta / TURN_MS);
  };

  return {
    nodes: [vignette, node],
    update(player) {
      const now = performance.now();
      const delta = Math.min(MAX_FRAME_MS, now - last);
      last = now;
      const view = airView(player, game.content);
      const pulse = calm.matches ? 0 : pulseAt(player.airSeconds, tuning.air.warningSeconds);

      // In Hundertsteln, sonst rechnet der Browser jedes Bild neu, obwohl sich nichts ändert.
      const danger = Math.round(view.danger * (1 + 0.12 * pulse) * 100);
      if (danger !== shownDanger) {
        shownDanger = danger;
        setVar(vignette, "--danger", (danger / 100).toFixed(2));
        vignette.classList.toggle("hidden", danger === 0);
      }

      node.classList.toggle("shown", view.visible);
      if (view.visible) visibleAt = now;
      if (now - visibleAt > FADE_MS) {
        at = null;
        pops = [];
        filled = view.bubbles.length;
        return;
      }
      follow(player, delta);

      const count = view.bubbles.filter((fill) => fill > 0).length;
      if (count === filled - 1 && !calm.matches) pops.push({ index: count, since: now });
      filled = count;
      pops = pops.filter(({ since }) => now - since < POP_SECONDS * 1000);

      if (firstDive.isPending() && player.maxAirSeconds - player.airSeconds > FIRST_DIVE_SECONDS) {
        firstDive.done();
        line.textContent = texts.hud.firstDive;
        lineWidth = line.offsetWidth;
        replay(line, "told");
      }

      if (now - drawnAt < REDRAW_MS) return;
      drawnAt = now;
      const { data, width, height } = drawBubbles({
        fills: view.bubbles,
        shell: view.shell,
        scale: isTouch() ? TOUCH_SCALE : 1,
        facing,
        low: view.danger > 0,
        pulse,
        seconds: calm.matches ? 0 : now / 1000,
        pops: pops.map(({ index, since }) => ({ index, age: (now - since) / 1000 })),
      });
      context?.putImageData(new ImageData(data, width, height), 0, 0);
    },
  };
}

/** Auf ganze Bildpunkte des Geräts, sonst verschwimmen die Pixel. */
const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;

/** Den Satz beim ersten Tauchgang gibt es einmal je Spiel. Ein neues Spiel fängt auch hier von vorn an. */
function rememberDive(isNewGame: boolean) {
  let isPending = true;
  try {
    if (isNewGame) localStorage.removeItem(SEEN_KEY);
    isPending = localStorage.getItem(SEEN_KEY) === null;
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
  return {
    isPending: () => isPending,
    done() {
      isPending = false;
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {}
    },
  };
}
