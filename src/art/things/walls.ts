import { TILE_SIZE } from "../../contracts";
import { CORAL, DRY_LIME, INK, WOOD } from "../stilprobe/palette";
import { type Canvas, hash, mix, noise, pick } from "../stilprobe/pixels";

/**
 * Selbst gebaute Wände. Jede Fassung hat andere Fugen, aber am Rand passen alle zusammen: Eine Mauer sieht aus wie gemauert und
 * nicht wie gekachelt.
 */

/** Kalk in drei Lagen. Unten liegt je eine Fuge. */
const COURSES = [{ top: 0, height: 5 }, { top: 6, height: 4 }, { top: 11, height: 4 }] as const;
/** Senkrechte Fugen je Fassung und Lage. Am Rand der Kachel ist keine, dort geht der Stein im Nachbarn weiter. */
const JOINTS = [
  [[6], [3, 11], [8]],
  [[4, 12], [8], [5, 12]],
  [[9], [5, 13], [3, 10]],
  [[3, 11], [7], [6, 13]],
] as const;

export function paintLimestoneWall(canvas: Canvas, variant: number): void {
  for (let y = 0; y < TILE_SIZE; y++) {
    const row = COURSES.findIndex(({ top, height }) => y >= top && y < top + height);
    const course = COURSES[row];
    for (let x = 0; x < TILE_SIZE; x++) {
      if (!course) {
        // Mörtel. Nie ganz dunkel, sonst sieht man zuerst das Gitter und dann erst die Mauer.
        canvas.set(x, y, pick(DRY_LIME, 0.3 + 0.12 * hash(x, y, 1301 + variant), x, y, 0.2));
        continue;
      }
      const joints = JOINTS[variant % JOINTS.length]?.[row] ?? [];
      const left = joints.findLast((at) => at < x) ?? -1;
      const right = joints.find((at) => at >= x) ?? TILE_SIZE;
      if (x === right) {
        canvas.set(x, y, pick(DRY_LIME, 0.3, x, y, 0.2));
        continue;
      }
      const isShared = left < 0 || right === TILE_SIZE;
      // Randsteine reichen in die nächste Kachel. Nur gleich helle passen dort in jeder Fassung zusammen.
      const tone = isShared ? 0 : (hash(left, row, 1303 + variant) - 0.5) * 0.2;
      const down = y - course.top;
      let level = 0.6 + tone + (noise(x / 3.5 + variant * 9, y / 2.5 + row * 5, 1305) - 0.5) * 0.2;
      if (down === 0) level += 0.16;
      if (down === course.height - 1) level -= 0.15;
      if (x === left + 1 && left >= 0) level += 0.1;
      if (x === right - 1 && right < TILE_SIZE) level -= 0.1;
      canvas.set(x, y, pick(DRY_LIME, level, x, y, 0.35));
    }
  }
  // Im Kalk steckt, was hier einmal gelebt hat.
  const [shade, light] = [DRY_LIME[2] ?? 0, DRY_LIME[6] ?? 0];
  if (variant === 1) canvas.sprite(6, 1, [".ss.", "sl.s", "s.ls", ".ss."], { s: shade, l: light });
  if (variant === 2) canvas.sprite(6, 7, ["s.s.", ".sls"], { s: shade, l: light });
}

/** Planken je Fassung: Spalte der Fuge rechts davon. Die letzte Fuge liegt immer am Rand. */
const PLANKS = [[4, 10, 15], [5, 10, 15], [4, 9, 15], [5, 11, 15]] as const;

export function paintWoodWall(canvas: Canvas, variant: number): void {
  const seams = PLANKS[variant % PLANKS.length] ?? PLANKS[0];
  for (let x = 0; x < TILE_SIZE; x++) {
    const plank = seams.findIndex((seam) => x <= seam);
    const from = plank === 0 ? 0 : (seams[plank - 1] ?? 0) + 1;
    const isSeam = x === seams[plank];
    /** Manche Planken sind hier gestoßen und mit zwei Nägeln fest. */
    const joint = hash(plank, variant, 1311) > 0.5 ? 3 + Math.floor(hash(plank, variant, 1312) * 10) : -9;
    const tone = (hash(plank, variant, 1313) - 0.5) * 0.18;
    for (let y = 0; y < TILE_SIZE; y++) {
      if (isSeam) {
        canvas.set(x, y, WOOD[1] ?? 0);
        continue;
      }
      const grain = (noise(x * 1.7 + variant * 11, y / 6, 1315) - 0.5) * 0.3;
      let level = 0.72 + tone + grain + (x === from ? 0.14 : 0) - (x === (seams[plank] ?? 0) - 1 ? 0.08 : 0);
      if (y === joint) level = 0.22;
      if (y === joint + 1) level += 0.16;
      canvas.set(x, y, pick(WOOD, level, x, y, 0.3));
    }
    if (x === from + 1) for (const y of [joint - 2, joint + 3]) if (y >= 0 && y < TILE_SIZE) canvas.set(x + (plank === 1 ? 1 : 0), y, WOOD[0] ?? 0);
  }
  // Ein Ast im Holz.
  if (variant === 2) canvas.sprite(11, 9, [".d.", "dkd", ".d."], { d: WOOD[2] ?? 0, k: WOOD[1] ?? 0 });
}

/** Geländer: ein Handlauf aus Treibholz, darunter ein Tau. Man geht davor vorbei. */
export function paintRailing(canvas: Canvas, variant: number): void {
  const post = 6;
  const [light, middle, dark, deep] = [WOOD[5] ?? 0, WOOD[4] ?? 0, WOOD[3] ?? 0, WOOD[2] ?? 0];
  // Das Tau hängt zwischen den Pfosten durch. Am tiefsten ist es am Rand der Kachel, dort geht es in die nächste über.
  for (let x = 0; x < TILE_SIZE; x++) {
    const away = Math.abs(x - post - 1.5);
    const y = 9 + (away > 6 ? 2 : away > 3 ? 1 : 0);
    canvas.set(x, y, (x + variant) % 3 === 0 ? 0xa9977a : 0xdccda9);
    canvas.set(x, y + 1, INK);
  }
  for (let y = 6; y < TILE_SIZE; y++) {
    const knot = variant === 1 && y === 13;
    canvas.sprite(post - 1, y, [knot ? "klddk" : "klmdk"], { k: INK, l: light, m: middle, d: dark });
  }
  canvas.sprite(post, 8, ["rrs", "srr", "rrs"], { r: 0xdccda9, s: 0xa9977a });
  for (let x = 0; x < TILE_SIZE; x++) {
    canvas.set(x, 3, mix(light, 0xfaf0d6, 0.4));
    canvas.set(x, 4, noise(x / 3 + variant * 7, 0, 1321) > 0.55 ? light : middle);
    canvas.set(x, 5, noise(x / 3 + variant * 7, 4, 1321) > 0.6 ? middle : dark);
    canvas.set(x, 6, INK);
  }
  // Der Pfosten steckt im Handlauf, oben sieht man seinen Kopf.
  canvas.sprite(post, 2, [".l.", "lml", "mkm"], { l: light, m: dark, k: deep });
  // An manchen hat jemand etwas angebunden.
  if (variant === 3) canvas.sprite(11, 6, ["r.", "rr", "dr", ".d"], { r: CORAL[3] ?? 0, d: CORAL[2] ?? 0 });
}
