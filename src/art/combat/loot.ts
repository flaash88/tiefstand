import type { ItemDef, PieceState, PixelImage } from "../../contracts";
import { drawSpoil } from "../boss/spoils";
import { drawItem } from "../icons";
import { RIM } from "../landscape/figure";
import { INK } from "../stilprobe/palette";
import { Canvas } from "../stilprobe/pixels";

/**
 * Was aus einem Gestrandeten springt. Größer und heller als in der Tasche, mit einem breiten hellen Saum: Der trägt es bei
 * Nacht, die dunkle Kontur außen herum am Tag.
 */
const SHELL = { h: 0xffe2c0, l: 0xf7b283, m: 0xe07450, d: 0xa84530 };
const VENOM = { w: 0xfaffe0, h: 0xe6f6b0, l: 0xc6ea84, m: 0x96cc6c, d: 0x5c9058, o: 0xd89a84, e: 0xf4c8b0 };

const PIECES: Readonly<Record<string, readonly [readonly string[], Readonly<Record<string, number>>]>> = {
  // Glatt gewölbt und voller Warzen, unten rechts schräg abgebrochen.
  "shell-shard": [
    [
      "....hhhhh.....",
      "..hhlllllhl...",
      ".hllhmmmllmm..",
      "hllmmmmmmmhmm.",
      "hlmmhmmmmmmmmd",
      "llmmmmmhmmmmdd",
      "lmhmmmmmmmmdd.",
      "lmmmmmhmmmd...",
      ".mmhmmmmdd....",
      ".ddmmmdd......",
      "...ddd........",
    ],
    SHELL,
  ],
  // Weit offen, wie sie eben noch geschnappt hat.
  "crab-claw": [
    [
      "..hh.......h..",
      ".hlm......hlm.",
      "hllm......hlm.",
      "hlm.......llm.",
      "hlm.......llm.",
      "hlmm.....hlmm.",
      "hllmm..hhllmd.",
      ".hllmmmllmmmd.",
      "..llmmmmmmmd..",
      "...dmmmmmdd...",
      "....dmmdd.....",
      "....hllm......",
      "....dmmd......",
    ],
    SHELL,
  ],
  // Prall, oben der abgerissene Stiel, innen schwappt es.
  "venom-sac": [
    [
      "..eo...eo...",
      "...eo.eo....",
      "....eoo.....",
      "...hlllm....",
      "..hlwwllm...",
      ".hlwwlllmm..",
      ".hlwllllmmd.",
      ".lllllmmmmd.",
      ".llmmmmhmmd.",
      "..mmhmmmmd..",
      "...mmmmdd...",
    ],
    VENOM,
  ],
};

export const LOOT = Object.keys(PIECES);

export function drawLoot(item: ItemDef, piece?: PieceState): PixelImage {
  const own = PIECES[item.id];
  if (!own) return drawSpoil(item.id) ?? drawItem(item, piece);
  const [rows, colors] = own;
  const canvas = new Canvas((rows[0]?.length ?? 0) + 6, rows.length + 4, -3, -3);
  canvas.sprite(0, 0, rows, colors);
  canvas.outline(RIM);
  // Ganz außen dunkel. Darunter liegt der Boden, dort braucht es keinen Rand.
  canvas.outline(INK, true);
  return canvas.toImage();
}
