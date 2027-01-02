import { TILE_SIZE, TILE_VARIANTS, type PixelImage, type TileId } from "../contracts";
import { AMBER, GLOW, HOT, INK } from "./stilprobe/palette";
import { Canvas } from "./stilprobe/pixels";
import { halfOf, paintDoor, swingDoor } from "./things/door";
import { paintDisplayCase, paintHearthWall, paintPedestal, paintShelf, paintStool } from "./things/furniture";
import { paintClothFlotsam, paintMetalFlotsam, paintWoodFlotsam } from "./things/flotsam";
import { paintLantern } from "./things/lantern";
import { paintLimestoneWall, paintRailing, paintWoodWall } from "./things/walls";
import { paintWaymark } from "./things/waymark";
import { drown } from "./things/wet";

/** Bauteile, die als einzelnes Bild dastehen und nicht ins gewachsene Gelände gehören. */
type Paint = (canvas: Canvas, variant: number, isWet: boolean) => void;
const SINGLE: Readonly<Record<TileId, Paint>> = {
  "limestone-wall": paintLimestoneWall,
  "wood-wall": paintWoodWall,
  railing: paintRailing,
  lantern: paintLantern,
  stool: paintStool,
  shelf: paintShelf,
  "hearth-wall": paintHearthWall,
  pedestal: paintPedestal,
  "display-case": paintDisplayCase,
  "flotsam-wood": paintWoodFlotsam,
  "flotsam-metal": paintMetalFlotsam,
  "flotsam-cloth": paintClothFlotsam,
  "waymark-right": (canvas) => paintWaymark(canvas, "right"),
  "waymark-down": (canvas) => paintWaymark(canvas, "down"),
  "waymark-left": (canvas) => paintWaymark(canvas, "left"),
  "waymark-up": (canvas) => paintWaymark(canvas, "up"),
};
/** Die Tür ist zwei Felder hoch und jede Hälfte eine Kachel. */
const DOORS: Readonly<Record<TileId, { readonly open: number; readonly isUpper: boolean }>> = {
  door: { open: 0, isUpper: false },
  "door-top": { open: 0, isUpper: true },
  "door-open": { open: 1, isUpper: false },
  "door-open-top": { open: 1, isUpper: true },
};

export const isPiece = (tile: TileId): boolean => Object.hasOwn(SINGLE, tile) || Object.hasOwn(DOORS, tile);

/** Hängt an der Wand oder ist selbst eine. */
const BACKDROPS: ReadonlySet<TileId> = new Set(["shelf", "hearth-wall", "display-case"]);
export const isBackdrop = (tile: TileId): boolean => BACKDROPS.has(tile);

/** Leuchtendes bleibt auch nass hell. */
const SHINES: ReadonlySet<number> = new Set([GLOW, HOT, AMBER, 0xffe3a0]);

export function drawPiece(tile: TileId, isWet: boolean, variant = 0): PixelImage {
  const door = DOORS[tile];
  if (door) return halfOf(isWet ? drown(paintDoor(door.open)) : paintDoor(door.open).toImage(), door.isUpper);
  const canvas = new Canvas(TILE_SIZE, TILE_SIZE);
  SINGLE[tile]?.(canvas, variant % TILE_VARIANTS, isWet);
  return isWet ? drown(canvas, SHINES) : canvas.toImage();
}

/** Bewegung, während sich eine Kachel in eine andere verwandelt. Gezeigt wird sie statt beider Hälften der Tür. */
export function drawPieceTurn(from: TileId, to: TileId, isWet: boolean): readonly PixelImage[] {
  const [before, after] = [DOORS[from], DOORS[to]];
  if (!before || !after || before.isUpper || after.isUpper || before.open === after.open) return [];
  return swingDoor(after.open > 0).map((canvas) => (isWet ? drown(canvas) : canvas.toImage()));
}

/** Farben der Symbole. */
const COLORS: Readonly<Record<string, number>> = {
  i: INK,
  // Treibholz von hell nach dunkel.
  l: 0xd9b98c,
  w: 0xb08a5e,
  m: 0x8a6643,
  d: 0x5f432f,
  // Kalk von hell nach dunkel.
  h: 0xefe4c8,
  c: 0xcfc0a0,
  k: 0xa99a7e,
  s: 0x7a6c5b,
  // Blech, Glut und die Farbe auf den Wegzeichen.
  b: 0x8d6a4c,
  g: GLOW,
  o: HOT,
  a: AMBER,
  r: 0xd96a4a,
  // Lack, Eisen und Glas der Tür.
  t: 0x43787a,
  T: 0x2f5a5a,
  S: 0xc8d6d0,
  p: 0x7fc0b4,
  P: 0x3b7f82,
};

function draw(rows: readonly string[], size: number): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4);
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const color = COLORS[char];
      if (color !== undefined) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (y * size + x) * 4);
    });
  });
  return { width: size, height: size, data };
}

/** Für die Tasche, 12 × 12. */
const ICONS: Readonly<Record<string, readonly string[]>> = {
  "limestone-wall": [".iiiiiiiiii.", "ihhhhshhhhhi", "ihcckshcccki", "ikkkkskkkkki", "issssssssssi", "ihhshhhhhshi", "icksccccksci", "ikkskkkkkski", "issssssssssi", "ihhhhshhhhhi", "ikkkkskkkkki", ".iiiiiiiiii."],
  "wood-wall": ["iiiiiiiiiiii", "illdilldilli", "iwmdiwwdiwwi", "iwmdiwwdiwmi", "iwwdiwmdiwmi", "iwwdiwmdiwwi", "iwwdiwwdiwwi", "iwwdiwwdiwwi", "iwmdiwwdiwwi", "iwwdiwwdiwmi", "iddiiddiiddi", ".i..i..i..i."],
  door: ["..iiiiiiii..", "..iwwwwwwi..", "..iwTttTmi..", "..iwtSStmi..", "..iwSppSmi..", "..iwSpPSmi..", "..iwtSSTmi..", "..iwtTtsmi..", "..iwtTtsmi..", "..iwSSStmi..", "..iwtTttmi..", "..iiiiiiii.."],
  railing: ["............", "............", "iiiiiiiiiiii", "llhlllllhlll", "wmwwwwmwwwwm", "iiiiiiiiiiii", "..iwmi.iwmi.", "hhhkhhhhkhhh", "iiiwmiiiwmii", "..iwmi.iwmi.", "..iwmi.iwmi.", "..iiii.iiii."],
  lantern: ["....iiii....", "...i....i...", "....illi....", "...ilbbbi...", "..iiiiiiii..", "..iggggggi..", "..igooooai..", "..igooooai..", "..igaooaai..", "..iiiiiiii..", ".ilbbbbbddi.", ".iiiiiiiiii."],
  waymark: ["............", "............", ".iiiiiiii...", "ihhhhrhhhi..", "ihhhhrrhhhi.", "ihrrrrrrhhhi", "ihrrrrrrhhci", "ihhhhrrhhci.", "iccccrccci..", ".iiiiiiii...", "............", "............"],
};
const ICON_WIDTH = 12;
export function drawPieceIcon(item: string): PixelImage | null {
  const rows = Object.hasOwn(ICONS, item) ? ICONS[item] : undefined;
  return rows ? draw(rows, ICON_WIDTH) : null;
}
