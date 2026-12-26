import type { PixelImage } from "../contracts";
import { AMBER, GLOW, HOT, INK, RUST } from "./stilprobe/palette";
import { Canvas } from "./stilprobe/pixels";

/**
 * Segeltuch um alles, was liegen geblieben ist, mit einem Streifen vom eigenen Schal verschnürt. Etwas darin leuchtet und
 * scheint durch das Tuch.
 */
const ROWS = [
  "....cc...cc...",
  "...csdc.csc...",
  "....csdcsc....",
  ".....baab.....",
  "...aabbbbaa...",
  "..cssgsbsd.aa.",
  ".csgggbgssd.b.",
  ".sggwwbggssd..",
  "csgwwwbwggsd..",
  "csggwwbwggsdd.",
  ".ssggggbgssd..",
  ".dsssggbssdd..",
  "..iddddddii...",
];

export function drawBundle(): PixelImage {
  const canvas = new Canvas(ROWS[0]?.length ?? 0, ROWS.length);
  canvas.sprite(0, 0, ROWS, { c: 0xf6e6c0, s: 0xd9a865, d: 0x8a5636, i: INK, g: GLOW, w: HOT, a: AMBER, b: RUST[4] ?? 0 });
  return canvas.toImage();
}
