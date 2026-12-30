import { setVar } from "./dom";
import { BASELINE, LETTER_HEIGHT, LETTERS, type Letter } from "./letters";

/** So heißt die Schrift in den Stylesheets. */
const FAMILY = "Pegel";
/** Einheiten der Schriftdatei je Bildpunkt. */
const UNIT = 128;
/** Erst ab drei Vierteln auf den nächsten Bildpunkt. Zu groß sprengt Fenster, etwas zu klein fällt nicht auf. */
const ROUND_UP = 0.25;
/** Größen in den Stylesheets: `--t2` heißt, ein Punkt der Schrift ist zwei CSS-Bildpunkte groß. */
export const LETTER_SIZES = [2, 3, 4, 5] as const;

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  bottom: number;
}

/** Zusammenhängende Striche einer Zeile. Gleiche Striche untereinander werden ein einziges Rechteck. */
function boxesOf({ rows }: Letter): readonly Box[] {
  const boxes: Box[] = [];
  let open: Box[] = [];
  for (const [y, row] of rows.entries()) {
    const next: Box[] = [];
    for (const { index, 0: run } of row.matchAll(/#+/g)) {
      const right = index + run.length;
      const above = open.find((box) => box.left === index && box.right === right);
      if (above) above.bottom = y + 1;
      const box = above ?? { left: index, right, top: y, bottom: y + 1 };
      if (!above) boxes.push(box);
      next.push(box);
    }
    open = next;
  }
  return boxes;
}

const u16 = (value: number) => [(value >> 8) & 255, value & 255];
const u32 = (value: number) => [...u16(value >>> 16), ...u16(value & 0xffff)];
const words = (...values: readonly number[]) => values.flatMap(u16);
const padded = (bytes: readonly number[]) => [...bytes, ...Array.from({ length: -bytes.length & 3 }, () => 0)];

/** Höhe über der Grundlinie. In Schriftdateien zeigt y nach oben. */
const up = (row: number) => (BASELINE - row) * UNIT;

function outline(letter: Letter): readonly number[] {
  const boxes = boxesOf(letter);
  if (boxes.length === 0) return [];
  const points = boxes.flatMap(({ left, right, top, bottom }) => [
    { x: left * UNIT, y: up(bottom) },
    { x: left * UNIT, y: up(top) },
    { x: right * UNIT, y: up(top) },
    { x: right * UNIT, y: up(bottom) },
  ]);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const steps = (values: readonly number[]) => values.flatMap((value, index) => u16(value - (values[index - 1] ?? 0)));
  return padded([
    ...words(boxes.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)),
    ...boxes.flatMap((_, index) => u16(index * 4 + 3)),
    ...u16(0),
    ...points.map(() => 1),
    ...steps(xs),
    ...steps(ys),
  ]);
}

const sumOf = (bytes: readonly number[]) => {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) sum = (sum + (((bytes[i] ?? 0) << 24) | ((bytes[i + 1] ?? 0) << 16) | ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0))) >>> 0;
  return sum;
};

