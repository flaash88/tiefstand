import type { GadgetArt, PixelImage, Vec2 } from "../../contracts";
import { RIM } from "../landscape/figure";
import { ALGAE, DRY_LIME, INK, IRON } from "../stilprobe/palette";
import { Canvas, hash, mix, pick, type Ramp } from "../stilprobe/pixels";
import { at, lerp } from "./beast";

/**
 * Hangklemme und Prallkeil. Beide sind aus dem gemacht, was die Tiere hergeben, und sehen auch so aus: Die Klemme ist eine Schere,
 * die noch einmal zubeißt, der Keil zwei Panzerplatten, an denen ein Igel hochrollt und zurückfliegt.
 */
export const LEDGE_CLAMP = "ledge-clamp";
export const DEFLECTOR_WEDGE = "deflector-wedge";

/** Dieselbe Schale wie bei der Beute. So erkennt man, woraus es ist. */
const SHELL: Ramp = [0x6e2a26, 0xa84530, 0xe07450, 0xf7b283, 0xffe2c0];

// ---- Prallkeil ----

const WEDGE_WIDTH = 36;
const WEDGE_HEIGHT = 22;

/** Wie er gerade steht, von der Mitte der Unterkante aus. */
interface Stand {
  readonly height: number;
  /** So weit ist der Scheitel nach rechts geschoben. */
  readonly lean: number;
  /** Fuß der linken und der rechten Platte. */
  readonly feet: readonly [number, number];
  /** So stark sind die Platten eingebogen, 1 ist gerade. Daran rollt etwas hoch und wieder zurück. */
  readonly bow: number;
}
const UPRIGHT: Stand = { height: 17, lean: 0, feet: [-10, 10], bow: 2.3 };
const FLAT: Stand = { height: 5, lean: 2, feet: [-15, 15], bow: 1.3 };
const between = (a: Stand, b: Stand, t: number): Stand => ({ height: lerp(a.height, b.height, t), lean: lerp(a.lean, b.lean, t), feet: [lerp(a.feet[0], b.feet[0], t), lerp(a.feet[1], b.feet[1], t)], bow: lerp(a.bow, b.bow, t) });
/** Halbe Breite des Scheitels und Dicke der Platten. */
const CREST = 2;
const PLATE = 3;

/** Zwei Platten Rücken an Rücken, dazwischen Kalkstein. Steht er, sieht man ihn unten herausschauen, liegt er, ist er zerbröselt. */
function paintWedge(canvas: Canvas, { height, lean, feet, bow }: Stand): void {
  const top = Math.round(height);
  const edge = (side: 0 | 1, up: number) => {
    const share = Math.min(1, up / (top - 1));
    const tip = lean + (side === 0 ? -CREST : CREST);
    return tip + (feet[side] - tip) * (1 - share) ** bow;
  };
  let along = 0;
  for (let up = top - 1; up >= 0; up--) {
    const [left, right] = [edge(0, up), edge(1, up)];
    // Flach liegende Platten sind in einer Zeile länger zu sehen als steile.
    const thick = PLATE + Math.max(0, left - edge(0, up - 1), up === 0 ? 1 : 0);
    along += Math.hypot(1, left - edge(0, up - 1));
    for (let x = Math.round(left); x <= Math.round(right); x++) {
      const [fromLeft, fromRight] = [x - left, right - x];
      const deep = Math.min(fromLeft, fromRight);
      if (deep > thick) {
        const grain = hash((x + 20) >> 1, up >> 1, 961) * 0.3;
        canvas.set(x, -up - 1, pick(DRY_LIME, up === 4 || x === Math.round(lean / 2) ? 0.34 : 0.6 + grain, 0, 0, 0));
        continue;
      }
      // Rippen quer über die Platte, wie auf dem Rücken einer Krabbe.
      const isRib = along % 4 < 1;
      const lit = (deep < 1 ? 1 : 0.72 - deep * 0.1) - (fromRight < fromLeft ? 0.2 : 0) - (isRib ? 0.26 : 0);
      canvas.set(x, -up - 1, pick(SHELL, lit, 0, 0, 0));
    }
  }
  canvas.outline(INK);
}

const drawStand = (stand: Stand, extra?: (canvas: Canvas) => void): PixelImage => {
  const canvas = new Canvas(WEDGE_WIDTH, WEDGE_HEIGHT, -WEDGE_WIDTH / 2, -WEDGE_HEIGHT);
  paintWedge(canvas, stand);
  extra?.(canvas);
  return canvas.toImage();
};

/** Beim Aufprall steht das Bild kurz still. Darum zeigt schon das erste, wohin der Stoß ging: Die Platte schnellt nach links zurück. */
function paintBump(canvas: Canvas): void {
  for (const [from, to] of [[at(-6, -15), at(-10, -19)], [at(-8, -10), at(-14, -12)], [at(-11, -5), at(-17, -6)]] as const) canvas.line(from.x, from.y, to.x, to.y, RIM);
}

const drawWedge: GadgetArt["drawWedge"] = () => ({
  fold: [
    drawStand({ height: 16, lean: 5, feet: [-7, 11], bow: 3.2 }, paintBump),
    drawStand({ height: 14, lean: 6, feet: [-10, 12], bow: 2 }),
    drawStand({ height: 9, lean: 5, feet: [-13, 14], bow: 1.5 }),
    drawStand(FLAT),
    // Er federt noch einmal nach.
    drawStand({ ...FLAT, height: 7, feet: [-14, 15] }),
    drawStand(FLAT),
  ],
  raise: [0, 0.12, 0.3, 0.55, 0.82, 1.08, 1].map((t) => drawStand(between(FLAT, UPRIGHT, t))),
});

