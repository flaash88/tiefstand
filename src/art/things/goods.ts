import { AMBER, CORAL, DRY_LIME, GLOW, HOT, INK, IRON, RUST, SPAR, WOOD } from "../stilprobe/palette";

/**
 * Zwischenteile und was man damit baut, als Symbol. Dasselbe Bild liegt am Boden und in der Hand: Was man trägt, erkennt man in der
 * Tasche wieder.
 */
type Palette = Readonly<Record<string, number>>;

const PLANK: Palette = { o: 0x2a1d1c, h: 0xe9cd9c, l: WOOD[5] ?? 0, m: WOOD[4] ?? 0, d: WOOD[3] ?? 0, n: WOOD[1] ?? 0 };
const SHEET: Palette = { o: 0x14212b, h: 0xeef6ee, l: 0xb9cbc8, m: IRON[4] ?? 0, d: IRON[3] ?? 0, n: IRON[2] ?? 0, r: RUST[4] ?? 0 };
const TWINE: Palette = { o: 0x2b2620, l: 0xe6d8b4, m: 0xbfa87c, d: 0x8a7350 };
const GEM: Palette = { o: 0x191a35, h: SPAR[5] ?? 0, l: SPAR[4] ?? 0, m: SPAR[3] ?? 0, d: SPAR[2] ?? 0, n: SPAR[1] ?? 0, k: DRY_LIME[4] ?? 0, s: DRY_LIME[2] ?? 0 };
const CANVAS: Palette = { o: 0x2a2620, h: 0xefe5c8, l: 0xcabb94, m: 0x9f9069, d: 0x6d6047, r: 0xbfa87c, t: 0x7a5541, S: 0xd5e2da };
const LAMP: Palette = { o: INK, l: 0xc49a6c, m: 0x8d6a4c, d: 0x59422f, g: AMBER, G: GLOW, H: HOT, b: 0x6e4334, B: 0x946048, S: 0xd5e2da };
const STONE: Palette = { o: 0x272228, h: DRY_LIME[6] ?? 0, l: DRY_LIME[5] ?? 0, m: DRY_LIME[4] ?? 0, d: DRY_LIME[3] ?? 0, n: DRY_LIME[2] ?? 0, k: 0x3a2c2e, w: WOOD[5] ?? 0, W: WOOD[3] ?? 0, c: CORAL[4] ?? 0, C: CORAL[3] ?? 0, S: 0xd5e2da, i: IRON[3] ?? 0 };
const FRAME: Palette = { o: 0x2a1d1c, l: WOOD[5] ?? 0, m: WOOD[4] ?? 0, d: WOOD[3] ?? 0, k: 0x1b1d2b, K: 0x2a2d42, h: SPAR[5] ?? 0, v: SPAR[4] ?? 0, V: SPAR[3] ?? 0, S: 0xd5e2da };

