/** Das ausgerollte Segeltuch der Tasche und der Deckel der Truhe, in Rasterpunkten. Ohne Browser, damit es sich testen lässt. */
import type { PixelImage } from "../contracts";

/** Ein Fach ist 18 Punkte breit, das nächste beginnt 20 weiter. */
export const POCKET = 18;
export const PITCH = 20;
export const COLUMNS = 8;
/** Höher wird ein Tuch nie, sonst verdeckte es auf kleinen Bildschirmen die Figur. Wächst die Tasche weiter, wird es breiter. */
const MOST_ROWS = 4;
/** Hier beginnen die Fächer, darüber stehen Name und Knöpfe. */
export const TOP = 25;
/** So breit ist der Streifen links, auf dem die Figur steht. */
export const FIGURE = 80;
/** So weit sind die Fächer vom Rand weg. */
const MARGIN = 8;
/** Zwischen Truhe und Tuch. */
export const GAP = 6;
/** Der Ausschnitt, in dem die Figur steht. */
export const NICHE = { x: 27, y: TOP, width: 30, height: 58 } as const;
/** Die Plätze um die Figur, links und rechts in denselben Reihen wie die Fächer. */
export const BESIDE = { left: 7, right: 59 } as const;
/** So viel Platz brauchen Leiste und Rand unter dem Tuch, in CSS-Bildpunkten bei normaler Größe. */
const UNDER = 70;
/** So viel der Bildhöhe nehmen Tuch und Leiste zusammen. Darüber steht die Figur. */
const SHARE = 0.44;
/** Breiter wird die Platte nie, in CSS-Bildpunkten bei normaler Größe. Sonst läge zu viel Leere zwischen den Spalten. */
const WIDEST = 1380;
/** Kleiner wird ein Punkt nie, in CSS-Bildpunkten. Sonst träfe man die Fächer schlecht. */
const LEAST = 2.6;

const CLOTH = { base: 0xb7a47c, hi: 0xcbb98f, lo: 0x9c8862, seam: 0x76633f, dark: 0x3b2c1e } as const;
const LEATHER = { base: 0x6e4529, hi: 0x8c5c38, lo: 0x472b1a } as const;
const BRASS = { base: 0xe0a945, hi: 0xffdf8f } as const;
/** So dunkel, dass sich auch Kalk, Jacke und Mütze abheben. Gemessen in cloth.test.ts. */
export const HOLE = 0x241b14;
const HOLE_TOP = 0x17100b;

export const columnsFor = (slots: number) => Math.max(COLUMNS, Math.ceil(slots / MOST_ROWS));
export const rowsFor = (slots: number) => Math.max(1, Math.ceil(slots / columnsFor(slots)));
export const heightOf = (rows: number) => TOP + rows * PITCH + 5;
/** `left`: So breit ist der Streifen vor den Fächern. */
export const widthOf = (slots: number, left = 0) => left + MARGIN + columnsFor(slots) * PITCH - 2 + MARGIN + 2;
/** Linke obere Ecke eines Fachs. `columns`: So viele liegen in einer Reihe. */
export const pocketAt = (slot: number, left = 0, columns = COLUMNS) => ({ x: left + MARGIN + (slot % columns) * PITCH, y: TOP + Math.floor(slot / columns) * PITCH });

/**
 * So viele Bildpunkte des Geräts ist ein Rasterpunkt groß. Möglichst groß, aber so, dass die Figur in der Mitte darüber zu sehen bleibt.
 * `density`: Bildpunkte des Geräts je CSS-Bildpunkt. `zoom`: Größe der Anzeige, mit ihr wächst die Leiste darunter.
 */
export function dotFor(columns: number, rows: number, { width, height, density, zoom }: { readonly width: number; readonly height: number; readonly density: number; readonly zoom: number }): number {
  const room = height * SHARE - UNDER * zoom;
  const fitting = Math.floor(Math.min((room * density) / rows, ((width - 24) * density) / columns));
  return Math.max(Math.ceil(LEAST * density), fitting);
}

