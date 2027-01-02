import type { ItemDef, ItemId, PieceState, PixelImage, Vec2 } from "../contracts";
import { drawPieceIcon } from "./pieces";
import { AMBER, HOT, SPAR } from "./stilprobe/palette";
import { GOODS } from "./things/goods";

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
/** Segeltuch, je Teil verschieden ausgeblichen wie an der Figur. Die Stiefel sind geteert. */
const CANVAS_TAN: Palette = { o: 0x3d3627, d: 0x726548, m: 0xa3946f, l: 0xc9bb97, t: 0xf0e6c8 };
const CANVAS_SLATE: Palette = { o: 0x25333a, d: 0x3f5057, m: 0x647980, l: 0x90a1a2, t: 0xc4b184, f: 0x93835c };
const TARRED: Palette = { o: 0x2a1a18, d: 0x4a2f28, m: 0x6d483b, l: 0x99705b, t: 0xdccdab };
const POUCH: Palette = { o: 0x1f3a44, s: 0xb98a58, d: 0x3f7f8c, m: 0x62aab5, l: 0xb7e3e6, w: 0xf3ffff };
/** Dieselben Farben wie in der Hand: heller Schaft, Eisen, stumpfes Salz, Algenschnur und Wasser im Eimer. */
const GEAR: Palette = { k: 0x37424c, w: 0xe2c79b, o: 0x9a6f47, l: 0xd5e2da, i: 0x8fa3a5, c: 0xf0e4c8, s: 0xb7a585, g: 0x58b27c, b: 0x4fa9bd, v: 0xc4eef0 };
const OAR: Palette = { k: 0x37424c, w: 0xe2c79b, o: 0x9a6f47, l: 0xeedcb8, m: 0xc2a37c, d: 0x9c7c5c, p: 0x8fc4bd, q: 0x4f8a8c };
const SOUP: Palette = { k: 0x2a1c1a, g: 0x4fa36a, m: 0x2f7a58, l: 0xa9dc8f, b: 0xd9b283, o: 0xa9794c, d: 0x7a5236, x: 0xcfd8cf };
const CAMP: Palette = { k: 0x2a211f, c: 0xece0c4, s: 0xccba98, d: 0x806e5c, L: 0xffce70, R: 0xc4683e, r: 0xe08a56, b: 0x7c4a38, o: 0x9a6f47 };
const SALTS: Palette = { k: 0x4b4242, w: 0xfcf6e2, l: 0xf0e4c8, c: 0xdccfb0, s: 0xb0a080 };
const SHELL: Palette = { k: 0x3a1a1c, l: 0xf0a878, m: 0xd0664a, h: 0xf7d0a6, d: 0x94402f };
/** Aus Beute gebaut: dieselbe Schale, dazu Wrackblech oder Kalk. */
const BEAST_GEAR: Palette = { ...SHELL, s: 0xd5e2da, i: 0x8fa3a5, g: 0x56666f, r: 0x58b27c, c: 0xf0e4c8, b: 0xb7a585 };
/** Vom Kalkrücken: altes Türkis, Kalk, das Rosa der Schere. */
const SPOILS: Palette = { k: 0x1f2a30, t: 0x67857c, u: 0x3f6163, q: 0x9aac97, c: 0xe9dfc4, w: 0xfcf6e2, s: 0xa49680, o: 0xa27a55, l: 0xcdaa78, d: 0x553a34, r: 0xa66a76, p: 0xd6a59c, e: 0x743f57, i: 0xd5e2da, g: 0x8aa099, a: 0x67b072 };
const VENOM: Palette = { k: 0x1f3328, l: 0xcee896, w: 0xf4ffd8, m: 0x8ebe78, g: 0xb6dc88, d: 0x548058, o: 0xb98a7c, e: 0xdcb9a6 };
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
  ...GOODS,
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
  "sailcloth-cap": [
    [
      "............",
      "............",
      "...oooooo...",
      "..olllmtmo..",
      ".ollmmmtmmo.",
      ".olmmmmtmmdo",
      "olmmmmmtmddo",
      "odtdtdtdtddo",
      "ooooollllllo",
      "....oodddddo",
      "......ooooo.",
      "............",
    ],
    CANVAS_TAN,
  ],
  "sailcloth-jacket": [
    [
      "...oo..oo...",
      "..ollooldo..",
      ".ollmlodmdo.",
      "ollmmmommmdo",
      "olomttommodo",
      "olommmtmmodo",
      "olomttommodo",
      "ttommmtmmott",
      "ooommmommooo",
      "..ommmtmdo..",
      "..otmtmtmo..",
      "..ooooooo...",
    ],
    CANVAS_TAN,
  ],
  "sailcloth-trousers": [
    [
      "..oooooooo..",
      "..otttttto..",
      "..olmmommo..",
      "..olmmommdo.",
      "..olmmoomdo.",
      ".olmmdoomdo.",
      ".olttt.ottto",
      ".oltft.otfto",
      ".olttt.ottto",
      ".olmdo.olmdo",
      ".otttto.otto",
      "..oooo..ooo.",
    ],
    CANVAS_SLATE,
  ],
  "sailcloth-boots": [
    [
      "............",
      ".ooooo.oooo.",
      ".otttttotttt",
      ".oolmmdolmdo",
      "..olmtdolmto",
      "..olmmdolmdo",
      "..olmtdolmto",
      "..olmmdolmmo",
      ".ollmmmdommo",
      "ollmmmmdommo",
      "ottttttttttt",
      ".oooooooooo.",
    ],
    TARRED,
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
  "boat-hook": [
    [
      ".........kk.",
      "........kllk",
      ".......kllk.",
      "......kllkkk",
      ".....klliiik",
      ".....kiikkik",
      "....kwok.kik",
      "...kwok.kkik",
      "..kwok.kiiik",
      ".kwok...kkk.",
      "kwok........",
      "kkk.........",
    ],
    GEAR,
  ],
  "salt-hammer": [
    [
      "....kkk.....",
      "...kiikkk...",
      "..kicllckkk.",
      "..kccclcciik",
      ".kiclccccsik",
      ".kikccccsik.",
      "..kkkkcsikk.",
      "...kwokkkk..",
      "..kwok......",
      ".kwok.......",
      "kwok........",
      "kkk.........",
    ],
    GEAR,
  ],
  harpoon: [
    [
      ".....kkkkkkk",
      "....kllllllk",
      ".....kkklllk",
      "......klilik",
      ".....kgikkik",
      "....kwgk.kik",
      "...kgok..kk.",
      "..kwgk......",
      ".kwok.......",
      "kwok........",
      "kok.........",
      ".k..........",
    ],
    GEAR,
  ],
  bucket: [
    [
      "...iiiiii...",
      "..iikkkkii..",
      ".iik....kii.",
      "kikkkkkkkkik",
      "kbvbbbbvbbbk",
      "klbbbbbbbbik",
      ".kiiiiiiiik.",
      ".kwwowwowok.",
      ".kwwowwowok.",
      ".kiiiiiiiik.",
      "..kwowwook..",
      "..kkkkkkkk..",
    ],
    GEAR,
  ],
  "ledge-clamp": [
    [
      "....kkkk..rr",
      "...ksiigkrr.",
      "...kikkgrr..",
      ".kkkiiggkkk.",
      "ksiiiiiiiggk",
      "khlmkkkkmmdk",
      "khlk....kmdk",
      "khlk....kmdk",
      "khlmk..kmmdk",
      ".khlk..kmdk.",
      ".kkhk..kdkk.",
      "...kk..kk...",
    ],
    BEAST_GEAR,
  ],
  "deflector-wedge": [
    [
      "....kkkk....",
      "....khmk....",
      "....klmk....",
      "....klmk....",
      "...khlmdk...",
      "...klmmdk...",
      "...hlkkmd...",
      "..khlccmdk..",
      "..klkcbkdk..",
      ".khlkcbkmdk.",
      "khlkccbbkmdk",
      "kkkkkkkkkkkk",
    ],
    BEAST_GEAR,
  ],
  "hull-plate": [
    ["............", ".kkkkkkkkk..", "kwwcwqqqqqk.", "kcwwsttttuk.", "kuukkuuukkkk", ".kqqwcqqqqqk", ".ktcsttttuuk", ".kkkuuuukkkk", "kllqqqqqqqk.", "kooottttuuk.", "kkkddkkkkkk.", "..kkkk......"],
    SPOILS,
  ],
  "limeback-claw": [
    ["......kkkk..", "....kkpppck.", "...kpppcwkk.", "..kprrpkk...", ".kprrrk...kk", ".kprrrk..kck", "krprrrrkkppk", "krrrrrrppprk", "kerrrrrrrrk.", ".keerrrekk..", "..kkeekk....", "....kk......"],
    SPOILS,
  ],
  "tilt-step": [
    ["kk..........", "kikk........", "kikllkk.....", "kikoollkk...", "kikkdoollkk.", "kgk.kkdwcllk", "kgk...kkdwck", "kkk..kcckkdk", "....kwccskk.", "....kccsskk.", ".....kssk...", "......kk...."],
    SPOILS,
  ],
  "lure-stone": [
    ["....kkkk....", "..kkwwcckk..", ".kwwkkcckck.", ".kwckkccssk.", "kwwccccccssk", "kaaaaaaaaaak", "kwwwwwwwwwck", "kaaaaaaaaaak", ".kccccckssk.", ".kcccccsssk.", "..kksssskk..", "....kkkk...."],
    SPOILS,
  ],
  "limeback-memento": [
    ["....kkkkk...", "..kkllllok..", ".kllkkakkok.", ".klk.kak.ak.", "kok..kakkwk.", "kok.kwwkkck.", "kok.kwck.k..", "kok.kcsk....", "kokkkkkkkk..", "kkwwwccccsk.", "kwwccccsssk.", "kkkkkkkkkkk."],
    SPOILS,
  ],
  "oar-blade": [
    [
      ".......kkkk.",
      "......kllmmk",
      ".....klpmmdk",
      "....klpplmdk",
      "...klmlpqmdk",
      "...klmmmqdk.",
      "...kldmmdk..",
      "...klmddk...",
      "...kwkkk....",
      "..kwok......",
      ".kwok.......",
      ".kkk........",
    ],
    OAR,
  ],
  "algae-soup": [
    [
      "...x...x....",
      "..x...x.....",
      "..x...x..x..",
      "...x...x.x..",
      "..kkkkkkkk..",
      ".kglmgglmgk.",
      "klmggmgggmlk",
      "kbkkkkkkkkok",
      "kbbooooooook",
      ".kboooooodk.",
      "..kkoooddk..",
      "....kkkk....",
    ],
    SOUP,
  ],
  "rest-place": [
    [
      ".....k......",
      "....kck.....",
      "...kcsk.ooo.",
      "...kccsk..o.",
      "..kccskk.ooo",
      "..kcskdk.oLo",
      ".kccskddkoLo",
      ".kcsk.kdkooo",
      "kccsrrrkdk.o",
      "kcskRRRRkk.o",
      "ksk.bbbbbk.o",
      "kk..kkkkk.oo",
    ],
    CAMP,
  ],
  chest: [
    [
      "............",
      "..oooooooo..",
      ".ollslllsmo.",
      "ollmsmmmsmdo",
      "olmmsmmmsmdo",
      "oooooswooooo",
      "olmmoswosmdo",
      "ommmsoommmdo",
      "odddsdddsddo",
      "olmmsmmmsmdo",
      "odddsdddsddo",
      "oooooooooooo",
    ],
    { ...WOOD, s: 0x5b6b78, w: 0xc0ccd3 },
  ],
  salt: [
    [
      "......kk....",
      ".....kwlk...",
      ".....kwck...",
      "..kk.kwck...",
      ".kwlkkwck.kk",
      ".kwckwlcskwk",
      ".kwckwccskck",
      "..kckwccskck",
      ".kkwclccsksk",
      "kwcclccssssk",
      "kcsssssssssk",
      ".kkkkkkkkkk.",
    ],
    SALTS,
  ],
  "shell-shard": [
    [
      "...kkkk.....",
      "..kllllkkk..",
      ".kllhmmmllk.",
      ".klmmmmhmmk.",
      "klmhmmmmmdk.",
      "klmmmmdmmk..",
      "kmmmhmmddk..",
      ".kmmmmddk...",
      ".kkmhmdk....",
      "...kmddk....",
      "...kkdk.....",
      ".....k......",
    ],
    SHELL,
  ],
  "crab-claw": [
    [
      "...kkk......",
      "..klllk..kk.",
      ".kllmmk.klk.",
      ".klmmk..kmk.",
      ".klmk..klmk.",
      ".klmmkklmmk.",
      ".klmmmmmmdk.",
      "..kmmhmmdk..",
      "...kmmmdk...",
      "....kkkkk...",
      "...klmdk....",
      "...kkkk.....",
    ],
    SHELL,
  ],
  "venom-sac": [
    [
      "....kk......",
      "...koek.....",
      "...kook.kk..",
      "....kok.kok.",
      "...kkookok..",
      "..kllmook...",
      ".kllwmmmdk..",
      ".klwmmmmmdk.",
      ".klmmmgmmdk.",
      ".kmmmmmmddk.",
      "..kmmmmddk..",
      "...kkkkkk...",
    ],
    VENOM,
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

/** Werkplätze, für das Craften-Fenster. */
export type StationSign = "hand" | "workbench" | "sewing-table" | "kitchen" | "forge";
const STATION: Palette = { k: 0x1b232c, i: 0xc0ccd3, s: 0x5b6b78, l: 0xd3ab78, m: 0xa97b4f, d: 0x7d5838, c: 0xf5efdd, e: 0xb3a98f, a: 0xffb347, r: 0xb2583a, h: 0xfff3c8, g: 0x4fa36a };
const STATIONS: Readonly<Record<StationSign, readonly string[]>> = {
  hand: ["............", "....kkkk....", "...kckckk...", "...kckckckk.", "...kckckckck", ".kkkccccccck", "kcckccccccck", "kcccccccccek", ".kccccccceek", "..kccccceek.", "...keeeeek..", "...kkkkkkk.."],
  workbench: [".......kkk..", "......ksisk.", ".kk...kiksk.", "kisk...kdk..", ".kiskkkkdkkk", "kllllllllllk", "kmmmmmmmmmdk", "kkkkkkkkkkkk", ".kmdk..kmdk.", ".kmdkkkkmdk.", ".kmdkddkmdk.", ".kkkk..kkkk."],
  "sewing-table": ["..........r.", ".kkkkkkkkkrk", ".kaakaakkkik", ".kk....kkkkk", ".ik.ccckkkk.", ".icceccckakk", "kllllllllllk", "kkkkkkkkkkkk", ".ks..ii..sk.", ".ks.i..i.sk.", ".ks..ii..sk.", ".kkkkkkkkkk."],
  kitchen: ["...c...c....", "....c...c...", "...c...c....", ".kkkkkkkkk..", "ksiiiiiiiskk", "kssggggsssik", ".ksssssssskk", "..kkkkkkkk..", "..krahhark..", ".kdrraarrdk.", ".kddkkkkddk.", ".kkkk..kkkk."],
  forge: ["....kiik....", "....kisk....", "...kiissk...", "..kiissssk..", ".kkkkkkkkkk.", ".kerrhhrrek.", ".kerahharek.", ".keaahhaaek.", "kcccccccccek", "kkkkkkkkkkkk", ".kcekceckek.", ".kkkkkkkkkk."],
};
/** `null`: Für diesen Werkplatz gibt es noch kein Symbol. */
export const drawStation = (station: string): PixelImage | null => (Object.hasOwn(STATIONS, station) ? fromRows(STATIONS[station as StationSign], STATION) : null);

export function drawGlyph(name: GlyphName): PixelImage {
  return fromRows(GLYPHS[name], SALT);
}

/** Wo der Beschlag sitzt und wo das eigene Zeichen. Die Stiele liegen alle schräg, von links unten nach rechts oben. */
const CRAFTED: Readonly<Record<ItemId, readonly [fitting: Vec2, mark: Vec2]>> = {
  "boat-hook": [{ x: 4, y: 6 }, { x: 1, y: 9 }],
  "salt-hammer": [{ x: 3, y: 7 }, { x: 1, y: 9 }],
  harpoon: [{ x: 4, y: 4 }, { x: 1, y: 8 }],
  pickaxe: [{ x: 5, y: 3 }, { x: 1, y: 7 }],
  // Ein ausgebauter Werkplatz trägt ihn vorn.
  workbench: [{ x: 4, y: 7 }, { x: 8, y: 5 }],
  forge: [{ x: 4, y: 8 }, { x: 8, y: 8 }],
};
/** Ein Stück Blech mit Spat, darunter ein Rest Panzer. Das Zeichen sind zwei Kerben in Bernstein, wie nach dem letzten Schlag an der Esse. */
const FITTING = { s: 0xe6f0ea, S: 0x8aa099, v: SPAR[4] ?? 0, V: SPAR[2] ?? 0, o: 0xe07450, k: 0x1b2a35 };

/** Nur was ein eigenes Bild hat, sonst `null`. `piece`: Verbessertes trägt einen Beschlag, gut Gelungenes das eigene Zeichen. */
export function drawThing(id: ItemId, piece?: PieceState): PixelImage | null {
  const own = Object.hasOwn(ITEMS, id) ? ITEMS[id] : undefined;
  const image = own ? fromRows(...own) : (drawPieceIcon(id) ?? drawStation(id));
  const spots = Object.hasOwn(CRAFTED, id) ? CRAFTED[id] : undefined;
  if (!image || !spots || !piece) return image;
  const over = (rows: readonly string[], palette: Palette, { x: left, y: top }: Vec2) =>
    rows.forEach((row, y) => [...row].forEach((sign, x) => palette[sign] !== undefined && put(image.data, (top + y) * ICON_SIZE + left + x, palette[sign], 255)));
  if (piece.upgrades) over(["ks..", "svV.", "oVSk", ".okk"], FITTING, spots[0]);
  if (piece.isFine) over([".a.", "aHa", ".a."], { a: AMBER, H: HOT }, spots[1]);
  return image;
}

/** Gegenstände ohne eigenes Bild bekommen eines nach ihrer Art, in einer Farbe, die zu ihrer Kennung gehört. */
export const drawItem = (item: ItemDef, piece?: PieceState): PixelImage =>
  drawThing(item.id, piece) ?? (item.kind === "fixture" && item.bench ? drawStation(item.bench.station) : null) ?? fromRows(item.kind === "material" ? LUMP : CRATE, tinted(item.id));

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
