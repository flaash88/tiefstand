import type { LayerDef, Moment, PixelImage } from "../../contracts";
import { halfWidth, type Needle, NEEDLES, paintFog, paintNeedles, paintSky, SUN_AT } from "../stilprobe/backdrop";
import { LOW_SUN, paintDrySky, paintTowers } from "../stilprobe/dry";
import { FOG, LIGHT, SUN, WATER } from "../stilprobe/palette";
import { Canvas, mix, noise, pick, smooth } from "../stilprobe/pixels";
import { daylightAt } from "./daylight";
import { DRAINING, drainingAlpha, paintDraining } from "./draining";
import { loopClouds, loopNoise } from "./loops";
import { JELLY_TOP, NIGHT_TOP, paintDawn, paintDusk, paintFinds, paintGlints, paintJellies, paintLowGlints, paintMist, paintNight, paintNightSky } from "./night";
import { LOW_SHORE, SHORE } from "./props";

/** Bildzeile der alten Wasserlinie in der Stilprobe. Alles Ferne ist in ihren Koordinaten gemalt. */
const SEA = 128;
/** Die Ferne wandert kaum mit. Himmel, Nadeln und ferne Riffe teilen sich diesen Wert, sonst rutschen sie auseinander. */
export const FAR_FOLLOW = 0.15;
export const FAR_WIDTH = 1024;
export const FAR_LEFT = -60;
/** So weit reicht der Himmel über die alte Wasserlinie. */
const ABOVE = 232;
/** Auf niedrigen Bildschirmen liegt das Meer unter der Bildmitte und damit tiefer als der gemalte Horizont. */
const BELOW = 72;
/** Darunter löst sich der nasse Himmel auf, sonst liefe beim Absenken seine Unterkante quer durchs Bild. */
const FADE = 72;
/** So viele Bildpunkte sinkt das Meer im Riff, und so viel davon sinkt die Sonne mit, bis sie tief zwischen den Nadeln steht. */
const SUN_FOLLOW = (LOW_SUN.y - SUN_AT.y) / 320;

const MORE_NEEDLES: readonly Needle[] = [
  { x: 640, top: 78, width: 22, distance: 0.86 },
  { x: 468, top: 68, width: 24, distance: 0.8 },
  { x: 548, top: 40, width: 27, distance: 0.62 },
  { x: 588, top: 88, width: 42, distance: 0.66 },
  { x: 800, top: 58, width: 26, distance: 0.76 },
  { x: 742, top: 30, width: 30, distance: 0.54 },
  { x: 772, top: 86, width: 38, distance: 0.5 },
  { x: 900, top: 72, width: 24, distance: 0.8 },
];
const ALL_NEEDLES = [...NEEDLES, ...MORE_NEEDLES].toSorted((a, b) => b.distance - a.distance);

/** Wenige große Flächen: Jede bildfüllende, halb durchsichtige Ebene kostet auf schwachen Geräten Bildrate. */
export const LAYERS: readonly LayerDef[] = [
  { id: "far-dry", inFront: false, anchor: "start", visible: "aboveSea", offsetY: -ABOVE, followX: FAR_FOLLOW, followY: FAR_FOLLOW },
  { id: "far-wet", inFront: false, anchor: "start", visible: "aboveSea", offsetY: -ABOVE, followX: FAR_FOLLOW, followY: FAR_FOLLOW },
  // Eine Sonne für beide Himmel. Sie hängt am Meer und sinkt mit ihm.
  { id: "sun", inFront: false, anchor: "sea", visible: "aboveSea", offsetY: SUN_AT.y - SUN_AT.radius - SEA, followX: FAR_FOLLOW, followY: SUN_FOLLOW },
  // Ein Nachthimmel für beide Fassungen: Seine Felsnadeln reichen bis hinunter, das Meer deckt zu, was noch darunter liegt.
  { id: "night-sky", inFront: false, anchor: "start", visible: "aboveSea", offsetY: -ABOVE, followX: FAR_FOLLOW, followY: FAR_FOLLOW },
  { id: "sea", inFront: false, anchor: "sea", visible: "belowSea", offsetY: 0, followX: 0.3, followY: 1 },
  // Fels steht, auch unter Wasser: Beim Absenken wandert die Wasserlinie an ihm herunter.
  { id: "depths", inFront: false, anchor: "start", visible: "belowSea", offsetY: -ABOVE, followX: FAR_FOLLOW, followY: FAR_FOLLOW },
  // Nebel über dem Wasser und Lichtbahnen darunter liegen nie übereinander und passen darum auf ein Bild.
  { id: "light", inFront: false, anchor: "sea", visible: "everywhere", offsetY: -64, followX: 0.6, followY: 1, driftX: 2 },
  // Vor der Welt, jedes nur zu seiner Zeit: Bei Deckkraft 0 zeichnet die Engine nichts, tagsüber kostet das also nichts.
  // Zuerst, was das sinkende Meer hinterlässt: Nacht und Abendrot legen sich auch darüber.
  ...DRAINING.map(({ id, offsetY }): LayerDef => ({ id, inFront: true, anchor: "start", visible: "aboveSea", offsetY, followX: 1, followY: 1 })),
  { id: "night", inFront: true, anchor: "start", visible: "everywhere", offsetY: NIGHT_TOP, followX: 1, followY: 1 },
  { id: "finds", inFront: true, anchor: "start", visible: "aboveSea", offsetY: NIGHT_TOP, followX: 1, followY: 1 },
  { id: "glints", inFront: true, anchor: "start", visible: "belowSea", offsetY: 0, followX: 1, followY: 1 },
  { id: "glints-dry", inFront: true, anchor: "start", visible: "belowSea", offsetY: LOW_SHORE + NIGHT_TOP, followX: 1, followY: 1 },
  { id: "jellies", inFront: true, anchor: "start", visible: "belowSea", offsetY: JELLY_TOP + NIGHT_TOP, followX: 1, followY: 1 },
  { id: "dawn", inFront: true, anchor: "start", visible: "aboveSea", offsetY: NIGHT_TOP, followX: 1, followY: 1 },
  { id: "mist-wet", inFront: true, anchor: "start", visible: "aboveSea", offsetY: -84, followX: 1, followY: 1 },
  { id: "mist-dry", inFront: true, anchor: "start", visible: "aboveSea", offsetY: LOW_SHORE + NIGHT_TOP - 84, followX: 1, followY: 1 },
  { id: "dusk", inFront: true, anchor: "start", visible: "everywhere", offsetY: NIGHT_TOP, followX: 1, followY: 1 },
  { id: "dusk-deep", inFront: true, anchor: "start", visible: "aboveSea", offsetY: NIGHT_TOP, followX: 1, followY: 1 },
];

