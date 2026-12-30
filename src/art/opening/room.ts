import type { PixelImage } from "../../contracts";
import { AMBER, GLOW, HOT, WATER } from "../stilprobe/palette";
import { Canvas, type Color, clamp, clouds, hash, noise, pick, type Ramp } from "../stilprobe/pixels";
import { CLOCK, METER, PANE, paintGlow, paintHands, paintNeedles, paintRoom, RADIO, ROOM } from "./roomParts";
import { type Scene, type Surface, smooth, type View } from "./scene";
import { needleAt } from "./voice";

/** Ab hier zeigt die Eröffnung das Zimmer zum zweiten Mal. */
const RETURN = 18.1;
/** Das Gerät geht aus, wenn die Stimme fertig ist. */
const OFF = 22.6;
const FOG_FROM = 18.7;
const FOG_TO = 21.5;

/** So weit reicht, was draußen gemalt ist. Seitlich mehr als die Scheibe, weil es sich gegen das Zimmer verschiebt. */
const OUT = { left: 84, top: 40, width: 242, height: 164 };
const LANTERN = { x: 166, y: 127 };
/** Kamerastellung, bei der draußen alles am gemalten Platz steht. */
const REST = 60;

/** Farben des Nebels bei Nacht: Blaugrau, nie weiß. */
const MIST: Ramp = [0x1d4552, 0x27505d, 0x305a66, 0x3a6470, 0x48727b];

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** Linker Rand des Ausschnitts bei 640 Bildpunkten Breite. */
export function cameraAt(seconds: number): number {
  return seconds < RETURN - 1 ? -5 + 150 * smooth(0.2, 8.7, seconds) : 96 - 81 * smooth(18.2, 21.6, seconds);
}

/** Wie hell das Funkgerät leuchtet. */
export const radioGlowAt = (seconds: number): number => (seconds < RETURN - 1 ? 0 : 1 - smooth(OFF, OFF + 0.3, seconds));

/** Wie dicht der Nebel vor dem Fenster steht. */
export const fogAt = (seconds: number): number => smooth(FOG_FROM, FOG_TO, seconds);

/* ---------- Draußen ---------- */

const outside = (paint: (canvas: Canvas) => void, extra = 0): PixelImage => {
  const canvas = new Canvas(OUT.width + extra, OUT.height, OUT.left - extra, OUT.top);
  paint(canvas);
  return canvas.toImage();
};

function paintSky(canvas: Canvas): void {
  canvas.each((x, y) => {
    // Oben schwere Wolkenbänke, am Horizont der letzte Rest vom Tag.
    const bank = clouds(x / 62, y / 13, 301);
    const torn = clouds(x / 25, y / 6, 303);
    const low = Math.exp(-(((y - 128) / 30) ** 2));
    canvas.set(x, y, pick(WATER, 0.17 + low * 0.34 + (bank - 0.5) * 0.36 + (torn - 0.5) * 0.12, x, y, 0.9));
  });
}

function paintHills(canvas: Canvas): void {
  canvas.each((x, y) => {
    const far = 133 + noise(x / 34, 0, 311) * 11 + noise(x / 7, 1, 311) * 2;
    const near = 146 + noise(x / 41, 4, 313) * 14 + noise(x / 3, 2, 313) * 3;
    if (y > near) canvas.set(x, y, pick(WATER, 0.31 - (y - near) * 0.001 + (noise(x / 4, y / 3, 315) - 0.5) * 0.08, x, y));
    else if (y > far) canvas.set(x, y, pick(WATER, 0.4 - (y - far) * 0.002, x, y));
  });
}

interface House {
  readonly left: number;
  readonly right: number;
  readonly eaves: number;
  readonly ridge: number;
  readonly tone: number;
  readonly chimney: number;
  readonly windows: readonly (readonly [number, number])[];
}

