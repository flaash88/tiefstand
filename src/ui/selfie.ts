import type { GameHandle, Outfit, PixelImage, PlayerLook, PlayerState } from "../contracts";
import { drawSelfAt, SELF_FRAMES, SELF_SIZE } from "../art/self";
import { wornAt } from "../core/clothes";
import { sizedArt } from "./dom";
import { fittedOn, gearOf } from "./wardrobe";

/** So lange steht ein Bild. Sie atmet ruhig, auch wenn es draußen nicht so aussieht. */
const FRAME_MS = 250;
const NOTHING: Partial<Outfit> = {};

/** Die eigene Figur in der Tasche, mit allem, was sie trägt. */
export function createSelfie(game: GameHandle) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const node = sizedArt({ ...SELF_SIZE, data: new Uint8ClampedArray(SELF_SIZE.width * SELF_SIZE.height * 4) }, "me");
  const context = node.getContext("2d");
  let painted = "";
  /** Entsteht Bild für Bild, sobald es dran ist. Alle auf einmal wären beim Umziehen ein Ruckler. */
  let frames: (PixelImage | undefined)[] = [];
  let shown: PixelImage | undefined;
  return {
    node,
    refresh(player: PlayerState): void {
      const { content, state, localPlayer } = game;
      const { head = null, chest = null, legs = null, feet = null } = game.focusOf(localPlayer).outfit ?? NOTHING;
      const isDressed = (head ?? chest ?? legs ?? feet) !== null;
      const light = wornAt(content, player, "light")?.id ?? null;
      const { pose, position, bag } = player;
      const soaked = isDressed && (pose === "swim" || game.world.isWet(Math.floor(position.x), Math.floor(position.y - content.tuning.player.height)));
      const gear = gearOf(player, wornAt(content, player, "air") !== null);
      const fitted = fittedOn(content, player, gear);
      const wanted = JSON.stringify([head, chest, legs, feet, light, bag, soaked, gear, fitted]);
      if (wanted !== painted) {
        painted = wanted;
        frames = [];
      }
      const index = calm.matches ? 0 : Math.floor(performance.now() / FRAME_MS) % SELF_FRAMES;
      const look: PlayerLook = { slot: Math.max(0, state.players.findIndex(({ id }) => id === localPlayer)), local: true, wears: { head, chest, legs, feet, light }, soaked, ...(bag && { bag }), ...(fitted && { fitted }) };
      const frame = (frames[index] ??= drawSelfAt(look, gear, index));
      if (frame === shown) return;
      shown = frame;
      context?.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
    },
  };
}
