import type { ItemDef, PixelImage } from "../contracts";

/** Kleine Bilder für die Oberfläche: Gegenstände, Tastensymbole und die runden Knöpfe. Alle aus Code, wie der Rest. */

/** Kantenlänge aller Symbole in Grafikpixeln. */
export const ICON_SIZE = 12;

export type GlyphName = "jump" | "mine" | "build" | "interact" | "bag" | "close";

type Palette = Readonly<Record<string, number>>;

const STONE: Palette = { o: 0x5f5a4a, d: 0x948f78, m: 0xb9b49a, l: 0xe0dbc4 };
const WOOD: Palette = { o: 0x4a3325, d: 0x7d5838, m: 0xa97b4f, l: 0xd3ab78 };
const TOOL: Palette = { o: 0x4a3325, d: 0x7d5838, m: 0xb98a58, s: 0x4d5866, l: 0xb4c0c9 };
const METAL: Palette = { s: 0x333e4a, d: 0x5b6b78, m: 0x82939f, l: 0xc0ccd3, r: 0xb2583a, k: 0x1b232c };
const CLOTH: Palette = { o: 0x6b6250, d: 0xb3a98f, m: 0xdcd3ba, l: 0xf5efdd };
const ALGAE: Palette = { o: 0x163d33, d: 0x2b6b50, m: 0x3f9a6b, l: 0x8fd694 };
const CORAL: Palette = { o: 0x6d3b38, d: 0xb98a7c, m: 0xdcb9a6, l: 0xf6e6d8 };
const POUCH: Palette = { o: 0x1f3a44, s: 0xb98a58, d: 0x3f7f8c, m: 0x62aab5, l: 0xb7e3e6, w: 0xf3ffff };
const SALT: Palette = { x: 0xf3ead4, o: 0x24404d };

const LUMP = [
  "............",
  "....oooo....",
  "..oollllmo..",
  ".ollllmmmdo.",
  ".ollmlmmmdo.",
  "ollmmmmdmmdo",
  "olmmdmmmmddo",
  "ommmmmlmdddo",
  "odmmmmmmddo.",
  ".oddmddddo..",
  "..oooooooo..",
  "............",
];

const CRATE = [
  "oooooooooooo",
  "olllllllllmo",
  "oloooooooomo",
  "olodmmmmlomo",
  "olommmmlmomo",
  "olommmlmmomo",
  "olommlmmmomo",
  "olomlmmmmomo",
  "ololmmmmdomo",
  "oloooooooomo",
  "ommmmmmmmmdo",
  "oooooooooooo",
];