function paintHouse(canvas: Canvas, house: House): void {
  const { left, right, eaves, ridge, tone, chimney, windows } = house;
  const middle = (left + right) / 2;
  const half = (right - left) / 2 + 4;
  const roofAt = (x: number) => ridge + (Math.abs(x - middle) / half) * (eaves - ridge);
  for (let y = Math.round(roofAt(chimney)) - 9; y < roofAt(chimney) + 4; y++) for (let dx = -3; dx < 4; dx++) canvas.set(chimney + dx, y, pick(WATER, tone + (dx === -3 ? 0.06 : -0.03), chimney + dx, y));
  for (let dx = -4; dx < 5; dx++) canvas.set(chimney + dx, Math.round(roofAt(chimney)) - 10, pick(WATER, tone + 0.12, 0, 0));
  for (let x = Math.floor(middle - half); x <= middle + half; x++) {
    const roof = Math.round(roofAt(x));
    for (let y = roof; y < OUT.top + OUT.height; y++) {
      const isWall = x >= left && x <= right;
      const down = y - roof;
      if (!isWall && down > 3) continue;
      // Nasse Dachkante, darunter das Vordach im eigenen Schatten, dann verputzte Wand.
      let level = tone + (clouds(x / 9, y / 12, 321 + left) - 0.5) * 0.08 - smooth(eaves, 200, y) * 0.04;
      if (down === 0) level = tone + (x < middle ? 0.2 : 0.13);
      else if (down < 3) level = tone + 0.03;
      else if (down < 5) level = tone - 0.09;
      else if (y > eaves && (y - eaves) % 5 === 0 && noise(x / 6, y, 323) > 0.62) level += 0.035;
      if (x === left || x === left + 1) level += 0.05;
      canvas.set(x, y, pick(WATER, level, x, y, 0.45));
    }
  }
  // Fenster: dunkel, mit Sprossen und einem Streifen Himmel im Glas. Hier ist niemand daheim oder alle schlafen.
  for (const [x, y] of windows) {
    for (let dy = -1; dy < 10; dy++) for (let dx = -1; dx < 9; dx++) {
      const isFrame = dx === -1 || dy === -1 || dx === 8 || dy === 9;
      const isBar = dx === 3 || dy === 4;
      canvas.set(x + dx, y + dy, pick(WATER, isFrame ? tone + 0.07 : isBar ? tone + 0.02 : dx + dy < 4 ? tone - 0.03 : 0, x + dx, y + dy, 0.3));
    }
    for (let dx = -2; dx < 10; dx++) canvas.set(x + dx, y + 10, pick(WATER, tone + 0.13, 0, 0));
  }
}

function paintStreet(canvas: Canvas): void {
  for (let x = OUT.left; x < OUT.left + OUT.width; x++) {
    // Zaun, ein paar Latten fehlen oder stehen schief.
    const slat = Math.floor(x / 5);
    const isGone = hash(slat, 0, 331) > 0.86 || (x > 150 && x < 186);
    if (!isGone && x % 5 < 3) for (let y = 178 + Math.floor(hash(slat, 1, 331) * 3); y < 191; y++) canvas.set(x, y, pick(WATER, x % 5 === 0 ? 0.15 : 0.08, x, y));
    if (x < 148 || x > 188) for (const y of [181, 187]) canvas.set(x, y, WATER[1] ?? 0);
    for (let y = 190; y < OUT.top + OUT.height; y++) {
      // Nasse Straße: Der Himmel liegt in waagrechten Flecken darauf.
      const puddle = noise(x / 19, y / 2.2, 333);
      canvas.set(x, y, pick(WATER, y === 190 ? 0.24 : y === 191 ? 0.03 : 0.06 + (puddle > 0.58 ? (puddle - 0.5) * 0.7 : 0), x, y, 0.8));
    }
  }
}

