import { TILE_SIZE, type ArtProvider, type MapObjectKind, type PixelImage } from "../contracts";

/** Platzhalter aus F1: einfarbige Flächen mit etwas Körnung. Aussehen kommt mit M2. */

const TILE_COLORS: Readonly<Record<string, number>> = {
  rock: 0x3b4252,
  limestone: 0xb9b49a,
  coral: 0xc8665a,
  "dead-coral": 0xd8cfc0,
  algae: 0x3f8f5f,
  planks: 0x8a6240,
  ladder: 0xc79a5b,
};
const UNKNOWN_COLOR = 0xff00ff;
const FIGURE = 0x10151c;
/** Ein Farbakzent je Spielerplatz. */
const ACCENTS = [0xffb347, 0x7fd6c2, 0xe07a8b, 0xc7b8ff] as const;

const OBJECT_COLORS: Readonly<Partial<Record<MapObjectKind, number>>> = {
  radio: 0xffb347,
  sluice: 0x9c4a2f,
  voice: 0x7fd6c2,
  pickup: 0xa97b4f,
  prop: 0xe8dcc0,
};

type Paint = (x: number, y: number) => number | null;

/** `paint` liefert die Farbe als 0xRRGGBB oder null für durchsichtig. */
function image(width: number, height: number, paint: Paint): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = paint(x, y);
      if (color !== null) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function shade(color: number, factor: number): number {
  const channel = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
}

export const art: ArtProvider = {
  drawTile(tile, wet, variant) {
    const base = shade(TILE_COLORS[tile.id] ?? UNKNOWN_COLOR, wet ? 0.75 : 1);
    return image(TILE_SIZE, TILE_SIZE, (x, y) => {
      if (!tile.solid) {
        const drawn = tile.climbable ? x === 3 || x === 12 || (y % 4 === 1 && x > 3 && x < 12) : (x + (y >> 2)) % 5 === 0;
        return drawn ? base : null;
      }
      const grain = ((x >> 1) * 31 + (y >> 1) * 17 + variant * 7) % 11;
      return shade(base, y === 0 ? 1.2 : 0.9 + grain * 0.015);
    });
  },

  drawPlayer(pose, { slot }) {
    const accent = ACCENTS[slot % ACCENTS.length] ?? ACCENTS[0];
    const strides = pose === "run" ? [0, 2, 0, -2] : [1];
    return strides.map((stride) =>
      image(12, 28, (x, y) => {
        if (y < 8) return x >= 3 && x <= 8 ? (y >= 3 && y <= 4 && x >= 6 ? accent : FIGURE) : null;
        if (y < 19) return x >= 2 && x <= 9 ? FIGURE : null;
        const leg = Math.round((stride * (y - 19)) / 8);
        return Math.abs(x - 4 - leg) <= 1 || Math.abs(x - 7 + leg) <= 1 ? FIGURE : null;
      }),
    );
  },

  drawObject(object) {
    const color = OBJECT_COLORS[object.kind];
    if (color === undefined) return null;
    return image(14, 14, (x, y) => (x === 0 || y === 0 || x === 13 || y === 13 ? shade(color, 0.6) : color));
  },

  atmosphere: ({ dryness }) => ({ sky: 0x9ec9d6, water: 0x1c6f86, waterAlpha: 0.45 * (1 - dryness * 0.3) }),
};
