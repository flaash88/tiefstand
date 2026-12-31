import { TILE_SIZE, type Vec2, type ViewRect } from "../contracts";
import type { ScreenRect, WorldPlace } from "../contracts/modules";

/** Mehr Welt soll auch der größte Bildschirm nicht auf einmal verraten. */
const MAX_ROWS = 25;
const MAX_COLUMNS = 54;
/** Übliche Vergrößerung am PC. Bleibt sie gleich, zeigt ein größerer Bildschirm mehr Welt statt größerer Pixel. */
const PC_ZOOM = 3;
/** In niedrigen Fenstern und am Handy wird die Vergrößerung kleiner, damit noch so viele Reihen zu sehen sind. */
const MIN_ROWS = 12;
/** So groß muss ein Feld auf kleinen Bildschirmen mindestens sein, in CSS-Bildpunkten. */
const MIN_TILE = 28;

export interface View {
  /** Größe des Spielbilds in seinen eigenen Bildpunkten. */
  readonly width: number;
  readonly height: number;
  /** Breite eines Bildpunkts des Spielbilds in CSS-Bildpunkten. */
  readonly cssPixel: number;
  /** Vergrößerung der Welt, immer ganzzahlig. */
  readonly zoom: number;
}

/**
 * Wie viel Welt ins Fenster passt. Größere Bildschirme zeigen mehr davon, erst ab der Obergrenze werden die Pixel größer.
 * Ein Bildpunkt des Spielbilds deckt immer eine ganze Zahl echter Bildpunkte, sonst würden Pixel bei 125 % Skalierung
 * ungleich breit. Auf Handys mit dichter Anzeige sind es zwei oder drei, das spart Rechenzeit.
 */
export function viewOf(cssWidth: number, cssHeight: number, density: number): View {
  const cssPixel = Math.max(1, Math.floor(density)) / density;
  // Rundungsfehler sollen keine zusätzliche Reihe Bildpunkte erzeugen.
  const fill = (length: number) => Math.max(1, Math.ceil(length / cssPixel - 1e-6));
  const width = fill(cssWidth);
  const height = fill(cssHeight);
  const zoom = Math.max(
    Math.min(PC_ZOOM, Math.floor(height / (MIN_ROWS * TILE_SIZE))),
    Math.ceil(height / (MAX_ROWS * TILE_SIZE)),
    Math.ceil(width / (MAX_COLUMNS * TILE_SIZE)),
    Math.ceil(MIN_TILE / cssPixel / TILE_SIZE),
  );
  return { width, height, cssPixel, zoom };
}

/**
 * Zielpunkt in der Welt, in Feldern. `null`, wenn der Zeiger neben dem Bild steht, dann zielt das Spiel wieder von selbst.
 * `corner`: linke obere Ecke des Bilds in Bildpunkten der Welt.
 */
export function aimAt(
  pointer: Vec2,
  canvas: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number },
  { cssPixel, zoom }: View,
  corner: Vec2,
): Vec2 | null {
  const { left, top, right, bottom } = canvas;
  if (pointer.x < left || pointer.x >= right || pointer.y < top || pointer.y >= bottom) return null;
  const scale = cssPixel * zoom;
  return { x: (corner.x + (pointer.x - left) / scale) / TILE_SIZE, y: (corner.y + (pointer.y - top) / scale) / TILE_SIZE };
}

/** Umgekehrt: wo die Welt am Bildschirm liegt, damit die Oberfläche etwas neben eine Figur stellen kann. */
export function placeOf(canvas: { readonly left: number; readonly top: number }, { cssPixel, zoom }: View, corner: Vec2): WorldPlace {
  const scale = cssPixel * zoom;
  return { left: canvas.left - corner.x * scale, top: canvas.top - corner.y * scale, tile: TILE_SIZE * scale };
}

/** Welche Felder unter diesem Stück Bildschirm liegen. */
export function tilesUnder({ left, top, width, height }: ScreenRect, place: WorldPlace): ViewRect {
  const { tile } = place;
  return { x: (left - place.left) / tile, y: (top - place.top) / tile, width: width / tile, height: height / tile };
}