const ITEMS: Readonly<Record<string, readonly [readonly string[], Palette]>> = {
  limestone: [LUMP, STONE],
  driftwood: [
    [
      "............",
      ".........oo.",
      "........olmo",
      ".oo....olmdo",
      ".olo..olmdo.",
      "..omoolmdo..",
      "...olmmdo...",
      "..olmmdo....",
      ".olmdmoo....",
      "olmdo.omo...",
      "omdo...oo...",
      ".oo.........",
    ],
    WOOD,
  ],
  ladder: [
    [
      ".oo......oo.",
      ".lo......lo.",
      ".llllllllmo.",
      ".mdddddddmo.",
      ".lo......lo.",
      ".llllllllmo.",
      ".mdddddddmo.",
      ".lo......lo.",
      ".llllllllmo.",
      ".mdddddddmo.",
      ".lo......lo.",
      ".oo......oo.",
    ],
    WOOD,
  ],
  pickaxe: [
    [
      "...sssss....",
      "..sllllls...",
      "...sssslmo..",
      "......mmos..",
      ".....mdosls.",
      "....mdo.sls.",
      "...mdo..sls.",
      "..mdo...sls.",
      ".mdo.....s..",
      "mdo.........",
      "do..........",
      "............",
    ],
    TOOL,
  ],
  "scrap-metal": [
    [
      "............",
      "..sssssss...",
      ".slllllllss.",
      ".slsllmmmms.",
      ".sllmmrrmms.",
      ".slmmrrrsms.",
      "..smmmrmmms.",
      "..slmmmmmds.",
      ".slmmmmdds..",
      ".smsmdds.s..",
      "..sssss.....",
      "............",
    ],
    METAL,
  ],
  sailcloth: [
    [
      "............",
      ".ooooooooo..",
      ".ollllllldo.",
      ".olmmmmmddo.",
      ".olddddddmo.",
      ".olmmmmmmdo.",
      ".olmmmmmddo.",
      ".olddddddmo.",
      ".olmmmmmmdo.",
      ".olmmmmodoo.",
      "..ooooooo...",
      "............",
    ],
    CLOTH,
  ],
  "algae-fiber": [
    [
      "...oo...oo..",
      "..olo..olo..",
      "..omo..olmo.",
      "...omo.omo..",
      "...olmomo...",
      ".oo.omlmo.oo",
      "olmo.ommoolo",
      ".omo.omoolmo",
      "..omoommmmo.",
      "...ommmdoo..",
      "....omdo....",
      ".....oo.....",
    ],
    ALGAE,
  ],
  "coral-fragment": [
    [
      "...oo....oo.",
      "..oloo..olo.",
      "..olmo.olmo.",
      "...omo.omo..",
      ".oo.omomdo..",
      "olmo.olmo.o.",
      ".omoolmdoolo",
      "..ommmmooldo",
      "...oommmmdo.",
      "....olmddo..",
      "....ommdo...",
      "....oooo....",
    ],
    CORAL,
  ],
  "air-pouch": [
    [
      "....oooo....",
      "....osso....",
      ".....oo.....",
      "...oooooo...",
      "..ollmmmdo..",
      ".ollwmmmmdo.",
      ".olwmmmmmdo.",
      ".olmmmmwmdo.",
      ".ommmmmmmdo.",
      ".odmmmmmddo.",
      "..odddddoo..",
      "...ooooo....",
    ],
    POUCH,
  ],
  "plank-platform": [
    [
      "............",
      "............",
      "oooooooooooo",
      "ollllollllmo",
      "ommmdommmmdo",
      "oooooooooooo",
      ".omdo..omdo.",
      ".omdo..omdo.",
      ".omdo..omdo.",
      ".omdo..omdo.",
      ".oooo..oooo.",
      "............",
    ],
    WOOD,
  ],
  "sluice-bracket": [
    [
      "............",
      ".ssssss.....",
      ".slllms.....",
      ".slkmms.....",
      ".slmmms.....",
      ".slmms......",
      ".slmms......",
      ".slmmmsssss.",
      ".slmmmmmmms.",
      ".slkmmmmkds.",
      ".sssssssss..",
      "............",
    ],
    METAL,
  ],
  "reef-block": [
    [
      "oooooooooooo",
      "ollllmlllmdo",
      "olmmmommmmdo",
      "olmommmmommo",
      "ommmmmommmdo",
      "olmmdmmmmmdo",
      "olommmmmdmdo",
      "ommmmommmmdo",
      "olmmmmmmommo",
      "omdmmmommddo",
      "odddmdddddoo",
      "oooooooooooo",
    ],
    CORAL,
  ],
};