/** Stamm und Äste als Knicke, [x, y], mit der Dicke am Anfang. Von Hand gesetzt, damit die Krone Luft hat. */
const LIMBS: readonly { readonly thick: number; readonly points: readonly (readonly [number, number])[] }[] = [
  { thick: 6, points: [[275, 196], [275, 178], [272, 164], [274, 150]] },
  { thick: 4, points: [[273, 154], [267, 143], [257, 134], [250, 119], [252, 100]] },
  { thick: 2, points: [[258, 135], [247, 130], [240, 120]] },
  { thick: 4, points: [[274, 152], [277, 137], [273, 120], [278, 103], [276, 87]] },
  { thick: 3, points: [[276, 141], [286, 128], [292, 112], [290, 92]] },
  { thick: 2, points: [[285, 129], [297, 122], [303, 110], [309, 104]] },
  { thick: 2, points: [[265, 141], [265, 125], [260, 109], [264, 94]] },
];

function paintTree(canvas: Canvas): void {
  const [dark, rim] = [0x061a26, 0x11404e];
  for (const [limb, { thick, points }] of LIMBS.entries()) {
    for (const [index, [toX, toY]] of points.entries()) {
      const [x, y] = points[index - 1] ?? [toX, toY];
      const wide = Math.max(1, Math.round(thick * (1 - (index - 1) / (points.length + 1))));
      canvas.line(x, y, toX, toY, dark, wide);
      if (wide > 2) canvas.line(x - wide / 2 + 0.5, y, toX - wide / 2 + 0.5, toY, rim);
      if (limb === 0 || index < (thick > 3 ? 2 : 1)) continue;
      // Zweige, abwechselnd links und rechts. Jeder knickt einmal nach oben ab und gabelt sich dort.
      const long = Math.hypot(toX - x, toY - y);
      for (let along = 2; along < long; along += 5) {
        const luck = hash(along, limb * 9 + index, 341);
        if (luck < 0.42) continue;
        const side = ((along - 2) / 5 + index) % 2 < 1 ? 1 : -1;
        const [fromX, fromY] = [x + ((toX - x) * along) / long, y + ((toY - y) * along) / long];
        const reach = 3 + luck * 4;
        const [kneeX, kneeY] = [fromX + side * reach, fromY - reach * 0.5];
        canvas.line(fromX, fromY, kneeX, kneeY, dark);
        canvas.line(kneeX, kneeY, kneeX + side * luck * 3, kneeY - 2 - luck * 4, dark);
        if (luck > 0.5) canvas.line(kneeX, kneeY, kneeX + side * 4, kneeY - 1, dark);
      }
    }
  }
  // Wurzelanlauf
  for (let dy = 0; dy < 8; dy++) for (let dx = -3 - Math.floor(dy / 2); dx < 5 + Math.floor(dy / 3); dx++) canvas.set(275 + dx, 186 + dy, dx < -2 ? rim : dark);
}

function paintLantern(canvas: Canvas): void {
  for (let y = 124; y < 194; y++) {
    const wide = y > 180 ? 4 : 2;
    for (let dx = 0; dx < wide; dx++) canvas.set(173 - (wide > 2 ? 1 : 0) + dx, y, dx === 0 ? 0x1b5562 : 0x061a26);
  }
  canvas.rect(172, 178, 5, 2, 0x0c2f3c);
  // Bogen und Schirm
  canvas.line(173, 124, 168, 122, 0x061a26, 2);
  canvas.sprite(160, 121, ["....aaaaa...", "..aabbbbbb..", ".abbbbbbbbb."], { a: 0x1f5a66, b: 0x061a26 });
}

const FOG_TILE = 360;
/** So breit gehen Anfang und Ende der Nebelkachel ineinander über. */
const SEAM = 90;

