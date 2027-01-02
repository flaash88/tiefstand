import { TILE_SIZE, type ArtProvider, type MapObjectKind, type PixelImage } from "../contracts";
import { drawBundle } from "./bundle";
import { drawEffect, drawEffectLight } from "./combat/effects";
import { drawAction } from "./combat/fighting";
import { drawSpoil, spoils } from "./boss/spoils";
import { drawTool } from "./combat/gear";
import { gadgets } from "./combat/gadgets";
import { drawLoot } from "./combat/loot";
import { drawProjectile } from "./combat/projectiles";
import { drawDanger, drawStranded } from "./combat/stranded";
import { drawSmithing } from "./forging/smithing";
import { drawItem } from "./icons";
import { landscape } from "./landscape";
import { incoming } from "./combat/incoming";
import { drawBuilt, isBuilt } from "./landscape/built";
import { daylightAt } from "./landscape/daylight";
import { drawFigure } from "./landscape/figure";
import { drawMapObject, isScenic } from "./landscape/objects";
import { drawStationPicture } from "./things/stations";
import { drawPiece, drawPieceTurn, isBackdrop, isPiece } from "./pieces";
import { DAWN_SKY, DUSK_SKY, NIGHT_SEA, NIGHT_SKY, SKY, WATER, WOOD } from "./stilprobe/palette";
import { hash, mix, noise, pick } from "./stilprobe/pixels";

/** Einzelne Kacheln aus F1: einfarbige Flächen mit etwas Körnung. Das Riff malt `landscape`, diese bleiben für alles ohne eigenes Gelände. */
const TILE_COLORS: Readonly<Record<string, { readonly wet: number; readonly dry: number }>> = {
  rock: { wet: 0x1b3440, dry: 0x3f3336 },
  limestone: { wet: 0x5c7a70, dry: 0xa49680 },
  coral: { wet: 0x9a4d4a, dry: 0xb2554b },
  "brittle-limestone": { wet: 0x8fa39a, dry: 0xd3c5a4 },
  "cave-stone": { wet: 0x3c5359, dry: 0x57555a },
  "calcite-vein": { wet: 0x4a50a2, dry: 0x6f78cc },
  algae: { wet: 0x378a60, dry: 0x378a60 },
  "dry-algae": { wet: 0x856636, dry: 0xb18d4c },
};
/** Aufgewirbelter Kalk im Wasser. */
const SILT = 0x5b9486;
const UNKNOWN = { wet: 0xff00ff, dry: 0xff00ff };

const OBJECT_COLORS: Readonly<Partial<Record<MapObjectKind, number>>> = {
  radio: 0xffb347,
  sluice: 0x9c4a2f,
  voice: 0x7fd6c2,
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

/** Das feste Hafendeck: oben zwei Bretter von der Kante, darunter ein Balken und die Köpfe der Querhölzer. */
function deckAt(x: number, y: number, variant: number): number {
  const board = variant * 2 + (x >> 3);
  const grain = noise((x + variant * 16) / 5, y, 201) * 0.2;
  let level = 0.68 + hash(board, 0, 202) * 0.14 - (x % 8 === 0 ? 0.4 : 0) + (y === 0 ? 0.18 : 0);
  if (y === 4) level = 0.08;
  else if (y > 4 && y < 11) level = 0.36 + grain - (y === 10 ? 0.16 : 0) + (y === 5 ? 0.08 : 0);
  else if (y >= 11) level = 0.1 + (x >= 5 && x < 11 ? 0.28 : 0) + grain * 0.4;
  return pick(WOOD, level, x, y, 0.14);
}

export const art: ArtProvider = {
  drawStation: drawStationPicture,
  drawSmithing,
  incoming,
  gadgets,
  spoils,
  isPiece: ({ id }) => isPiece(id),
  isBackdrop: ({ id }) => isBackdrop(id),
  drawTurn: drawPieceTurn,
  drawTile(tile, wet, variant) {
    if (tile.id === "harbor-deck") return image(TILE_SIZE, TILE_SIZE, (x, y) => shade(deckAt(x, y, variant), wet ? 0.75 : 1));
    if (isBuilt(tile.id)) return drawBuilt(tile.id, wet, variant);
    if (isPiece(tile.id)) return drawPiece(tile.id, wet, variant);
    const colors = TILE_COLORS[tile.id] ?? UNKNOWN;
    const base = wet ? colors.wet : colors.dry;
    return image(TILE_SIZE, TILE_SIZE, (x, y) => {
      if (!tile.solid) {
        const drawn = tile.climbable ? x === 3 || x === 12 || (y % 4 === 1 && x > 3 && x < 12) : (x + (y >> 2)) % 5 === 0;
        return drawn ? base : null;
      }
      const grain = ((x >> 1) * 31 + (y >> 1) * 17 + variant * 7) % 11;
      return shade(base, y === 0 ? 1.2 : 0.9 + grain * 0.015);
    });
  },

  drawPlayer: (pose, look) => drawAction(pose, look) ?? drawFigure(pose, look),

  drawStranded,
  drawDanger,
  drawEffect,
  drawEffectLight,
  drawProjectile,
  drawLoot,
  drawTool,

  drawObject(object) {
    if (isScenic(object)) return null;
    const drawn = drawMapObject(object);
    if (drawn) return drawn;
    // Ohne eigenes Bild liegt dort, was man danach in der Tasche hat.
    if (object.kind === "pickup") return drawSpoil(object.contents.item) ?? drawItem({ id: object.contents.item, kind: "material" });
    const color = OBJECT_COLORS[object.kind];
    if (color === undefined) return null;
    return image(14, 14, (x, y) => (x === 0 || y === 0 || x === 13 || y === 13 ? shade(color, 0.6) : color));
  },

  drawBundle,

  // Vor der Welt liegt nur ein Hauch Wasser, alles andere ist schon nass gemalt. Nach dem Absenken färbte er sonst tiefen Fels.
  atmosphere: ({ dryness, minuteOfDay }) => {
    const { night, dawn, dusk } = daylightAt(minuteOfDay);
    const sky = mix(mix(mix(SKY[5] ?? 0, DAWN_SKY, dawn), DUSK_SKY, dusk), NIGHT_SKY[2] ?? 0, night);
    // Sinkt das Meer, wühlt es den Grund auf. Danach klärt es sich wieder.
    const silt = 4 * dryness * (1 - dryness);
    const water = mix(mix(WATER[4] ?? 0, SILT, 0.7 * silt), NIGHT_SEA, night);
    return { sky, water, waterAlpha: 0.1 * (1 - dryness) + 0.14 * silt * (1 - 0.5 * night) };
  },

  landscape,
};
