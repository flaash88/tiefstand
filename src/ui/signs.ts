import type { EquipmentSlot, PixelImage } from "../contracts";
import type { AtPlace, PlaceId, SectionId } from "./recipes";
import type { WearSlot } from "./wardrobe";

/** Kleine Zeichen für die Abschnitte im Craften-Fenster, neun mal neun Punkte. */
const SIGNS = {
  now: ["........#", ".......##", "......##.", "#....##..", "##..##...", ".####....", "..##.....", ".........", "........."],
  favourites: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..#####..", ".###.###.", ".#.....#."],
  star: ["....#....", "....#....", "...#.#...", "####.####", ".#.....#.", "..#...#..", "..#.#.#..", ".##...##.", ".#.....#."],
  pin: ["....###..", "...#####.", "...#####.", "...#####.", "....###..", "....#....", "...#.....", "..#......", ".#......."],
  tool: ["..#####..", ".#..#..#.", "#...#...#", "....#....", "....#....", "....#....", "....#....", "....#....", "....#...."],
  diving: ["...###...", "..#...#..", "..#.#.#..", "..#...#..", "...###...", ".#.......", "#.#...#..", ".#...#.#.", "......#.."],
  weapon: ["....#....", "...###...", "..#.#.#..", "....#....", "....#....", "....#....", "....#....", "....#....", "....#...."],
  building: ["#########", "#...#...#", "#...#...#", "#########", "..#...#..", "..#...#..", "#########", "#...#...#", "#########"],
  furniture: [".#.......", ".#.......", ".#.......", ".#######.", ".#######.", ".#.....#.", ".#.....#.", ".#.....#.", "........."],
  food: ["..#..#...", "...#..#..", "..#..#...", ".........", "#########", ".#######.", ".#######.", "..#####..", "........."],
  clothing: [".##...##.", "####.####", "#########", "#.#####.#", "..#####..", "..#####..", "..#####..", "..#####..", "........."],
  material: ["...###...", "...#.#...", "...###...", ".........", ".###.###.", ".#.#.#.#.", ".###.###.", ".........", "........."],
  named: ["..###....", ".#...#...", "#.....#..", "#.....#..", "#.....#..", ".#...#...", "..####...", "......##.", ".......##"],
  needing: ["...###...", "...#.#...", "...###...", ".........", ".###.###.", ".#.#.#.#.", ".###.###.", ".........", "........."],
  search: ["..###....", ".#...#...", "#.....#..", "#.....#..", "#.....#..", ".#...#...", "..####...", "......##.", ".......##"],
} satisfies Readonly<Record<Exclude<SectionId, AtPlace> | "star" | "pin" | "search", readonly string[]>>;
/** Leere Plätze: was hierher gehört, zwölf mal zwölf Punkte wie die Gegenstände. */
const PLACES: Readonly<Record<EquipmentSlot | WearSlot, readonly string[]>> = {
  head: ["............", "...######...", "..########..", ".##########.", ".##......##.", ".##......##.", ".##......##.", ".##########.", "..########..", ".##########.", "############", "............"],
  chest: ["............", "..###..###..", ".####..####.", "#####..#####", "#####..#####", "##.##..##.##", "##.##..##.##", "##.##..##.##", "##.##..##.##", "...##..##...", "...##..##...", "............"],
  legs: ["............", "..########..", "..########..", "..###..###..", "..###..###..", "..###..###..", "..###..###..", "..###..###..", "..###..###..", "..###..###..", "..###..###..", "............"],
  feet: ["............", "..#####.....", "..#####.....", "..#####.....", "..#####.....", "..#####.....", "..######....", "..########..", "..#########.", "..#########.", "..#########.", "............"],
  air: ["............", "....####....", "..##....##..", ".#........#.", ".#..#.....#.", "#..#.......#", "#..........#", ".#........#.", ".#........#.", "..##....##..", "....####....", "............"],
  light: ["............", ".....##.....", ".#...##...#.", "..#......#..", "....####....", "...######...", ".#.######.#.", "...######...", "....####....", "..#......#..", ".#...##...#.", ".....##....."],
  melee: ["..........##", ".........###", "........###.", ".......###..", "......###...", "..#..###....", "..#####.....", "...###......", "..#####.....", ".###..#.....", "###.........", "##.........."],
  ranged: [".......#####", "........####", ".........###", "........####", ".......##..#", "......##....", ".....##.....", "....##......", "...##.......", ".###........", ".###........", "#..........."],
  gadget: ["...######...", "..#......#..", ".#........#.", "############", ".##########.", ".##########.", ".##########.", "..########..", "..########..", "..########..", "...######...", "............"],
};
export const drawPlace = (slot: EquipmentSlot | WearSlot): PixelImage => paint(PLACES[slot], [203, 178, 135]);