/** Eine Nebelbank, die sich seitlich endlos wiederholt. `rise`: So hoch ist der ausgefranste Rand oben. */
function paintFog(height: number, rise: number, density: number, seed: number): PixelImage {
  const canvas = new Canvas(FOG_TILE, height);
  const round = (x: number, at: (x: number) => number) => {
    const share = clamp((x - FOG_TILE + SEAM) / SEAM);
    return share === 0 ? at(x) : at(x) * (1 - share) + at(x - FOG_TILE) * share;
  };
  const crests = Array.from({ length: FOG_TILE }, (_, x) => round(x, (at) => clouds(at / 40, 0, seed + 9)) * rise * 0.9);
  // Schwaden sind weich, zwei mal zwei Bildpunkte reichen. Fein wird es erst durch das Raster.
  for (let top = 0; top < height; top += 2) {
    for (let left = 0; left < FOG_TILE; left += 2) {
      const body = round(left, (at) => clouds(at / 80 + top / 90, top / 21, seed)) - 0.5;
      const wisp = round(left, (at) => noise(at / 26, top / 6, seed + 5)) - 0.5;
      const edge = rise === 0 ? 1 : smooth(-0.1, 1, (top - (crests[left] ?? 0)) / (rise * 0.75));
      const amount = clamp(edge * (density + body * 1.1 + wisp * 0.28));
      if (amount <= 0.03) continue;
      for (let y = top; y < top + 2; y++) for (let x = left; x < left + 2; x++) canvas.wash(x, y, pick(MIST, 0.42 + body * 1.5 + wisp * 0.42, x, y, 1), amount, 12);
    }
  }
  return canvas.toImage();
}

/* ---------- Regen ---------- */

interface RainLayer {
  readonly image: PixelImage;
  readonly speed: number;
  readonly period: number;
}

/** Schräg fallender Regen. Seine Fläche ist viel höher als das Fenster, damit sich kein Muster einprägt. */
const SLANT = 0.11;
const RAIN_WIDTH = 330;

function paintRain(period: number, speed: number, count: number, length: number, colors: readonly [Color, Color], seed: number): RainLayer {
  const canvas = new Canvas(RAIN_WIDTH, period);
  for (let drop = 0; drop < count; drop++) {
    const x = hash(drop, 1, seed) * RAIN_WIDTH;
    const y = hash(drop, 2, seed) * period;
    const long = Math.round(length * (0.55 + hash(drop, 3, seed) * 0.75));
    for (let step = 0; step < long; step++) {
      const row = wrap(Math.round(y + step), period);
      const column = Math.round(x + step * SLANT * 1.3);
      // Oben läuft der Faden aus, unten sitzt der Tropfen.
      if (step === long - 1) canvas.set(column, row, colors[1]);
      else canvas.wash(column, row, colors[0], 0.25 + (step / long) * 0.65, 6);
    }
  }
  return { image: canvas.toImage(), speed, period };
}

/** Tropfen, die an der Scheibe stehen: oben dunkel, unten ein Lichtpunkt, wie kleine Linsen. */
function paintBeads(): PixelImage {
  return outside((canvas) => {
    for (let bead = 0; bead < 150; bead++) {
      const x = Math.round(PANE.left + hash(bead, 1, 361) * (PANE.right - PANE.left));
      const y = Math.round(PANE.top + hash(bead, 2, 361) * (PANE.bottom - PANE.top));
      const size = hash(bead, 3, 361);
      if (size > 0.86) {
        canvas.wash(x - 1, y, 0x0b2f3b, 0.8);
        canvas.wash(x, y - 1, 0x0b2f3b, 0.8);
        canvas.set(x, y, 0x58ada2);
        canvas.set(x, y + 1, 0xa9d8c6);
      } else canvas.wash(x, y, size > 0.5 ? 0x82c9b5 : 0x3b918f, 0.35 + size * 0.6);
    }
  });
}

interface Runner {
  readonly image: PixelImage;
  readonly x: number;
  readonly path: readonly number[];
  readonly cycle: number;
  readonly delay: number;
}

const RUN = PANE.bottom - PANE.top;

