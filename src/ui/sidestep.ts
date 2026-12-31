import type { GameHandle, PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { figureOnScreen } from "./place";

/** Halbe Breite der Figur mit etwas Luft, in Feldern. */
const HALF_FIGURE = 0.45;

/** Am Rand der Karte steht die Figur nicht in der Mitte. Läge das Fenster auf ihr, wechselt es die Seite und bleibt dort. */
export function giveWay(node: HTMLElement, game: GameHandle, player: PlayerState, locate?: LocateWorld): void {
  const { x, tile } = figureOnScreen(locate, player, game.content.tuning.player.height);
  const { left, right } = node.getBoundingClientRect();
  if (x + HALF_FIGURE * tile <= left || x - HALF_FIGURE * tile >= right) return;
  const isLeft = x > window.innerWidth / 2;
  node.classList.toggle("on-left", isLeft);
  node.parentElement?.classList.toggle("desk-left", isLeft);
}