/** Werkplätze, zwölf mal zwölf Punkte wie die Gegenstände. */
const INKS: Readonly<Record<string, number>> = { k: 0x24191a, w: 0xe2c79b, m: 0xa97b4f, d: 0x7d5838, l: 0xf0e4c8, c: 0xccba98, s: 0x9b8d72, i: 0x8fa3a5, g: 0x56666f, y: 0xffce70, Y: 0xfff1b8, r: 0xc4683e, f: 0xdcd3ba, h: 0xf7d0a6, e: 0x58b27c };
const WORKPLACES: Readonly<Record<string, readonly string[]>> = {
  hand: ["............", "...kk.kk....", "..khkhhkkk..", "..khkhhkhk..", "..khkhhkhkk.", "..khhhhhhkhk", "kkkhhhhhhhhk", "khkhhhhhhhhk", "khhhhhhhhhk.", ".khhhhhhhhk.", "..kkhhhhkk..", "....kkkk...."],
  workbench: ["............", ".....kkkk...", "....kiiigk..", ".....kkmk...", "kkkkkkkkkkkk", "kwwwwwwwwwwk", "kddddddddddk", "kkkkkkkkkkkk", ".kmk....kmk.", ".kmk....kmk.", ".kdk....kdk.", ".kkk....kkk."],
  forge: ["....kkkk....", "....kcsk....", "...kkcskk...", "..kcccccsk..", ".kccccccssk.", ".kcckkkkcsk.", ".kckryyrksk.", ".kckyYYyksk.", ".kckyYYyksk.", "kkkkkkkkkkkk", "kccsccscccsk", "kkkkkkkkkkkk"],
  kitchen: ["...e..e.....", "....e..e....", "..kkkkkkkk..", ".kkiiiiggkk.", "..kiiigggk..", "...kkkkkk...", "kkkkkkkkkkkk", "kllkllllkllk", "klck.yr.kcsk", "kcskyYykkcsk", "kcskkkkkkcsk", "kkkkkkkkkkkk"],
  "sewing-table": ["..kk........", ".kfwk...kk..", ".kfwkkkkfik.", "..kk.kfffikk", "kkkkkffffffk", "kwwwwkffffwk", "kddddkfffkdk", "kkkkkkkffkkk", ".kmk...kkmk.", ".kmk....kmk.", ".kdk....kdk.", ".kkk....kkk."],
};
/** Ein Werkplatz, von dem man noch nichts weiß. */
const UNKNOWN_PLACE = ["............", "...######...", "..########..", ".##########.", ".##########.", ".##########.", "..########..", "...######...", "....####....", "...######...", "..########..", "............"];
export function drawWorkplace(id: PlaceId): PixelImage {
  const rows = WORKPLACES[id];
  if (!rows) return paint(UNKNOWN_PLACE, SHADE);
  const data = new Uint8ClampedArray(12 * 12 * 4);
  for (const [y, row] of rows.entries()) {
    for (const [x, sign] of [...row].entries()) {
      const ink = INKS[sign];
      if (ink !== undefined) data.set([ink >> 16, (ink >> 8) & 255, ink & 255, 255], (y * 12 + x) * 4);
    }
  }
  return { width: 12, height: 12, data };
}

type Color = readonly [red: number, green: number, blue: number];

function paint(rows: readonly string[], color: Color): PixelImage {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * rows.length * 4);
  for (const [y, row] of rows.entries()) for (const [x, sign] of [...row].entries()) if (sign === "#") data.set([...color, 255], (y * width + x) * 4);
  return { width, height: rows.length, data };
}

const SHADE: Color = [69, 96, 107];
/** Nur der Umriss: Man sieht, dass da noch etwas kommt, aber nicht, was. */
export function shadeOf({ width, height, data }: PixelImage): PixelImage {
  const shade = new Uint8ClampedArray(data.length);
  for (let at = 0; at < data.length; at += 4) if ((data[at + 3] ?? 0) > 127) shade.set([...SHADE, 255], at);
  return { width, height, data: shade };
}

export const drawSign = (id: keyof typeof SIGNS, color: Color): PixelImage => paint(SIGNS[id], color);
