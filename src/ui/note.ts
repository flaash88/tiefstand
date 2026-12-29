import type { GameHandle, PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { el, replay, setText } from "./dom";
import { figureOnScreen, liftOver, snap, type Box } from "./place";
import { ownPlayer } from "./views";

export const NOTE_MS = 2200;
/** So weit über dem Kopf, in Feldern. */
const ABOVE = 0.55;
/** So weit unter den Füßen, wenn oben kein Platz ist. */
const BELOW = 0.4;
/** So nah kommt er dem Bildrand oder einem Fenster, in CSS-Bildpunkten. */
const MARGIN = 14;

export interface Note {
  readonly node: HTMLElement;
  /** Kurzer Satz über der Figur. Der neue ersetzt den alten. */
  show(text: string): void;
  update(player: PlayerState): void;
  destroy(): void;
}

/**
 * Was das Spiel zu einer Handlung sagt, steht über der Figur und geht mit ihr mit.
 * `inTheWay`: Was dort schon steht, etwa die Luftblasen. `side`: Das Fenster, das gerade neben ihr offen ist.
 * `ceiling`: Bis hier herunter reicht der Funkspruch. Ist darunter kein Platz mehr, steht der Satz unter der Figur.
 */
export function createNote(game: GameHandle, inTheWay: () => readonly (Box | null)[], side: () => Box | null, ceiling: () => number, locate?: LocateWorld): Note {
  const { height: figure } = game.content.tuning.player;
  const line = el("p", "note framed");
  line.setAttribute("role", "status");
  const node = el("div", "over-figure", line);
  let timer = 0;
  let isShown = false;

  const place = (player: PlayerState) => {
    const { x, y, tile } = figureOnScreen(locate, player, figure);
    const [half, height] = [line.offsetWidth / 2 + MARGIN, line.offsetHeight + MARGIN];
    const open = side();
    // Neben einem offenen Fenster bleibt nur die eine Hälfte frei.
    const isLeft = open !== null && open.left + open.right > window.innerWidth;
    const [from, to] = open === null ? [0, window.innerWidth] : isLeft ? [0, open.left] : [open.right, window.innerWidth];
    const middle = to - from < 2 * half ? (from + to) / 2 : Math.max(from + half, Math.min(to - half, x));
    const bottom = y - (figure / 2 + ABOVE) * tile;
    const lift = liftOver({ left: middle - half, right: middle + half, top: bottom - height, bottom }, inTheWay());
    const isBelow = bottom - lift - height < ceiling();
    node.style.transform = `translate(${snap(middle)}px, ${snap(isBelow ? y + (figure / 2 + BELOW) * tile + height : bottom - lift)}px) translate(-50%, -100%)`;
  };

  return {
    node,
    show(text) {
      setText(line, text);
      replay(line, "shown");
      isShown = true;
      place(ownPlayer(game));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        isShown = false;
        line.classList.remove("shown");
      }, NOTE_MS);
    },
    update(player) {
      if (isShown) place(player);
    },
    destroy: () => window.clearTimeout(timer),
  };
}