/** So viele Rasterpunkte hat die Platte zum Craften: so breit wie nötig, so hoch, dass die Figur darüber frei bleibt, und nie niedriger als die Tasche. */
export function plateFor(dot: number, { width, height, density, zoom }: Parameters<typeof dotFor>[2]): { readonly columns: number; readonly rows: number } {
  return {
    columns: Math.floor((Math.min(width - 24, WIDEST * zoom) * density) / dot),
    rows: Math.max(heightOf(3), Math.floor(((height * SHARE - UNDER * zoom) * density) / dot)),
  };
}

type Rect = (color: number, x: number, y: number, width: number, height: number) => void;

function painted(width: number, height: number, paint: (rect: Rect) => void): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  paint((color, left, top, wide, high) => {
    for (let y = Math.max(0, top); y < Math.min(height, top + high); y++) {
      for (let x = Math.max(0, left); x < Math.min(width, left + wide); x++) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (y * width + x) * 4);
    }
  });
  return { width, height, data };
}

/** Immer dasselbe Gewebe, ohne Zufall. */
const grain = (x: number, y: number) => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1;

const stitched = (rect: Rect, left: number, top: number, width: number, height: number) => {
  for (let x = 0; x < width; x += 3) for (const y of [top, top + height - 1]) rect(CLOTH.seam, left + x, y, 2, 1);
  for (let y = 0; y < height; y += 3) for (const x of [left, left + width - 1]) rect(CLOTH.seam, x, top + y, 1, 2);
};
/** Ein eingenähtes Fach: dunkel, oben im Schatten, unten fällt Licht auf die Kante. */
const pocket = (rect: Rect, x: number, y: number, edge: number, light: number) => {
  rect(edge, x, y, POCKET, POCKET);
  rect(HOLE, x + 1, y + 1, POCKET - 2, POCKET - 2);
  rect(HOLE_TOP, x + 1, y + 1, POCKET - 2, 1);
  rect(light, x + 1, y + POCKET - 1, POCKET - 2, 1);
};
const buckled = (rect: Rect, x: number) => {
  rect(LEATHER.lo, x - 1, 0, 8, 11);
  rect(LEATHER.base, x, 0, 6, 11);
  rect(LEATHER.hi, x + 1, 0, 1, 11);
  rect(LEATHER.lo, x - 2, 5, 10, 7);
  rect(BRASS.base, x - 1, 6, 8, 5);
  rect(BRASS.hi, x - 1, 6, 8, 1);
  rect(LEATHER.base, x + 1, 7, 4, 3);
  rect(BRASS.base, x + 2, 8, 3, 1);
};