export function layerAlpha(id: string, { dryness, minuteOfDay }: Moment): number {
  const { night, dawn, dusk, sun } = daylightAt(minuteOfDay);
  // Morgens und abends scheint die Farbe aus `atmosphere` durch die Ferne: So glüht der Himmel, ohne dass eine Ebene dazukommt.
  const clear = 1 - Math.max(0.3 * dawn, 0.32 * dusk);
  switch (id) {
    // Liegt fertig unter dem nassen Himmel, der darüber ausblendet.
    case "far-dry":
      // Beide Himmel zusammen lassen immer gleich viel Glut durch.
      return dryness > 0 && night < 1 ? 1 - (1 - clear) / (1 - clear * (1 - dryness)) : 0;
    case "far-wet":
      return night < 1 ? clear * (1 - dryness) : 0;
    case "light":
      // Nachts bleibt ein Rest: Mondlicht.
      return (1 - smooth(0, 0.7, dryness)) * (1 - 0.72 * night);
    case "sun":
      return sun;
    case "night-sky":
    case "night":
      return night;
    case "finds":
      return night * dryness;
    case "sea":
      // Dunkel wird das Wasser hinter der Welt, nicht davor: Darunter liegt die Nachtfarbe aus `atmosphere`. So bleibt die Figur hell.
      return 1 - 0.8 * night;
    case "dawn":
      return dawn;
    case "mist-wet":
      return dawn * (1 - smooth(0, 0.3, dryness));
    case "mist-dry":
      return dawn * smooth(0.7, 1, dryness);
    case "dusk":
      return dusk;
    case "dusk-deep":
      return dusk * smooth(0, 0.6, dryness);
    case "glints":
      return night * (1 - smooth(0, 0.1, dryness)) * twinkle(minuteOfDay);
    case "glints-dry":
      return night * smooth(0.9, 1, dryness) * twinkle(minuteOfDay);
    case "jellies":
      return night * (1 - smooth(0.4, 0.55, dryness));
    default:
      // Der Mond macht weniger Licht im Dunst als die Sonne.
      return (drainingAlpha(id, dryness) ?? 1) * (id.startsWith("draining-") ? 1 - 0.55 * night : 1);
  }
}

/** Sterne im Wasser funkeln. Zeit kommt nur aus der Simulation, auch hier. */
const twinkle = (minuteOfDay: number) => 0.75 + 0.25 * Math.sin((minuteOfDay / 9) * 2 * Math.PI);

