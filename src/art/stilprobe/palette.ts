import type { Ramp } from "./pixels";

/** Über Wasser: Salz und Nebel. Unter Wasser: ein einziges Blaugrün. Warm ist nur, wo jemand ist. */
export const SKY: Ramp = [0x4f7884, 0x638b92, 0x7c9f9f, 0x98b3aa, 0xb6c6b4, 0xd3d7bf, 0xe9e3c6, 0xf7edcf];
export const FOG = 0xdfe2cd;
export const SUN = 0xfff6da;
export const WATER: Ramp = [0x07202c, 0x0a2b38, 0x0e3946, 0x144a56, 0x1c5e68, 0x28767b, 0x3b918f, 0x58ada2, 0x82c9b5];
export const LIGHT = 0xbfe8cb;
export const FOAM = 0xf0f6df;

export const ROCK: Ramp = [0x0c1a24, 0x122631, 0x1b3440, 0x294650, 0x3f5f63, 0x5f7f7b, 0x8ba394, 0xc0ccb0];
export const LIME: Ramp = [0x1c2f38, 0x31474c, 0x50655f, 0x788672, 0xa5a886, 0xcfc89f, 0xf0e7c2];
export const CORAL: Ramp = [0x2a1c2c, 0x4b2a38, 0x7c3b42, 0xb2554b, 0xdc7f5e, 0xf5b586];
export const ALGAE: Ramp = [0x0b2f33, 0x12463f, 0x1f6550, 0x378a60, 0x67b072, 0xaed58a];
/** Seegras zum Ansehen: dieselbe Familie wie die Algen, aber ohne deren Leuchten. */
export const TURF: Ramp = [0x0b2c33, 0x10403f, 0x18564d, 0x27705c, 0x44886a];
export const WOOD: Ramp = [0x1d1a20, 0x35272a, 0x553a34, 0x7a5541, 0xa27a55, 0xcdaa78];
/** Rost ist braun. Was warm leuchtet, gehört dem Menschen. */
export const RUST: Ramp = [0x1c1a20, 0x33262a, 0x543430, 0x774538, 0x9a6350, 0xbd937c];
/** Krebse: ein klares Rot, das weder Rost noch Bernstein ist. */
export const CRAB: Ramp = [0x240c14, 0x5a1620, 0x941f28, 0xd23c36, 0xee6b58];
/** Nur Herr Direktor ist so golden. */
export const GOLDFISH: Ramp = [0x1c1a20, 0x5a2a22, 0x8a3d28, 0xb8562c, 0xe88438, 0xffc06a];
/** Kalkspat: innen dunkles Blauviolett, an den Kanten milchig. Nie weiß, kaltes Weiß gehört der Gefahr. */
export const SPAR: Ramp = [0x1f1f3a, 0x30326c, 0x4a50a2, 0x6f78cc, 0x9fa6e6, 0xcfd1f4];
export const IRON: Ramp = [0x101c26, 0x1d303b, 0x344b54, 0x567072, 0x8aa099];

/** Nach dem Absenken: Salz und Rost. Blaugrün bleibt nur, wo noch Wasser steht. */
export const DRY_SKY: Ramp = [0x68737e, 0x808a90, 0x9d9f9b, 0xb9b1a1, 0xd3c5a8, 0xe8d9b5, 0xf5e9c8];
export const HAZE = 0xe3d6b6;
export const DRY_ROCK: Ramp = [0x17151c, 0x231e26, 0x352b31, 0x4e3e3e, 0x70594d, 0x997c64, 0xc4a887, 0xead9b6];
export const DRY_LIME: Ramp = [0x2a2529, 0x4b4242, 0x776a60, 0xa49680, 0xcdc0a1, 0xe9dfc4, 0xfcf6e2];
export const DEAD_CORAL: Ramp = [0x36262f, 0x5e434c, 0x92696d, 0xc4978f, 0xe6c6b5, 0xfae9d9];
export const STRAW: Ramp = [0x2e2422, 0x57402b, 0x856636, 0xb18d4c, 0xd8b872, 0xf2dfa6];

/** Nacht: ein eigenes Blau, kein abgedunkelter Tag. */
export const NIGHT_SKY: Ramp = [0x0f1c36, 0x152947, 0x1d3a5a, 0x284f6c, 0x38697c, 0x54878c];
export const NIGHT_SEA = 0x061526;
export const MOON = 0xf2f4e4;
/** Was der Mond auf Kanten legt. */
export const MOONLIGHT = 0xb4d6dd;
/** Glut hinter dem Himmel, morgens und abends. */
export const DUSK_SKY = 0xe2583f;
export const DAWN_SKY = 0xf08a96;
/** Abendrot und Morgennebel. Beides rosa genug, dass Bernstein den Lampen bleibt. */
export const DUSK: Ramp = [0x7a4a5c, 0xb0605c, 0xd98468, 0xf0b08a];
export const DAWN: Ramp = [0xa98698, 0xd3a0a2, 0xeec0b4, 0xf9dcca];

export const INK = 0x08131b;
export const AMBER = 0xffb347;
export const GLOW = 0xffd88c;
export const HOT = 0xfff3c8;