/** Das Tuch. Oben ist noch etwas aufgerollt: Von dort kommt mit einer größeren Tasche die nächste Reihe. */
export function drawCloth(slots: number, hasFigure: boolean): PixelImage {
  const left = hasFigure ? FIGURE : 0;
  const [width, height] = [widthOf(slots, left), heightOf(rowsFor(slots))];
  return painted(width, height, (rect) => {
    rect(CLOTH.dark, 1, 8, width - 2, height - 9);
    rect(CLOTH.dark, 0, 9, width, height - 11);
    rect(CLOTH.base, 1, 9, width - 2, height - 11);
    for (let y = 9; y < height - 2; y++) {
      for (let x = 1; x < width - 1; x++) {
        const thread = grain(x, y);
        if ((x + y) % 4 === 0 && thread > 0.55) rect(CLOTH.hi, x, y, 1, 1);
        else if (thread > 0.965) rect(CLOTH.lo, x, y, 2, 1);
      }
    }
    rect(CLOTH.lo, 1, height - 4, width - 2, 2);
    rect(CLOTH.dark, 3, 0, width - 6, 10);
    rect(CLOTH.dark, 2, 1, width - 4, 8);
    rect(CLOTH.lo, 3, 1, width - 6, 8);
    rect(CLOTH.base, 3, 1, width - 6, 5);
    rect(CLOTH.hi, 3, 2, width - 6, 2);
    rect(CLOTH.seam, 3, 8, width - 6, 1);
    for (const end of [2, width - 6]) {
      rect(CLOTH.dark, end, 1, 4, 8);
      rect(CLOTH.base, end + 1, 2, 2, 6);
      rect(CLOTH.seam, end + 1, 4, 2, 2);
    }
    stitched(rect, left + 4, 12, width - left - 8, height - 17);
    for (let slot = 0; slot < slots; slot++) {
      const { x, y } = pocketAt(slot, left, columnsFor(slots));
      pocket(rect, x, y, CLOTH.seam, CLOTH.hi);
    }
    buckled(rect, left + 12);
    buckled(rect, width - 24);
    if (!hasFigure) return;
    stitched(rect, 4, 12, 74, height - 17);
    rect(CLOTH.seam, NICHE.x, NICHE.y, NICHE.width, NICHE.height);
    rect(0x23333a, NICHE.x + 1, NICHE.y + 1, NICHE.width - 2, NICHE.height - 2);
    rect(0x2e444b, NICHE.x + 1, NICHE.y + 1, NICHE.width - 2, 20);
    rect(0x1b282e, NICHE.x + 1, NICHE.y + NICHE.height - 9, NICHE.width - 2, 8);
    for (const x of [BESIDE.left, BESIDE.right]) for (const row of [0, 1, 2]) pocket(rect, x, TOP + row * PITCH, CLOTH.seam, CLOTH.hi);
  });
}

const PLANKS = [0x8a613c, 0x94693f, 0x8a613c, 0x825a37] as const;
const WOOD = { hi: 0xa97b4f, lo: 0x5f4129, dark: 0x3b2c1e, edge: 0x4a3325 } as const;
const IRON = { base: 0x56666f, hi: 0x8fa3a5, lo: 0x333e4a } as const;

/** Holz wie die Truhe draußen: Bretter mit Maserung, darum Eisenbänder. */
function planked(rect: Rect, width: number, height: number): void {
  rect(WOOD.dark, 0, 1, width, height - 2);
  rect(WOOD.dark, 1, 0, width - 2, height);
  const high = Math.ceil((height - 2) / PLANKS.length);
  for (const [index, color] of PLANKS.entries()) {
    const top = 1 + index * high;
    const bottom = Math.min(height - 1, top + high);
    rect(color, 1, top, width - 2, bottom - top);
    rect(WOOD.hi, 1, top, width - 2, 1);
    rect(WOOD.lo, 1, bottom - 1, width - 2, 1);
    for (let y = top + 3; y < bottom - 2; y += 4) {
      for (let x = 3 + Math.floor(grain(index, y) * 14); x < width - 8; x += 17 + Math.floor(grain(x, y) * 23)) rect(WOOD.lo, x, y, 3 + Math.floor(grain(y, x) * 8), 1);
    }
  }
  for (const x of [2, width - 6]) {
    rect(IRON.lo, x - 1, 0, 6, height);
    rect(IRON.base, x, 0, 4, height);
    rect(IRON.hi, x, 0, 1, height);
    for (const y of [4, Math.floor(height / 2), height - 6]) {
      rect(IRON.lo, x + 1, y, 2, 2);
      rect(IRON.hi, x + 1, y, 1, 1);
    }
  }
}

/** Die Truhe: Holz und darin die Fächer. */
export function drawWood(slots: number): PixelImage {
  const [width, height] = [widthOf(slots), heightOf(rowsFor(slots))];
  return painted(width, height, (rect) => {
    planked(rect, width, height);
    for (let slot = 0; slot < slots; slot++) {
      const { x, y } = pocketAt(slot, 0, columnsFor(slots));
      pocket(rect, x, y, WOOD.edge, WOOD.hi);
    }
  });
}

/** Die Platte zum Craften: dasselbe Holz ohne Fächer. */
export const drawPlate = (columns: number, rows: number): PixelImage => painted(columns, rows, (rect) => planked(rect, columns, rows));