/** Rinnsal: eine Spur, die Tropfen für Tropfen nach unten wächst und dann wieder trocknet. */
function paintRunner(index: number): Runner {
  const canvas = new Canvas(15, RUN);
  const path: number[] = [];
  let x = 7;
  for (let y = 0; y < RUN; y++) {
    if (hash(index, y, 371) > 0.94) x = clamp(x + (hash(y, index, 373) > 0.46 ? 1 : -1), 2, 12);
    path.push(x);
    const thin = hash(index, Math.floor(y / 5), 375);
    canvas.wash(x, y, thin > 0.7 ? 0x58ada2 : 0x3b918f, 0.38 + thin * 0.35, 8);
    if (thin > 0.86 && y % 5 === 0) canvas.set(x, y, 0x82c9b5);
  }
  const lane = PANE.left + 4 + ((index + 0.2 + hash(index, 5, 377) * 0.6) / 9) * (PANE.right - PANE.left - 16);
  return { image: canvas.toImage(), x: Math.round(lane) - 7, path, cycle: 4.6 + hash(index, 6, 377) * 4.8, delay: hash(index, 7, 377) * 9 };
}

function paintRunners(surface: Surface, runners: readonly Runner[], seconds: number, left: number, top: number, amount: number): void {
  for (const { image, x, path, cycle, delay } of runners) {
    const age = wrap(seconds + delay, cycle) / cycle;
    // Er stockt, sammelt Wasser und läuft dann in einem Zug weiter.
    const run = clamp(age / 0.62);
    const head = Math.floor((run * 0.72 + 0.28 * smooth(0.12, 0.3, run) * 0.5 + 0.28 * smooth(0.6, 0.8, run) * 0.5) * (RUN - 1));
    const fade = amount * (1 - smooth(0.68, 1, age));
    if (head < 1 || fade <= 0) continue;
    const tail = Math.max(0, head - 96);
    surface.draw(image, x - left, PANE.top + tail - top, { alpha: fade * 0.85, part: { x: 0, y: tail, width: image.width, height: head - tail } });
    if (run >= 1) continue;
    const column = x + (path[head] ?? 7);
    surface.rect(column - left, PANE.top + head - top, 1, 2, 0xc4ead2, amount);
  }
}

/** Eine Lage Regen, die endlos hinter der Scheibe fällt. */
const paintLayer = (surface: Surface, layer: RainLayer, seconds: number, left: number, top: number, alpha: number) => {
  if (alpha <= 0.01) return;
  const { image, speed, period } = layer;
  const fallen = wrap(seconds * speed, period);
  for (const start of [fallen - period, fallen]) {
    // Nur der Streifen, der gerade hinter der Scheibe liegt.
    const from = Math.max(0, -start);
    const to = Math.min(period, RUN - start);
    if (to <= from) continue;
    const height = Math.min(period, Math.ceil(to)) - Math.floor(from);
    surface.draw(image, PANE.left - 100 + start * SLANT - left, PANE.top + start + Math.floor(from) - top, { alpha, part: { x: 0, y: Math.floor(from), width: RAIN_WIDTH, height } });
  }
};

/* ---------- Die Szene ---------- */

