import type { LayerDef, WaterState } from "../../contracts";
import type { World } from "../../core/world";
import type { TileArea } from "../TileLayer";

/** Alles in Bildpunkten der Welt. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Sichtbarer Teil einer Ebene. `tileX` und `tileY`: Stelle im Bild der Ebene, die links oben zu sehen ist. */
export interface LayerPlace extends Rect {
  readonly tileX: number;
  readonly tileY: number;
}

export function placeLayer(
  { anchor = "sea", visible, offsetY, followX, followY, driftX = 0 }: LayerDef,
  imageHeight: number,
  view: Rect,
  seaY: number,
  startSeaY: number,
  seconds: number,
  /** Nur hier ist die Ebene zu sehen, und hier beginnt ihr Bild. Fehlt es, wiederholt sie sich über die ganze Welt. */
  section?: Pick<Rect, "x" | "width">,
): LayerPlace | null {
  const middle = view.y + view.height / 2;
  const anchorY = anchor === "start" ? startSeaY : seaY;
  const top = middle + (anchorY - middle) * followY + offsetY;
  const from = Math.max(top, view.y, visible === "belowSea" ? seaY : -Infinity);
  const to = Math.min(top + imageHeight, view.y + view.height, visible === "aboveSea" ? seaY : Infinity);
  const left = Math.max(view.x, section?.x ?? -Infinity);
  const right = Math.min(view.x + view.width, section ? section.x + section.width : Infinity);
  if (to <= from || right <= left) return null;
  return { x: left, y: from, width: right - left, height: to - from, tileX: (left - (section?.x ?? 0)) * followX - driftX * seconds, tileY: from - top };
}

/**
 * Lage und Größe einer Ebene, auf Bildpunkte gerundet. `null`: Davon bleibt keine Zeile übrig.
 * `isWhole`: Ohne Grafikkarte entsteht die Ebene auf einer eigenen Leinwand, und die kennt nur ganze Bildpunkte. Aus einer
 * Höhe von 0,33 macht der Browser 0, und das Zeichnen einer leeren Leinwand bricht ab.
 */
export function sizeOnScreen(
  { y, width, height }: LayerPlace,
  snap: (value: number) => number,
  isWhole: boolean,
): { readonly y: number; readonly width: number; readonly height: number } | null {
  const top = snap(y);
  const rows = snap(y + height) - top;
  if (rows <= 0 || width <= 0) return null;
  // Der kleine Abzug fängt Rundungsfehler ab, sonst käme manchmal eine Zeile zu viel heraus.
  const fit = (length: number) => (isWhole ? Math.max(1, Math.ceil(length - 1e-6)) : length);
  return { y: top, width: fit(width), height: fit(rows) };
}

/** Stück Wasserkante in Feldern. `right` gehört nicht mehr dazu. */
export interface SurfaceRun {
  readonly left: number;
  readonly right: number;
  readonly y: number;
}

export function surfaceRuns(area: TileArea, world: World, { surfaceY, pools }: WaterState): readonly SurfaceRun[] {
  const runs: SurfaceRun[] = [];
  const collect = (y: number, isWater: (x: number) => boolean) => {
    const row = Math.floor(y);
    if (row < area.top || row > area.bottom) return;
    // Steht das Wasser mitten im Feld, ist darüber immer noch Platz.
    const hasAir = (x: number) => y > row || !world.isSolid(x, row - 1);
    let left = area.left;
    for (let x = area.left; x <= area.right + 1; x++) {
      if (x <= area.right && isWater(x) && hasAir(x)) continue;
      if (x > left) runs.push({ left, right: x, y });
      left = x + 1;
    }
  };
  const sea = world.sea();
  const seaRow = Math.floor(surfaceY);
  collect(surfaceY, (x) => sea[world.indexOf(x, seaRow)] === 1);
  for (const { surfaceY: top, cells } of pools) {
    const columns = cells.filter(({ y }) => y === top).map(({ x }) => x);
    collect(world.poolTop(columns[0] ?? 0, top), (x) => columns.includes(x));
  }
  return runs;
}
