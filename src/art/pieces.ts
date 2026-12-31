import { TILE_SIZE, type PixelImage, type TileId } from "../contracts";
import { AMBER, GLOW, HOT, INK } from "./stilprobe/palette";

/**
 * Bauteile, die als einzelnes Bild dastehen und nicht ins gewachsene Gelände gehören. Schlichte Fassung, damit sich F17 spielen lässt.
 * Die richtigen Bilder kommen mit M23.
 */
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
  r: 0xb5533a,
};

const LIMESTONE_WALL = [
  "hhhhhhhshhhhhhhh",
  "hcccccksccccccck",
  "hccccckscccccckk",
  "hcckcckscccckcck",
  "kkkkkkksckkkkkkk",
  "ssssssssssssssss",
  "hhhshhhhhhhhshhh",
  "ccksccccccckscch",
  "ccksccckccckscck",
  "cckscccccckkscck",
  "kkkskkkkkkkkskkk",
  "ssssssssssssssss",
  "hhhhhhhshhhhhhhh",
  "hcccccksccckccck",
  "hkkkkkkskkkkkkkk",
  "ssssssssssssssss",
];
const WOOD_WALL = [
  "llllillllillllil",
  "wwwdiwwwdiwwwdiw",
  "wmwdiwwwdiwmwdiw",
  "wmwdiwwwdiwmwdiw",
  "wwwdiwmwdiwwwdiw",
  "wwwdiwmwdiwwwdiw",
  "wwwdiwwwdiwwwdiw",
  "wimdiwimdiwimdiw",
  "mmmdimmmdimmmdim",
  "wwwdiwwwdiwwwdiw",
  "wwwdiwwwdiwmwdiw",
  "wmwdiwwwdiwmwdiw",
  "wmwdiwwwdiwwwdiw",
  "wwwdiwmwdiwwwdiw",
  "wwwdiwmwdiwwwdiw",
  "ddddiddddiddddid",
];
const DOOR_TOP = [
  "iiiiiiiiiiiiiiii",
  "illllllllllllldi",
  "iwddddddddddddmi",
  "iwdllwdllwdllwdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdbbbbbbbbbbbdi",
  "iwdiiiiiiiiiiidi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwmmdwwmdwwmdi",
  "iwdwwmdwwmdwmmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwaadi",
];
const DOOR = [
  "iwdwwmdwwmdwaidi",
  "iwdwwmdwwmdwaadi",
  "iwdwwmdwwmdwwmdi",
  "iwdwmmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwmmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdbbbbbbbbbbbdi",
  "iwdiiiiiiiiiiidi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwmmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdwwmdwwmdwwmdi",
  "iwdmmmdmmmdmmmdi",
  "iwddddddddddddmi",
  "iiiiiiiiiiiiiiii",
];
const DOOR_OPEN_TOP = [
  "iiiiiiiiiiiiiiii",
  "illllllllllllldi",
  "iwddddddddddddmi",
  "iwdlwi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdbbi........di",
  "iwdiii........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwai........di",
  "iwdwai........di",
];
const DOOR_OPEN = [
  "iwdwai........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdbbi........di",
  "iwdiii........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdwmi........di",
  "iwdmmi........di",
  "iwdddi........di",
  "iiiiiiiiiiiiiiii",
];
const RAILING = [
  "................",
  "................",
  "................",
  "................",
  "llllllllllllllll",
  "wwwwmwwwwwwwmwww",
  "iiiiiiiiiiiiiiii",
  "..lmi......lmi..",
  "..wmi......wmi..",
  "..wmi......wmi..",
  "llllllllllllllll",
  "mmmmmmdmmmmmmmdm",
  "..wmi......wmi..",
  "..wmi......wmi..",
  "..wmi......wmi..",
  "..mdi......mdi..",
];
const LANTERN = [
  "......iiii......",
  ".....i....i.....",
  ".....i....i.....",
  ".....ibbbbi.....",
  "....ibbbbbdi....",
  "...iiiiiiiiii...",
  "...ibgggggggi...",
  "...ibggoogggi...",
  "...ibgooooggi...",
  "...ibgooooggi...",
  "...ibaooooagi...",
  "...ibaaooaagi...",
  "...iiiiiiiiii...",
  "...ibbbbbbbdi...",
  "..ibbbbbbbbddi..",
  "..iiiiiiiiiiii..",
];
const WAYMARK = [
  "................",
  "................",
  "..iiiiiiiiii....",
  ".ihhhhhhhhchi...",
  ".ihccccccrcchi..",
  ".ihcccccccrcchi.",
  ".ihcrrrrrrrrcchi",
  ".ihcrrrrrrrrccki",
  ".ihcccccccrccki.",
  ".ihccccccrccki..",
  ".ikkkkkkkkkki...",
  "..iiiiiiiiii....",
  "................",
  "................",
  "................",
  "................",
];

