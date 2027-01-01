import type { GameHandle, PixelImage, PlayerState, WornClothes } from "../contracts";
import { drawSelf, SELF_SIZE } from "../art/self";
import { wornAt } from "../core/clothes";
import { sizedArt } from "./dom";
import { gearOf } from "./wardrobe";

/** So lange steht ein Bild. Sie atmet ruhig, auch wenn es draußen nicht so aussieht. */
const FRAME_MS = 250;

/** Die eigene Figur in der Tasche, mit allem, was sie trägt. */
export function createSelfie(game: GameHandle) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const node = sizedArt({ ...SELF_SIZE, data: new Uint8ClampedArray(SELF_SIZE.width * SELF_SIZE.height * 4) }, "me");
  const context = node.getContext("2d");
  let painted = "";
  let frames: readonly PixelImage[] = [];
  let shown: PixelImage | undefined;
  return {
    node,
    refresh(player: PlayerState): void {
      const { content, state, localPlayer } = game;
      const wears: WornClothes = game.focusOf(localPlayer).outfit ?? {};
      // Solange die Luft noch nicht wieder voll ist, kommt man gerade aus dem Wasser.
      const soaked = player.airSeconds < player.maxAirSeconds;
      const gear = gearOf(player, wornAt(content, player, "air") !== null);
      const wanted = JSON.stringify([wears, soaked, gear]);
      if (wanted !== painted) {
        painted = wanted;
        frames = drawSelf({ slot: Math.max(0, state.players.findIndex(({ id }) => id === localPlayer)), local: true, wears, soaked }, gear);
      }
      const frame = frames[calm.matches ? 0 : Math.floor(performance.now() / FRAME_MS) % frames.length];
      if (!frame || frame === shown) return;
      shown = frame;
      context?.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
    },
  };
}
