import type { TileId } from "../contracts";
import { STEP_SECONDS } from "../contracts";
import type { Placement } from "./stage";

/** Der einzige Fels, der mit einem Schlag in sich zusammenfällt. */
export const BRITTLE: TileId = "brittle-limestone";
/** Wer weiter drückt, nimmt gleich die ganze Rippe mit. So lange danach gehört das nächste Feld noch zum selben Bruch. */
const AFTERMATH_TICKS = 0.8 / STEP_SECONDS;
const AFTERMATH: Placement = { gain: 0.55, pitch: 1.3 };

/** Ein satter Schlag, danach poltert es nur noch nach. `last`: der Rechenschritt des vorigen Felds. */
export const crumbleAfter = (last: number, tick: number): Placement => (tick >= last && tick - last < AFTERMATH_TICKS ? AFTERMATH : {});
