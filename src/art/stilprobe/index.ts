import type { MapFile, PixelImage } from "../../contracts";
import { paintFarReef, paintFog, paintGulls, paintNeedles, paintSea, paintShafts, paintSky } from "./backdrop";
import { paintFarKelp, paintGrowth, paintJellyfish } from "./growth";
import { paintRuin, paintFinds, paintFloat, paintGauge, paintHarborObjects, paintHouse, paintLadders, paintLantern, paintPlanks, paintSluice } from "./harbor";
import { feetAt, paintBubbles, paintDiver, paintFish, paintMist, paintPlankton, paintSurface } from "./life";
import { Canvas } from "./pixels";
import { Relief } from "./relief";
import { paintCaveWall, paintTerrain } from "./terrain";

/** 1920 × 1080 bei dreifacher Vergrößerung, wie im Spiel. */
export const PROBE_WIDTH = 640;
export const PROBE_HEIGHT = 360;
/** Wo die Figur gerade taucht, in Feldern. Die Kamera hält sie wie im Spiel in der Bildmitte. */
const DIVER = { x: 42, y: 14.25 };

/**
 * Stilprobe für M2: das Riff, solange es unter Wasser steht. Gezeichnet über der echten Karte.
 * Nur ein Zielbild, das Spiel nutzt es nicht. Stimmt Daniel zu, wandern die Teile in den `ArtProvider`.
 */
export function paintStyleProbe(map: MapFile): PixelImage {
  const frame = { width: PROBE_WIDTH, height: PROBE_HEIGHT, left: DIVER.x * 16 - PROBE_WIDTH / 2, top: DIVER.y * 16 - PROBE_HEIGHT / 2 };
  const relief = new Relief(map, frame);
  const canvas = new Canvas(PROBE_WIDTH, PROBE_HEIGHT);
  const diver = feetAt(DIVER.x, DIVER.y, frame);

  paintSky(canvas, relief);
  paintSea(canvas, relief);
  paintNeedles(canvas, relief);
  paintGulls(canvas);
  paintFog(canvas, relief);
  paintFarReef(canvas, relief);
  paintCaveWall(canvas, relief);
  paintRuin(canvas, relief);
  paintFish(canvas, relief);
  paintFarKelp(canvas, relief);
  paintShafts(canvas, relief);
  paintHouse(canvas, relief);
  paintSluice(canvas, relief);
  paintTerrain(canvas, relief);
  paintPlanks(canvas, relief);
  paintLadders(canvas, relief);
  paintGauge(canvas, relief);
  paintLantern(canvas, relief);
  paintHarborObjects(canvas, relief);
  paintGrowth(canvas, relief);
  paintFinds(canvas, relief);
  paintPlankton(canvas, relief);
  paintJellyfish(canvas, relief);
  paintBubbles(canvas, { x: diver.x - 17, y: diver.y - 14 }, relief.seaLevel);
  paintDiver(canvas, diver);
  paintSurface(canvas, relief);
  paintFloat(canvas, relief);
  paintMist(canvas, relief);
  return canvas.toImage();
}