const GLYPHS: Readonly<Record<GlyphName, readonly string[]>> = {
  jump: [
    ".....xx.....",
    "....xxxx....",
    "...xxxxxx...",
    "..xxxxxxxx..",
    ".xxx.xx.xxx.",
    ".xx..xx..xx.",
    ".....xx.....",
    ".....xx.....",
    "............",
    "............",
    ".xxxxxxxxxx.",
    "............",
  ],
  mine: [
    "...xxxxx....",
    "..xxxxxxx...",
    "......xxxx..",
    "......xxxx..",
    ".....xx.xxx.",
    "....xx..xxx.",
    "...xx...xxx.",
    "..xx.....xx.",
    ".xx......x..",
    "xx..........",
    "x...........",
    "............",
  ],
  build: [
    ".......xx...",
    ".......xx...",
    ".....xxxxxx.",
    ".....xxxxxx.",
    ".......xx...",
    ".......xx...",
    "............",
    "xxxxx.xxxxxx",
    "xxxxx.xxxxxx",
    "............",
    "xx.xxxxxx.xx",
    "xx.xxxxxx.xx",
  ],
  interact: [
    ".....xx.....",
    "...x.xx.x...",
    "..xx.xx.xx..",
    "..xx.xx.xx..",
    "..xx.xx.xx..",
    "..xxxxxxxx.x",
    "..xxxxxxxxxx",
    "..xxxxxxxxx.",
    "..xxxxxxxx..",
    "...xxxxxx...",
    "...xxxxxx...",
    "............",
  ],
  bag: [
    "....xxxx....",
    "...xx..xx...",
    "...x....x...",
    "..xxxxxxxx..",
    ".xxxxxxxxxx.",
    ".xxxxxxxxxx.",
    ".oooxxxxooo.",
    ".xxxooooxxx.",
    ".xxxxooxxxx.",
    ".xxxxxxxxxx.",
    ".xxxxxxxxxx.",
    "..xxxxxxxx..",
  ],
  close: [
    "............",
    ".xx......xx.",
    ".xxx....xxx.",
    "..xxx..xxx..",
    "...xxxxxx...",
    "....xxxx....",
    "....xxxx....",
    "...xxxxxx...",
    "..xxx..xxx..",
    ".xxx....xxx.",
    ".xx......xx.",
    "............",
  ],
};

export function drawGlyph(name: GlyphName): PixelImage {
  return fromRows(GLYPHS[name], SALT);
}

/** Gegenstände ohne eigenes Bild bekommen eines nach ihrer Art, in einer Farbe, die zu ihrer Kennung gehört. */
export function drawItem(item: ItemDef): PixelImage {
  const own = ITEMS[item.id];
  if (own) return fromRows(...own);
  return fromRows(item.kind === "material" ? LUMP : CRATE, tinted(item.id));
}

/**
 * Runder Knopf mit Rand und Glanzkante. `fill` und `rim` sind 0xRRGGBB, `alpha` gilt nur für die Fläche.
 */
export function drawDisc(size: number, fill: number, rim: number, alpha: number): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4);
  const center = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - center, y - center);
      if (distance > size / 2) continue;
      const isRim = distance > size / 2 - 1.6;
      const lit = !isRim && distance > size / 2 - 2.6 && y < center;
      put(data, y * size + x, isRim || lit ? rim : fill, isRim ? 255 : lit ? 110 : Math.round(alpha * 255));
    }
  }
  return { width: size, height: size, data };
}

function fromRows(rows: readonly string[], palette: Palette): PixelImage {
  const data = new Uint8ClampedArray(ICON_SIZE * ICON_SIZE * 4);
  rows.forEach((row, y) => {
    for (let x = 0; x < ICON_SIZE; x++) {
      const color = palette[row.charAt(x)];
      if (color !== undefined) put(data, y * ICON_SIZE + x, color, 255);
    }
  });
  return { width: ICON_SIZE, height: ICON_SIZE, data };
}

function put(data: Uint8ClampedArray, pixel: number, color: number, alpha: number): void {
  data.set([color >> 16, (color >> 8) & 255, color & 255, alpha], pixel * 4);
}

function tinted(id: string): Palette {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  // Goldener Winkel: Auch ähnliche Kennungen landen weit auseinander im Farbkreis.
  const hue = ((hash % 997) * 137.508) % 360;
  return { o: hsl(hue, 0.25, 0.2), d: hsl(hue, 0.28, 0.4), m: hsl(hue, 0.32, 0.55), l: hsl(hue, 0.4, 0.76) };
}

function hsl(hue: number, saturation: number, lightness: number): number {
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255);
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}