const PAINTERS: Readonly<Record<string, () => Canvas>> = {
  "far-wet": () => {
    const canvas = new Canvas(FAR_WIDTH, ABOVE + BELOW + FADE, FAR_LEFT, SEA - ABOVE);
    const horizon = { seaLevel: SEA, end: SEA + BELOW + FADE, hasSun: false };
    paintSky(canvas, horizon);
    paintNeedles(canvas, horizon, ALL_NEEDLES);
    paintFog(canvas, horizon);
    return canvas;
  },
  "far-dry": () => {
    const canvas = new Canvas(FAR_WIDTH, 484, FAR_LEFT, SEA - ABOVE);
    paintDrySky(canvas, false);
    paintTowers(canvas, { shoreLine: SEA }, ALL_NEEDLES);
    return canvas;
  },
  sun: () => {
    const { x: center, radius } = SUN_AT;
    const canvas = new Canvas(FAR_WIDTH, 2 * radius, FAR_LEFT, -radius);
    canvas.each((x, y) => {
      if (Math.hypot(x - center, y) < radius) canvas.set(x, y, SUN);
    });
    return canvas;
  },
  sea: paintSea,
  depths: paintDepths,
  light: paintLight,
  "night-sky": () => paintNightSky(new Canvas(FAR_WIDTH, 484, FAR_LEFT, SEA - ABOVE), SEA, ALL_NEEDLES),
  night: paintNight,
  finds: paintFinds,
  glints: paintGlints,
  "glints-dry": paintLowGlints,
  jellies: paintJellies,
  dawn: paintDawn,
  "mist-wet": () => paintMist(SHORE),
  "mist-dry": () => paintMist(LOW_SHORE),
  dusk: () => paintDusk("high"),
  "dusk-deep": () => paintDusk("deep"),
  ...Object.fromEntries(DRAINING.map(({ id }) => [id, () => paintDraining(id)])),
};

export function drawLayer(id: string): PixelImage {
  const paint = PAINTERS[id];
  if (!paint) throw new Error(`Unbekannte Ebene: ${id}`);
  const image = paint().toImage();
  if (id === "far-wet") fadeOut(image, FADE);
  return image;
}

function fadeOut({ width, height, data }: PixelImage, rows: number): void {
  for (let y = height - rows; y < height; y++) {
    const alpha = Math.round(255 * (1 - smooth(height - rows, height, y)));
    for (let x = 0; x < width; x++) data[(y * width + x) * 4 + 3] = alpha;
  }
}

/** Das offene Meer: Farbe nach Tiefe. */
function paintSea(): Canvas {
  const canvas = new Canvas(512, 480);
  canvas.each((x, y) => {
    const light = Math.exp(-y / 260);
    const swell = (loopClouds(x / 128, y / 34, 41, 4) - 0.5) * 0.14;
    canvas.set(x, y, pick(WATER, 0.05 + light * (0.86 - 0.5 * Math.min(1, y / 232) ** 0.75) + swell * light, x, y, 0.45));
  });
  return canvas;
}

/** Der Fuß der Felsnadeln und zwei Riffkämme weit hinten, je ferner, desto näher an der Wasserfarbe. */
function paintDepths(): Canvas {
  const canvas = new Canvas(FAR_WIDTH, 484, FAR_LEFT, SEA - ABOVE);
  const bottom = canvas.top + canvas.height;
  for (const needle of ALL_NEEDLES) {
    for (let y = needle.top; y < bottom; y++) {
      const fade = 0.95 * (1 - needle.distance) * (1 - smooth(SEA + 20, SEA + 215, y) * 0.75);
      const [left, right] = [halfWidth(needle, y, 0), halfWidth(needle, y, 1)];
      for (let x = Math.round(needle.x - left); x <= needle.x + right; x++) canvas.wash(x, y, WATER[2] ?? 0, fade);
    }
  }
  for (const [layer, base, height, amount] of [[0, 246, 74, 0.26], [1, 262, 62, 0.42]] as const) {
    for (let x = canvas.left; x < canvas.left + canvas.width; x++) {
      const ridge = noise(x / 46, layer * 9, 51) * 0.6 + noise(x / 15, layer * 9, 52) * 0.28 + noise(x / 4, layer, 53) * 0.12;
      const top = Math.round(base - ridge * height);
      for (let y = top; y < bottom; y++) canvas.wash(x, y, WATER[1] ?? 0, amount - (y - top < 2 ? 0.16 : 0));
    }
  }
  return canvas;
}

function paintLight(): Canvas {
  const width = 512;
  const canvas = new Canvas(width, 304, 0, -64);
  canvas.each((x, y) => {
    if (y < 0) {
      const height = 1 - Math.abs(y + 13) / 40;
      const density = smooth(0.44, 0.78, loopClouds(x / 85.333, y / 10, 341, 6)) * smooth(0, 0.6, height);
      canvas.wash(x, y, FOG, density * 0.72);
      return;
    }
    const across = x - y * 0.5;
    const wide = smooth(0.5, 0.8, loopNoise(across / 21.333, 0, 61, 24)) * 0.75;
    const narrow = smooth(0.55, 0.85, loopNoise(across / 7.111, 3, 62, 72)) * 0.35;
    const fade = Math.exp(-y / 100) * smooth(0, 14, y) * (1 - smooth(190, 240, y));
    canvas.wash(x, y, mix(LIGHT, WATER[7] ?? 0, smooth(30, 150, y)), (wide + narrow) * fade * 0.5, 8);
  });
  return canvas;
}