export function createRoom(): Scene {
  const stage = paintRoom();
  const cold = stage.cold.toImage();
  const warm = stage.warm.toImage();
  const hands = { before: paintHands(-2), after: paintHands(1) };
  const needles = paintNeedles(25, 0x1d0f10);
  const resting = paintNeedles(2, 0x58ada2)[0];
  const bloom = paintGlow(96, AMBER, 0.11, 1.6);

  const sky = outside(paintSky, 40);
  const hills = outside(paintHills);
  const farHouses = outside((canvas) => {
    paintHouse(canvas, { left: 122, right: 172, eaves: 151, ridge: 133, tone: 0.235, chimney: 157, windows: [[131, 158], [150, 158]] });
    paintHouse(canvas, { left: 238, right: 300, eaves: 150, ridge: 128, tone: 0.235, chimney: 283, windows: [[245, 158], [288, 158]] });
    paintHouse(canvas, { left: 306, right: 340, eaves: 158, ridge: 142, tone: 0.24, chimney: 328, windows: [[312, 164]] });
    paintHouse(canvas, { left: 74, right: 110, eaves: 156, ridge: 140, tone: 0.24, chimney: 86, windows: [[97, 164]] });
  });
  const nearHouses = outside((canvas) => {
    paintHouse(canvas, { left: 154, right: 197, eaves: 170, ridge: 152, tone: 0.135, chimney: 186, windows: [[161, 175], [179, 175]] });
    paintHouse(canvas, { left: 214, right: 254, eaves: 171, ridge: 154, tone: 0.14, chimney: 243, windows: [[222, 176], [238, 176]] });
    paintStreet(canvas);
  });
  const front = outside((canvas) => {
    paintLantern(canvas);
    paintTree(canvas);
  });
  const mistBack = paintFog(180, 60, 1, 401);
  const mistFront = paintFog(234, 74, 1.02, 421);
  const mistWisp = paintFog(170, 0, 0.12, 441);
  const halo = paintGlow(27, 0xe0a24a, 0.72, 1.5);
  const farHalo = paintGlow(64, 0x9a7a45, 0.34, 1.7);
  const bulb = paintGlow(5, HOT, 1, 0.35);
  const wetShine = outside((canvas) => {
    // Das Licht der Laterne auf der Straße, in Streifen.
    for (let y = 191; y < 203; y++) for (let x = 140; x < 194; x++) {
      const near = 1 - Math.abs(x - LANTERN.x) / (12 + (y - 190) * 1.2);
      if (near > 0 && noise(x / 9, y * 0.9, 451) > 0.45) canvas.wash(x, y, AMBER, near * 0.5, 8);
    }
  });
  const rain = [
    paintRain(520, 210, 340, 5, [0x1c5e68, 0x28767b], 381),
    paintRain(680, 330, 260, 9, [0x28767b, 0x58ada2], 383),
    paintRain(900, 470, 170, 15, [0x3b918f, 0xa9d8c6], 385),
  ];
  const drizzle = paintRain(460, 74, 70, 3, [0x28767b, 0x58ada2], 387);
  const beads = paintBeads();
  const runners = Array.from({ length: 9 }, (_, index) => paintRunner(index));
  const paneWidth = PANE.right - PANE.left;

  const paintMist = (surface: Surface, image: PixelImage, shift: number, y: number, left: number, top: number, alpha: number) => {
    const from = Math.floor(wrap(shift, FOG_TILE));
    const height = Math.min(image.height, Math.ceil(PANE.bottom - y));
    if (alpha <= 0.01 || height <= 0) return;
    const first = Math.min(paneWidth, FOG_TILE - from);
    surface.draw(image, PANE.left - left, y - top, { alpha, part: { x: from, y: 0, width: first, height } });
    if (first < paneWidth) surface.draw(image, PANE.left + first - left, y - top, { alpha, part: { x: 0, y: 0, width: paneWidth - first, height } });
  };

  return {
    paint(surface: Surface, seconds: number, view: View): void {
      const isBack = seconds >= RETURN - 1;
      const camera = cameraAt(seconds);
      const left = camera + 320 - view.width / 2;
      // Auf niedrigen Schirmen fällt eher Boden weg als die Vorhangstange.
      const top = (360 - view.height) * (view.height < 360 ? 0.3 : 0.5);
      const fog = isBack ? fogAt(seconds) : 0;
      const glow = radioGlowAt(seconds);
      const lantern = isBack ? smooth(18.4, 19.2, seconds) : 0;

      const drawOut = (image: PixelImage, depth: number, alpha = 1, shift = 0) => {
        surface.draw(image, OUT.left + shift + (camera - REST) * depth - left, OUT.top - top, { alpha });
      };
      drawOut(sky, 0.12, 1, -40 + (seconds * 0.5) % 28);
      drawOut(hills, 0.09);
      drawOut(farHouses, 0.065);
      if (!isBack) paintLayer(surface, rain[0] as RainLayer, seconds, left, top, 1);
      paintMist(surface, mistBack, seconds * 5 + 40, PANE.bottom - 178 * smooth(0, 0.8, fog), left, top, smooth(0, 0.5, fog));
      drawOut(nearHouses, 0.04);
      if (lantern > 0) drawOut(wetShine, 0.03, lantern * (1 - fog));
      paintMist(surface, mistFront, seconds * -7 + 900, PANE.bottom - 232 * smooth(0.1, 1, fog), left, top, 0.55 * smooth(0.05, 0.4, fog));
      drawOut(front, 0.03);
      paintMist(surface, mistFront, seconds * 9 + 130, PANE.bottom - 232 * smooth(0.1, 1, fog), left, top, smooth(0.05, 0.45, fog));
      paintMist(surface, mistWisp, seconds * 14 + 60, PANE.top - 6 + Math.sin(seconds * 0.4) * 4, left, top, 0.8 * smooth(0.5, 1, fog));

      if (lantern > 0) {
        const x = LANTERN.x + (camera - REST) * 0.03 - left;
        const y = LANTERN.y - top;
        // Der Hof wächst mit dem Nebel, der das Licht festhält.
        const drift = 0.94 + 0.06 * Math.sin(seconds * 0.9);
        surface.draw(farHalo, x - 64, y - 64, { alpha: lantern * (0.25 + 0.75 * fog) * drift, isLight: true });
        surface.draw(halo, x - 27, y - 27, { alpha: lantern * (0.55 + 0.35 * fog) * drift });
        surface.draw(bulb, x - 5, y - 5, { alpha: lantern });
      }

      const wet = isBack ? 1 - smooth(18.4, 20.8, seconds) : 1;
      paintLayer(surface, rain[1] as RainLayer, seconds, left, top, isBack ? wet * 0.55 : 1);
      paintLayer(surface, rain[2] as RainLayer, seconds, left, top, isBack ? wet * 0.3 : 1);
      if (isBack) paintLayer(surface, drizzle, seconds, left, top, 0.75 - 0.25 * fog);
      surface.draw(beads, OUT.left - left, OUT.top - top, { alpha: isBack ? 0.8 : 0.9 });
      paintRunners(surface, runners.slice(0, isBack ? 4 : 9), isBack ? seconds * 0.6 : seconds, left, top, isBack ? 0.6 : 1);

      surface.draw(glow === 1 ? warm : cold, ROOM.left - left, ROOM.top - top);
      if (glow > 0 && glow < 1) surface.draw(warm, ROOM.left - left, ROOM.top - top, { alpha: glow });
      surface.draw(isBack ? hands.after : hands.before, CLOCK.x - 17 - left, CLOCK.y - 17 - top);
      if (glow < 1 && resting) surface.draw(resting, METER.x - 11 - left, METER.y - 12 - top, { alpha: 1 - glow });
      if (glow > 0) {
        const needle = needles[Math.round(needleAt(seconds) * (needles.length - 1))];
        if (needle) surface.draw(needle, METER.x - 11 - left, METER.y - 12 - top, { alpha: glow });
        // Staub, der im Licht hängt.
        for (let mote = 0; mote < 14; mote++) {
          const life = wrap(seconds * 0.11 + hash(mote, 1, 461), 1);
          const x = 372 + hash(mote, 2, 461) * 190 + Math.sin(seconds * 0.5 + mote * 2.1) * 5;
          surface.rect(x - left, 160 - hash(mote, 3, 461) * 74 - life * 16 - top, 1, 1, GLOW, glow * 0.34 * Math.sin(life * Math.PI));
        }
        surface.draw(bloom, RADIO.left + 34 - 96 - left, RADIO.top + 12 - 96 - top, { alpha: glow, isLight: true });
      }
    },
  };
}
