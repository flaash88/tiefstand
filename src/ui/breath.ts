import type { GameHandle, PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { TILE_SIZE } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { pulseAt } from "../audio/heartbeat";
import { BUBBLES_SIZE, drawBubbles, POP_SECONDS, reachOf, type Shell } from "./bubbles";
import { el, replay, setVar } from "./dom";
import { figureOnScreen, snap, type Box } from "./place";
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
/** So hoch steht der Satz im Bild der Blasen, als Anteil. Dieselbe Zahl steht bei `.first-dive` in ui.css. */
const LINE_ABOVE = 0.85;
/** Erst wenn der Kopf wirklich unten ist, nicht schon beim Wippen an der Oberfläche. */
const FIRST_DIVE_SECONDS = 0.7;
/** So lange steht der Satz da, siehe `told` in ui.css. */
const TOLD_MS = 6000;
const SEEN_KEY = "tiefstand.getaucht";

export interface Breath {
  readonly nodes: readonly HTMLElement[];
  /** Gerade steht der Satz zur Luft da. Dann soll nichts anderes dazwischenreden. */
  isTelling(): boolean;
  /** Wo die Blasen gerade stehen, samt dem Satz darüber. `null`: Es sind keine da. */
  box(): Box | null;
  update(player: PlayerState): void;
}

/**
 * Luft an der Figur: zehn Blasen im Bogen hinter ihr, und der Bildrand, der sich schließt, wenn sie ausgeht.
 * `radio` ist das Fenster oben in der Mitte. Reicht es am Handy bis zum Satz, steht der unter der Figur.
 */
export function createBreath(game: GameHandle, isTouch: () => boolean, radio: HTMLElement, locate?: LocateWorld): Breath {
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
  let toldAt = -Infinity;
  let facing = 1;
  let filled = 0;
  let pops: { readonly index: number; readonly since: number }[] = [];
  let last = performance.now();
  let drawnAt = -Infinity;
  let visibleAt = -Infinity;
  let shownDanger = -1;
  let lineWidth = 0;
  let box: Box | null = null;

  const isTelling = () => performance.now() - toldAt < TOLD_MS;

  const follow = (player: PlayerState, delta: number, shell: Shell) => {
    const { x, y, tile } = figureOnScreen(locate, player, tuning.player.height);
    const share = 1 - 0.5 ** (delta / FOLLOW_MS);
    if (!at || Math.hypot(x - at.x, y - at.y) > TELEPORT * tile) at = { x, y };
    else at = { x: at.x + (x - at.x) * share, y: at.y + (y - at.y) * share };
    const size = (BUBBLES_SIZE * tile) / TILE_SIZE;
    node.style.transform = `translate(${snap(at.x - size / 2)}px, ${snap(at.y - size / 2)}px)`;
    setVar(node, "--size", `${size}px`);
    setVar(vignette, "--x", `${Math.round(at.x - window.innerWidth / 2)}px`);
    setVar(vignette, "--y", `${Math.round(at.y - window.innerHeight / 2)}px`);
    // Am Kartenrand steht die Figur am Bildrand. Der Satz soll dort ganz zu lesen sein.
    const half = lineWidth / 2 + LINE_MARGIN;
    setVar(line, "--shift", `${Math.round(Math.max(half, Math.min(window.innerWidth - half, at.x)) - at.x)}px`);
    if (isTelling()) {
      const top = at.y - size / 2 + size * (1 - LINE_ABOVE) - line.offsetHeight;
      line.classList.toggle("below", top < radio.getBoundingClientRect().bottom);
    }
    const reach = (reachOf({ shell, scale: isTouch() ? TOUCH_SCALE : 1 }) * tile) / TILE_SIZE;
    box = { left: at.x - reach, right: at.x + reach, top: at.y - reach, bottom: at.y + reach };
    if (isTelling() && !line.classList.contains("below")) {
      const { left, right, top } = line.getBoundingClientRect();
      box = { left: Math.min(box.left, left), right: Math.max(box.right, right), top: Math.min(box.top, top), bottom: box.bottom };
    }
    const side = player.facing === "right" ? 1 : -1;
    facing = calm.matches ? side : side + (facing - side) * 0.5 ** (delta / TURN_MS);
  };

  return {
    nodes: [vignette, node],
    isTelling,
    box: () => box,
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
        box = null;
        pops = [];
        filled = view.bubbles.length;
        return;
      }
      follow(player, delta, view.shell);

      const count = view.bubbles.filter((fill) => fill > 0).length;
      if (count === filled - 1 && !calm.matches) pops.push({ index: count, since: now });
      filled = count;
      pops = pops.filter(({ since }) => now - since < POP_SECONDS * 1000);

      if (firstDive.isPending() && player.maxAirSeconds - player.airSeconds > FIRST_DIVE_SECONDS) {
        firstDive.done();
        line.textContent = texts.hud.firstDive;
        lineWidth = line.offsetWidth;
        replay(line, "told");
        toldAt = now;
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
