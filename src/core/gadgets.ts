import type { GadgetPreview, GameContent, GameState, PlayerState } from "../contracts";
import { clampPreview } from "./clamp";
import { gadgetOf, worksWithTool } from "./fighter";
import { wedgePreview } from "./wedge";
import type { World } from "./world";

/** Was Hangklemme oder Prallkeil auf der rechten Maustaste gerade täten. */
export function gadgetPreview(content: GameContent, state: GameState, world: World, player: PlayerState): GadgetPreview | null {
  const gadget = worksWithTool(player) || player.talk ? null : gadgetOf(content, player);
  if (gadget?.use.kind === "clamp") return clampPreview(content, state, world, player, gadget.id, gadget.use);
  if (gadget?.use.kind === "wedge") return wedgePreview(content, state, world, player, gadget.id, gadget.use);
  return null;
}
