import type { PixelImage } from "../../contracts";
import { FOAM, FOG, WATER } from "../stilprobe/palette";
import { Canvas, clamp, clouds, type Color, dither, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";

/**
 * Das offene Meer der Überfahrt. Waagrecht ist 0 die Bildmitte, senkrecht gilt der Bildaufbau mit 360 Zeilen. Auf hohen
 * Schirmen kommen oben und unten je 20 dazu, darum reicht alles Gemalte von -24 bis 384.
 */
export interface Layer {
  readonly image: PixelImage;
  readonly left: number;
  readonly top: number;
}
/** Der breiteste Schirm zeigt 432 Bildpunkte links und rechts der Mitte. */
export const HALF = 436;
export const TOP = -24;
export const BOTTOM = 384;
export const HORIZON = 156;

const layer = (canvas: Canvas): Layer => ({ image: canvas.toImage(), left: canvas.left, top: canvas.top });

/** Nebelhimmel: blaugrün am Rand, in der Mitte ahnt man die Sonne dahinter. */
const HAZE: Ramp = [0x8fb0a8, 0xa2bcb0, 0xb2c6b6, 0xbfcebb, 0xcad5c0, 0xd4dac5, 0xdddfc9, 0xe6e4cd];

export function drawSky(reach: number): Layer {
  const canvas = new Canvas(2 * HALF + reach, HORIZON + 34 - TOP, -HALF, TOP);
  canvas.each((x, y) => {
    const toSun = Math.hypot((x - reach / 2 + 10) / 2.6, y - 52);
    // Große, träge Schwaden, darin feinere. Beide liegen, der Nebel hat kaum Wind.
    const banks = noise(x / 150 + y / 70, y / 38, 11) * 0.55 + noise(x / 74 - y / 60, y / 15, 12) * 0.32 + noise(x / 33, y / 6, 13) * 0.13 - 0.5;
    const level = 0.4 + 0.36 * Math.exp(-toSun / 90) + 0.24 * smooth(40, HORIZON, y) + banks * 0.86;
    canvas.set(x, y, pick(HAZE, level, x, y, 0.9));
  });
  return layer(canvas);
}

export interface Pinnacle {
  readonly x: number;
  readonly top: number;
  readonly width: number;
  /** 0 nah, 1 kaum noch zu sehen. */
  readonly distance: number;
  readonly seed: number;
}

const STONE: Ramp = [0x4a7078, 0x587d82, 0x688b8d, 0x7b9a98, 0x91aaa4, 0xa8bbb0];

/** Eine Felsnadel: Simse, Risse, ein Büschel Gras obenauf, und nach unten nimmt der Nebel sie wieder zurück. */
export function drawPinnacle({ x: center, top, width, distance, seed }: Pinnacle): Layer {
  const span = Math.round(width * 1.9);
  const canvas = new Canvas(span, HORIZON + 14 - top, Math.round(center - span / 2), top - 6);
  const side = (y: number, which: number) => {
    const down = y - top;
    // Harte Bänke stehen vor, weiche sind ausgewaschen. Beide Seiten gehören zu denselben Schichten.
    const ledge = noise(down / 13, 1, seed) * 0.5 + (hash(Math.floor((down + noise(down / 9, 4, seed) * 6) / 15), which, seed) - 0.5) * 0.22;
    return (width / 2) * (0.5 + 0.34 * clamp(down / (HORIZON - top)) + ledge * 0.62 - 0.16 * (1 - clamp(down / 5)) ** 2) + noise(y / 2.3, which * 9, seed + 1) * 1.8;
  };
  // Oben abgebrochen, zu einer Seite hin tiefer. Keine gleicht der anderen.
  const lean = hash(seed, 2, 17) - 0.5;
  const brow = (x: number) => Math.round((0.5 + ((x - center) / width) * lean * 2) * 9 + (noise(x / 5.5, 3, seed) - 0.5) * 7);
  for (let y = top; y < HORIZON + 8; y++) {
    const [left, right] = [side(y, 0), side(y, 1)];
    const [aboveLeft, aboveRight] = [side(y - 2, 0), side(y - 2, 1)];
    const sink = smooth(HORIZON - 6, top + (HORIZON - top) * 0.3, y);
    for (let x = Math.ceil(center - left); x <= center + right; x++) {
      const cut = y - top - brow(x);
      if (cut < 0) continue;
      const across = (x - center) / Math.max(left, right);
      const strata = noise(x / 26, (y + across * 3) / 3.1, seed + 2) - 0.5;
      const crack = noise(x / 2.4 + noise(1, y / 9, seed) * 3, y / 19, seed + 3) > 0.77 ? 0.2 : 0;
      // Auf jedem Sims liegt Licht, darunter ein Schatten.
      const isLedge = cut < 2 || x < center - aboveLeft || x > center + aboveRight;
      const level = 0.42 - across * 0.2 + strata * 0.5 - crack + (cut < 2 ? 0.16 : isLedge ? 0.42 : 0);
      const color = mix(pick(STONE, level, x, y, 0.6), HAZE[4] ?? FOG, distance);
      canvas.wash(x, y, color, 0.12 + 0.88 * sink, 9);
    }
  }
  for (let blade = -4; blade < width / 3; blade++) {
    const x = Math.round(center - width * 0.12 + blade);
    const height = Math.floor(hash(x, 1, seed) ** 2 * 4.4);
    for (let y = 0; y < height; y++) canvas.set(x + (y > 1 ? 1 : 0), top + Math.max(0, brow(x)) - 1 - y, mix(0x5f8a78, HAZE[4] ?? FOG, distance));
  }
  return layer(canvas);
}

export interface Swell {
  /** Ruhelage des Kamms. */
  readonly y: number;
  /** Bis hierher wird gemalt. Davor liegt schon die nächste Welle. */
  readonly end: number;
  readonly amplitude: number;
  readonly length: number;
  /** Wie weit der Nebel davor steht. */
  readonly haze: number;
  readonly seed: number;
  /** Dunkler nach vorn, damit unten der Text ruhig steht. */
  readonly light: number;
}

/** Höhe des Kamms: spitz oben, flach im Tal, wie echte Dünung. Minus ist oben. */
export function crestAt({ amplitude, length, seed }: Swell, x: number): number {
  const along = x / length + noise(x / length / 1.7, 7, seed) * 1.1;
  const peak = 1 - Math.abs(Math.sin(Math.PI * along));
  const group = 0.55 + 0.45 * noise(x / length / 2.6, 3, seed + 5);
  return -amplitude * (peak ** 1.5 * 1.5 + 0.35 * Math.sin(along * 4.1 + seed) - 0.3) * group - (noise(x / 7, 9, seed) - 0.5) * amplitude * 0.24;
}

/** Eine Reihe Dünung. Licht fällt von hinten durch den Kamm, zum Tal hin wird sie dunkel. */
export function drawSwell(swell: Swell, from: number, width: number): Layer {
  const { y: rest, end, amplitude, haze, seed, light } = swell;
  const top = Math.floor(rest - amplitude * 2.2 - 2);
  const canvas = new Canvas(width, end - top, from, top);
  const ramp = WATER.map((color, step) => mix(color, step > 5 ? (HAZE[5] ?? FOG) : (HAZE[3] ?? FOG), haze));
  const foam = mix(FOAM, HAZE[6] ?? FOG, haze * 0.7);
  // Vorn sind die Striche groß, in der Ferne fein.
  const near = clamp((rest - HORIZON) / 170);
  const [wide, thin] = [16 + near * 42, 1.7 + near * 5.2];
  const bend = Math.round(4 + near * 12);
  for (let x = from; x < from + width; x++) {
    const crest = crestAt(swell, x);
    const slope = (crestAt(swell, x + bend) - crestAt(swell, x - bend)) / (2 * bend);
    const start = Math.round(rest + crest);
    const isPeak = crest < -amplitude * 0.5;
    const lip = noise(x / (5 + near * 8), 2, seed + 8);
    for (let y = start; y < end; y++) {
      const depth = y - rest - crest;
      const share = depth / (6 + amplitude * 2.6);
      // Die Striche folgen der Form der Welle, nicht der Zeile.
      const [along, down] = [x / wide - depth * slope * 0.09, depth / thin + x / 60];
      const flow = noise(along, down, seed + 20) * 0.62 + noise(along * 2.6, down * 2.3, seed + 21) * 0.38 - 0.5;
      const sheet = noise(x / (wide * 1.7) + depth / 24, depth / (thin * 2.6), seed + 24);
      let level = light + 0.2 * Math.exp(-share * 2.4) - 0.15 * smooth(0.3, 2.6, share) + flow * 0.42 - slope * 0.32 * Math.exp(-share * 1.2);
      // Wie mit breitem Pinsel gesetzt: wo Himmel auf der Welle liegt.
      if (sheet > 0.7) level += 0.13;
      else if (sheet < 0.24) level -= 0.09;
      let color: Color = pick(ramp, level, x, y, 0.85);
      if (y === start && lip > (isPeak ? 0.5 : 0.62)) color = isPeak ? foam : (ramp[clamp(Math.round((light + 0.3) * 8), 0, 8)] ?? color);
      else if (y === start + 1 && isPeak && lip > 0.66) color = mix(color, foam, 0.5);
      else if (near > 0.25 && isPeak && depth < 2 + amplitude * 0.7 && ((y - start) & 1) === 0 && noise(x / (4 + near * 9), depth / 1.2, seed + 30) > 0.8) color = mix(color, foam, 0.42);
      // Wo der Nebel dicht steht, hat das Meer keine Kante, es taucht aus ihm auf.
      if (haze > 0.4) canvas.wash(x, y, color, 0.15 + 0.85 * smooth(-2, 5 + haze * 13, depth), 6);
      else canvas.set(x, y, color);
    }
  }
  return layer(canvas);
}

/** Eine Nebelbank: in der Mitte dicht, nach allen Seiten gerastert. Kommt vor und hinter dem Boot vor. */
export function drawBank(width: number, height: number, color: Color, amount: number, seed: number): PixelImage {
  const canvas = new Canvas(width, height);
  canvas.each((x, y) => {
    const middle = height * (0.5 + 0.16 * (noise(x / 70, 1, seed) - 0.5));
    const body = Math.exp(-(((y - middle) / (height * 0.24)) ** 2)) * smooth(0, 5, y) * smooth(height, height - 6, y);
    const density = body * (0.25 + 1.15 * (clouds(x / 85, y / 9, seed) - 0.2)) * smooth(0, 60, x) * smooth(width, width - 60, x);
    canvas.wash(x, y, color, density * amount, 7);
  });
  return canvas.toImage();
}

/** Glanzlichter: kurze, zugespitzte Striche. Je Größe eines, sie wandern und blinken im Spiel. */
export function drawGlints(): readonly PixelImage[] {
  return [5, 9, 14, 21].map((length, which) => {
    const canvas = new Canvas(length, which > 1 ? 3 : 2);
    for (let x = 0; x < length; x++) {
      const along = Math.abs((x + 0.5) / length - 0.5) * 2;
      if (hash(x, which, 91) > 1.25 - along * 0.6) continue;
      const y = Math.round(Math.sin(x / 3.4 + which) * 0.5 + 0.5);
      canvas.set(x, y, along < 0.5 ? 0xdff0dc : 0x9fd0c4);
      if (which > 1 && along < 0.35 && dither(x, 1) > 0.4) canvas.set(x, y + 1, 0x82c9b5);
    }
    return canvas.toImage();
  });
}

/** Eine Möwe, vier Flügelstellungen. Sie gleitet mehr, als sie schlägt. */
export function drawGull(): readonly PixelImage[] {
  const colors = { w: 0x7d9c9b, d: 0x5f8287 };
  return [
    ["d.......d", ".ww...ww.", "...www...", "....d...."],
    [".........", "wwd...dww", "...www...", "....d...."],
    [".........", "...www...", ".wwdddww.", "w.......w"],
    [".........", "wwd...dww", "...www...", "....d...."],
  ].map((rows) => {
    const canvas = new Canvas(9, 4);
    canvas.sprite(0, 0, rows, colors);
    return canvas.toImage();
  });
}