/** Dreht um ein Viertel im Uhrzeigersinn: aus rechts wird unten. */
const turned = (rows: readonly string[]) => rows.map((_, y) => rows.map((__, x) => rows[rows.length - 1 - x]?.[y] ?? ".").join(""));
const DOWN = turned(WAYMARK);
/** Gespiegelt statt gedreht, damit das Licht weiter von oben kommt. */
const LEFT = WAYMARK.map((row) => [...row].toReversed().join(""));
const UP = DOWN.toReversed();

const PIECES: Readonly<Record<TileId, readonly string[]>> = {
  "limestone-wall": LIMESTONE_WALL,
  "wood-wall": WOOD_WALL,
  door: DOOR,
  "door-top": DOOR_TOP,
  "door-open": DOOR_OPEN,
  "door-open-top": DOOR_OPEN_TOP,
  railing: RAILING,
  lantern: LANTERN,
  "waymark-right": WAYMARK,
  "waymark-down": DOWN,
  "waymark-left": LEFT,
  "waymark-up": UP,
};

export const isPiece = (tile: TileId): boolean => Object.hasOwn(PIECES, tile);

/** Leuchtendes bleibt auch nass hell. */
const SHINES = new Set(["g", "o"]);

function draw(rows: readonly string[], isWet: boolean, size = TILE_SIZE): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4);
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const color = COLORS[char];
      if (color === undefined) return;
      const light = isWet && !SHINES.has(char) ? 0.78 : 1;
      data.set([(color >> 16) * light, ((color >> 8) & 255) * light, (color & 255) * light, 255], (y * size + x) * 4);
    });
  });
  return { width: size, height: size, data };
}

export const drawPiece = (tile: TileId, isWet: boolean): PixelImage => draw(PIECES[tile] ?? [], isWet);

/** Für die Tasche, 12 × 12. */
const ICONS: Readonly<Record<string, readonly string[]>> = {
  "limestone-wall": [".iiiiiiiiii.", "ihhhhshhhhhi", "ihcckshcccki", "ikkkkskkkkki", "issssssssssi", "ihhshhhhhshi", "icksccccksci", "ikkskkkkkski", "issssssssssi", "ihhhhshhhhhi", "ikkkkskkkkki", ".iiiiiiiiii."],
  "wood-wall": ["iiiiiiiiiiii", "illdilldilli", "iwmdiwwdiwwi", "iwmdiwwdiwmi", "iwwdiwmdiwmi", "iwwdiwmdiwwi", "iwwdiwwdiwwi", "iwwdiwwdiwwi", "iwmdiwwdiwwi", "iwwdiwwdiwmi", "iddiiddiiddi", ".i..i..i..i."],
  door: ["..iiiiiiii..", "..illllldi..", "..iwwdwwdi..", "..ibbbbbdi..", "..iwwdwwdi..", "..iwwdwwdi..", "..iwwdwadi..", "..iwwdwwdi..", "..ibbbbbdi..", "..iwwdwwdi..", "..immdmmdi..", "..iiiiiiii.."],
  railing: ["............", "............", "iiiiiiiiiiii", "llllllllllll", "wwwwmwwwwwmw", "iiiiiiiiiiii", ".ilmi..ilmi.", "lllllllllllw", "mmmmdmmmmmdm", ".iwmi..iwmi.", ".imdi..imdi.", ".iiii..iiii."],
  lantern: ["....iiii....", "...i....i...", "...ibbbbi...", "..iiiiiiii..", "..iggggggi..", "..iggooggi..", "..igooooai..", "..igooooai..", "..iagooaai..", "..iiiiiiii..", ".ibbbbbbddi.", ".iiiiiiiiii."],
  waymark: ["............", ".iiiiiii....", "ihhhhhhhi...", "ihcccrcchi..", "ihccccrcchi.", "ihcrrrrrcchi", "ihcccrrcccki", "ihcccrccccki", "ihcccccccki.", "ikkkkkkkki..", ".iiiiiiii...", "............"],
};
const ICON_WIDTH = 12;
export function drawPieceIcon(item: string): PixelImage | null {
  const rows = Object.hasOwn(ICONS, item) ? ICONS[item] : undefined;
  return rows ? draw(rows, false, ICON_WIDTH) : null;
}