// ---- Hangklemme ----

const JAWS = { o: INK, h: SHELL[4] ?? 0, l: SHELL[3] ?? 0, m: SHELL[2] ?? 0, d: SHELL[1] ?? 0, s: 0xd5e2da, i: IRON[4] ?? 0, g: IRON[2] ?? 0 };
/** Eine Schere mit den Spitzen nach unten, oben ein Band aus Blech und die Öse für die Leine. */
const RING = ["..oooo..", ".osiigo.", ".oioogo.", ".oiiggo."];
const BAND = [".oooooooooo.", "osiiiiiiiggo", "ogiigggiiggo"];
const SHUT = ["ohllmoommmdo", "ohlmo..ommdo", "ohlmo..ommdo", ".ohlmoommdo.", "..ohlooddo..", "...oo..oo..."];
const WIDE = ["ohllmo....ommmdo", "ohlmo......ommdo", "ohlmo......ommdo", "ohllmo....ommmdo", ".ohlmo....ommdo.", "..ooo......ooo.."];
const HALF = [".ohllmo..ommmdo.", ".ohlmo....ommdo.", ".ohlmo....ommdo.", ".ohllmo..ommmdo.", "..ohlmo..ommdo..", "...ooo....ooo..."];
const CLAMP_WIDTH = 24;
const CLAMP_HEIGHT = 20;
const DEPTH_IN_ROCK = 3;
/** Von der Unterkante bis zur Mitte der Öse. */
const EYE = at(0, -11);

/** `up`: So weit über ihrem Platz. `lean`: So weit zieht es sie oben nach rechts. */
function paintClamp(canvas: Canvas, jaws: readonly string[], { x, y }: Vec2, lean = 0): void {
  const width = jaws[0]?.length ?? 0;
  canvas.sprite(x - width / 2, y - jaws.length, jaws, JAWS);
  canvas.sprite(x - 6 + Math.round(lean / 2), y - jaws.length - 3, BAND, JAWS);
  canvas.sprite(x - 4 + lean, y - jaws.length - 6, RING, JAWS);
}
const drawJaws = (jaws: readonly string[], up: number, lean = 0): PixelImage => {
  const canvas = new Canvas(CLAMP_WIDTH, CLAMP_HEIGHT, -CLAMP_WIDTH / 2, -CLAMP_HEIGHT);
  paintClamp(canvas, jaws, at(0, -up), lean);
  return canvas.toImage();
};

const drawClamp: GadgetArt["drawClamp"] = () => ({
  // Weit offen, dann beißt sie tiefer zu, als sie am Ende sitzt.
  bite: [drawJaws(WIDE, 4), drawJaws(HALF, 1), drawJaws(SHUT, -1), drawJaws(SHUT, 0)],
  slip: [drawJaws(SHUT, 1, 1), drawJaws(HALF, 2, 2), drawJaws(SHUT, 1, 2), drawJaws(HALF, 2, 1)],
  eye: EYE,
  depth: DEPTH_IN_ROCK,
});

// ---- Leine ----

/** Aus Algenfaser gedreht. Unten dunkel, damit sie auch vor hellem Himmel steht. */
export const CORD = { light: mix(ALGAE[5] ?? 0, 0xfaf0d6, 0.45), main: mix(ALGAE[4] ?? 0, 0xd8b872, 0.35), dark: ALGAE[1] ?? 0 };
const CORD_LENGTH = 6;

const drawRope: GadgetArt["drawRope"] = () => {
  const canvas = new Canvas(CORD_LENGTH, 3);
  for (let x = 0; x < CORD_LENGTH; x++) {
    canvas.set(x, 0, x % 3 === 0 ? CORD.main : CORD.light);
    canvas.set(x, 1, x % 3 === 1 ? CORD.light : CORD.main);
    canvas.set(x, 2, CORD.dark);
  }
  return canvas.toImage();
};

/** Mit gestrecktem Arm über dem Kopf. */
export const ROPE_HAND = at(6, -27);
export const gadgets: GadgetArt = { drawWedge, drawClamp, drawRope, ropeHand: ROPE_HAND };

/** Was sie in den Händen hat, bevor es am Boden sitzt. `grip`: die vordere Hand. */
export function paintGadget(canvas: Canvas, id: string, { x, y }: Vec2): void {
  if (id === LEDGE_CLAMP) paintClamp(canvas, WIDE, at(Math.round(x) + 1, Math.round(y) + 9));
  if (id !== DEFLECTOR_WEDGE) return;
  // Zusammengelegt: zwei Platten Rücken an Rücken.
  const packed = new Canvas(16, 18, -8, -17);
  packed.sprite(-4, -14, ["..hhll..", ".hlmmmd.", "hllmmmdd", "hlmddmmd", "hllmmmdd", "hlmddmmd", "hllmmmdd", "hlmddmmd", "hllmmmdd", "hlmddmmd", ".lmmmmd.", "..ddcc.."], { h: SHELL[4] ?? 0, l: SHELL[3] ?? 0, m: SHELL[2] ?? 0, d: SHELL[1] ?? 0, c: DRY_LIME[4] ?? 0 });
  packed.outline(INK, true);
  const { data, width, height } = packed.toImage();
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const i = (row * width + column) * 4;
      if ((data[i + 3] ?? 0) > 0) canvas.set(Math.round(x) + column - 7, Math.round(y) + row - 9, ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
  }
}
