import type { LayerDef, SceneryDef } from "../../contracts";
import type { TileArea } from "../TileLayer";
import type { Rect } from "./backdrop";

/** So weit reicht eine Kulisse höchstens von der Mitte ihrer Unterkante weg, in Feldern. Genau weiß man es erst nach dem Malen. */
const REACH = { side: 11, up: 9 } as const;

/** Sieht man von dieser Ebene in diesem Ausschnitt gerade etwas? Alles in Bildpunkten der Welt, `section` wie bei `placeLayer`. */
export function isLayerInView({ visible }: LayerDef, alpha: number, view: Rect, seaY: number, section?: Pick<Rect, "x" | "width">): boolean {
  if (alpha <= 0) return false;
  if (section && (view.x + view.width <= section.x || view.x >= section.x + section.width)) return false;
  if (visible === "aboveSea") return view.y < seaY;
  return visible === "everywhere" || view.y + view.height > seaY;
}

/** Wie weit eine Kulisse vom Bild entfernt ist, in Feldern. 0: Sie kann hineinragen. */
export function distanceTo({ x, y, floats }: SceneryDef, { left, right, top, bottom }: Pick<TileArea, "left" | "right" | "top" | "bottom">, surfaceY: number): number {
  const foot = y + (floats ? surfaceY : 0);
  const aside = Math.max(0, left - REACH.side - x, x - REACH.side - (right + 1));
  const above = Math.max(0, top - foot, foot - REACH.up - (bottom + 1));
  return Math.hypot(aside, above);
}