/** Baut aus den Buchstaben eine TrueType-Datei. So sind Überschriften echter Text: Er bricht um und lässt sich vorlesen. */
export function buildFont(letters: readonly Letter[] = LETTERS): Uint8Array<ArrayBuffer> {
  const sorted = letters.toSorted((a, b) => (a.sign.codePointAt(0) ?? 0) - (b.sign.codePointAt(0) ?? 0));
  // Zeichen 0 steht für alles, was fehlt. Der Browser nimmt dafür die nächste Schrift in der Liste.
  const glyphs: readonly Letter[] = [{ sign: "", width: 6, rows: [] }, ...sorted];
  const codes = sorted.map(({ sign }) => sign.codePointAt(0) ?? 0);
  const shapes = glyphs.map(outline);
  const widths = glyphs.map(({ width }) => (width + 1) * UNIT);
  const [em, ascent, descent] = [LETTER_HEIGHT * UNIT, BASELINE * UNIT, (LETTER_HEIGHT - BASELINE) * UNIT];
  const widest = Math.max(...widths);
  const boxCounts = glyphs.map((entry) => boxesOf(entry).length);

  const offsets = [0];
  for (const shape of shapes) offsets.push((offsets.at(-1) ?? 0) + shape.length);

  // Ein Abschnitt je Zeichen, dazu der vorgeschriebene letzte.
  const count = codes.length + 1;
  const power = 2 ** Math.floor(Math.log2(count));
  const segments = [
    ...words(4, 16 + count * 8, 0, count * 2, power * 2, Math.log2(power), (count - power) * 2),
    ...codes.flatMap(u16), ...u16(0xffff), ...u16(0),
    ...codes.flatMap(u16), ...u16(0xffff),
    ...codes.flatMap((code, index) => u16(index + 1 - code)), ...u16(1),
    ...Array.from({ length: count }, () => u16(0)).flat(),
  ];
  const label = [...FAMILY].flatMap((sign) => u16(sign.charCodeAt(0)));
  const names = [1, 2, 4, 6];

  const tables: Readonly<Record<string, readonly number[]>> = {
    "OS/2": [
      ...words(0, Math.round(widths.reduce((sum, width) => sum + width, 0) / widths.length), 400, 5, 0, em / 2, em / 2, 0, UNIT, em / 2, em / 2, 0, em / 2, UNIT, 4 * UNIT, 0),
      ...Array.from({ length: 10 }, () => 0), ...u32(1), ...u32(0), ...u32(0), ...u32(0), ...[..."TIEF"].map((sign) => sign.charCodeAt(0)),
      ...words(0x40, codes[0] ?? 0, codes.at(-1) ?? 0, ascent, -descent, 0, ascent, descent),
    ],
    cmap: [...words(0, 1, 3, 1), ...u32(12), ...segments],
    glyf: shapes.flat(),
    head: [...u32(0x10000), ...u32(0x10000), ...u32(0), ...u32(0x5f0f3cf5), ...words(3, em), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...words(0, -descent, widest, ascent, 0, LETTER_HEIGHT, 2, 1, 0)],
    hhea: [...u32(0x10000), ...words(ascent, -descent, 0, widest, 0, 0, widest, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length)],
    hmtx: widths.flatMap((width) => words(width, 0)),
    loca: offsets.flatMap(u32),
    maxp: [...u32(0x10000), ...words(glyphs.length, Math.max(...boxCounts) * 4, Math.max(...boxCounts), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)],
    name: [...words(0, names.length, 6 + names.length * 12), ...names.flatMap((id) => words(3, 1, 0x409, id, label.length, 0)), ...label],
    post: [...u32(0x30000), ...u32(0), ...words(-UNIT, UNIT), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...u32(0)],
  };

  const entries = Object.entries(tables).map(([tag, bytes]) => ({ tag, bytes, filled: padded(bytes) }));
  const largest = 2 ** Math.floor(Math.log2(entries.length));
  const directory = [...u32(0x10000), ...words(entries.length, largest * 16, Math.log2(largest), (entries.length - largest) * 16)];
  let at = directory.length + entries.length * 16;
  let headAt = 0;
  for (const { tag, bytes, filled } of entries) {
    if (tag === "head") headAt = at;
    directory.push(...[...tag].map((sign) => sign.charCodeAt(0)), ...u32(sumOf(filled)), ...u32(at), ...u32(bytes.length));
    at += filled.length;
  }
  const file = [...directory, ...entries.flatMap(({ filled }) => filled)];
  file.splice(headAt + 8, 4, ...u32((0xb1b0afba - sumOf(file)) >>> 0));
  return Uint8Array.from(file);
}

/** So viele CSS-Bildpunkte, dass am Gerät ganze herauskommen. `density`: Bildpunkte des Geräts je CSS-Bildpunkt. */
export const wholePixels = (size: number, density: number) => Math.max(1, Math.floor(size * density + ROUND_UP)) / density;
export const letterSize = (size: number, density: number) => LETTER_HEIGHT * wholePixels(size, density);

let isLoaded = false;

/**
 * Stellt die Schrift bereit und hält ihre Größen auf ganzen Bildpunkten des Geräts, auch bei 125 % Skalierung.
 * Geht dabei etwas schief, steht alles in der gewöhnlichen Schrift da.
 */
export function mountLettering(root: HTMLElement, signal: AbortSignal): void {
  if (!isLoaded) {
    isLoaded = true;
    try {
      // Ohne Angabe zur Stärke würde der Browser fette Texte künstlich verschmieren.
      const face = new FontFace(FAMILY, buildFont(), { weight: "100 900" });
      document.fonts.add(face);
      face.load().catch((error: unknown) => console.warn("Pixelschrift nicht geladen", error));
    } catch (error) {
      console.warn("Pixelschrift nicht geladen", error);
    }
  }
  const fit = () => {
    for (const size of LETTER_SIZES) setVar(root, `--t${size}`, `${letterSize(size, window.devicePixelRatio)}px`);
  };
  fit();
  window.addEventListener("resize", fit, { signal });
}