export const GOODS: Readonly<Record<string, readonly [readonly string[], Palette]>> = {
  // Gehobelt und gerade, ganz anders als das krumme Treibholz. Zwei Astlöcher.
  board: [
    [
      "............",
      "........oooo",
      "......oohhlo",
      "....oohllllo",
      "..oohlllnmmo",
      "oohllllmmddo",
      "ohlnllmmddo.",
      "ollllmmddo..",
      "ommmmddoo...",
      "odddddo.....",
      ".ooooo......",
      "............",
    ],
    PLANK,
  ],
  // Glatt, rechtwinklig, mit einem Glanz quer darüber und vier Löchern.
  "metal-plate": [
    [
      "............",
      "..oooooooooo",
      ".ollllllhhlo",
      ".olnlllhhlmo",
      ".olllllhllmo",
      "ollllhhllmo.",
      "olllhhllmmo.",
      "ollhhlllnmo.",
      "omhhlmmmmmo.",
      "odddddddddo.",
      "ooooooooooo.",
      "............",
    ],
    SHEET,
  ],
  // Eine Rolle, quer umwickelt. Ein Ende schaut heraus.
  rope: [
    [
      "............",
      "...oooooo...",
      "..olmlmlmo..",
      ".olmooooldo.",
      ".omo....omo.",
      ".olo....olo.",
      ".omdoooodmo.",
      ".ollllllllo.",
      ".odmdmdmdmoo",
      "..olmlmlmolm",
      "...oooooo.ol",
      "...........o",
    ],
    TWINE,
  ],
  // Drei Spitzen auf einem Rest Fels, so wie man ihn aus der Ader bricht.
  calcite: [
    [
      ".....oo.....",
      "....ohlo....",
      "....ohlmo...",
      ".oo.ohlmo...",
      "ohlo.hlmdoo.",
      "ohlmohlmohlo",
      "olmmohlmdhmo",
      ".olmdhlmolmd",
      ".olmdhlmdmdo",
      ".okkklmkkko.",
      "..osskkssso.",
      "....ooooo...",
    ],
    GEM,
  ],
  // Ein Band aus Blech mit zwei Löchern, wie es vom Amboss kommt. In der Mitte sitzt der Spat.
  fitting: [
    [
      "............",
      "............",
      "....oooo....",
      ".ooohhlmooo.",
      "ohllhwvmllmo",
      "onnlwvvVlnno",
      "onnlvvVVlnno",
      "omllmVVdmmdo",
      ".oooddddooo.",
      "....oooo....",
      "............",
      "............",
    ],
    { ...SHEET, w: SPAR[5] ?? 0, v: SPAR[4] ?? 0, V: SPAR[2] ?? 0 },
  ],
  // Ein Haufen auf dem Brett, darin steckt die Kelle.
  mortar: [
    [
      ".........oo.",
      "........owWo",
      ".......owWo.",
      "......oiio..",
      "....oooSio..",
      "...ohhlSSio.",
      "..ohlllmSio.",
      ".ohlllmmmdo.",
      "ohllmmmmddno",
      "oooooooooooo",
      "owwwwwwwwwWo",
      "oooooooooooo",
    ],
    STONE,
  ],
  // Prall und aufrecht, oben zusammengezurrt, mit Trageriemen und Flicken.
  "sea-bag": [
    [
      "...oohoho...",
      "...ohlhmo...",
      "...orrrro...",
      "..ohllllmoo.",
      ".ohhlllmmdbo",
      ".ohllllmmdbo",
      ".ohlttttmdbo",
      ".ohltSStmdbo",
      ".ohlttttmdbo",
      ".ollllmmmdbo",
      ".omlmmmmddo.",
      "..ooooooooo.",
    ],
    { ...CANVAS, b: 0x7a5541 },
  ],
  // Kleiner als die Laterne für die Wand, mit einer Schlaufe für den Gürtel.
  "belt-lantern": [
    [
      "oooooooooooo",
      "oBBBBSSBBBBo",
      "obbbbSSbbbbo",
      "oooooddooooo",
      "....olmo....",
      "...olmmdo...",
      "...oggggo...",
      "..ogGHHGgo..",
      "..ogHHHHgo..",
      "..oggHHggo..",
      "...olmmdo...",
      "...oooooo...",
    ],
    LAMP,
  ],
  // Drei Beine, damit er nicht wackelt.
  stool: [
    [
      "............",
      "............",
      "..oooooooo..",
      ".ohhlllllmo.",
      "ohlllnllmmdo",
      "ommmmmmmdddo",
      ".ooooooooooo",
      ".olo.om.olo.",
      ".omoooooomo.",
      "olo.olmo.olo",
      "omo..mo..omo",
      "oo...oo...oo",
    ],
    { ...PLANK, n: WOOD[3] ?? 0 },
  ],
  // An zwei Seilen aufgehängt.
  shelf: [
    [
      ".....oo.....",
      "....orro....",
      "...oroo.o...",
      "..oro..oro..",
      ".oro....oro.",
      "oroCCoSSo.ro",
      "oroCcoSGo.ro",
      "oooooooooooo",
      "ohhlllllllmo",
      "ommmmmmmmddo",
      "oooooooooooo",
      "............",
    ],
    { ...PLANK, r: 0xdccda9, C: CORAL[3] ?? 0, c: CORAL[4] ?? 0, S: 0x8fc4bd, G: 0x4f8a8c },
  ],
  // Der Sims aus Holz, darunter verrußter Stein.
  "hearth-wall": [
    [
      "oooooooooooo",
      "owwwwwwwwwWo",
      "oWWWWWWWWWWo",
      "oooooooooooo",
      "ohlnllmnlmdo",
      "onnnnnnnnnno",
      "olnmdkkdnlmo",
      "omndkkkkndmo",
      "onnkkkkkknno",
      "olmnkkkknlmo",
      "omdkkkkkkndo",
      "oooooooooooo",
    ],
    STONE,
  ],
  // Breit oben, schmal in der Mitte, ein Band aus Koralle.
  pedestal: [
    [
      "............",
      "oooooooooooo",
      "ohhhhlllllmo",
      "odmmmmmmmddo",
      ".oooooooooo.",
      "..ohhllmdo..",
      "..occccCCo..",
      "..ohllmmdo..",
      "..ohllmmdo..",
      ".oooooooooo.",
      "ohhlllllmmdo",
      "oooooooooooo",
    ],
    STONE,
  ],
  // Ein Stück Höhle im Rahmen, mit Blech an den Ecken.
  "display-case": [
    [
      "oooooooooooo",
      "oSSlllllmSSo",
      "oSkkkkkkkkSo",
      "olkkkkkkhvmo",
      "olkKkkkvVkmo",
      "olkkkhvVkkmo",
      "olkkhvVkkkmo",
      "olkvVkkvkkdo",
      "omvVkkkkVkdo",
      "oSkkkKkkkkSo",
      "oSSmmmmddSSo",
      "oooooooooooo",
    ],
    FRAME,
  ],
};
