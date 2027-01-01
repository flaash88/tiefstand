import { ALGAE } from "../stilprobe/palette";
import { mix } from "../stilprobe/pixels";

/** Leine aus Algenfaser. Unten dunkel, damit sie auch vor hellem Himmel steht. */
export const CORD_COLORS = { light: mix(ALGAE[5] ?? 0, 0xfaf0d6, 0.45), main: mix(ALGAE[4] ?? 0, 0xd8b872, 0.35), dark: ALGAE[1] ?? 0 };
