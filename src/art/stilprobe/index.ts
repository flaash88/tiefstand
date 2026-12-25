import type { MapFile, PixelImage } from "../../contracts";
import { paintFarReef, paintFog, paintGulls, paintNeedles, paintSea, paintShafts, paintSky } from "./backdrop";
import { paintFarKelp, paintGrowth, paintJellyfish } from "./growth";
import { paintRuin, paintFinds, paintFloat, paintGauge, paintHarborObjects, paintHouse, paintLadders, paintLantern, paintPlanks, paintSluice } from "./harbor";
import { feetAt, paintBubbles, paintDiver, paintFish, paintMist, paintPlankton, paintSurface, paintWalker } from "./life";
import { DRY_TIDE, paintBackSlope, paintDriedJellyfish, paintDryCave, paintDryGrowth, paintDrySky, paintDryTerrain, paintDust, paintPerchedGulls, paintPool, paintSeepage, paintTowers } from "./dry";
import { STRAW } from "./palette";
import { Canvas } from "./pixels";
import { Relief } from "./relief";
import { paintCaveWall, paintTerrain } from "./terrain";

/** 1920 × 1080 bei dreifacher Vergrößerung, wie im Spiel. */
export const PROBE_WIDTH = 640;
export const PROBE_HEIGHT = 360;
/** Wo die Figur gerade taucht, in Feldern. Die Kamera hält sie wie im Spiel in der Bildmitte. */
const DIVER = { x: 42, y: 14.25 };
/** Nach dem Absenken steht sie fast an derselben Stelle auf dem Fels. */
const WALKER = { x: 41, y: 16 };
const FRAME = { width: PROBE_WIDTH, height: PROBE_HEIGHT, left: DIVER.x * 16 - PROBE_WIDTH / 2, top: DIVER.y * 16 - PROBE_HEIGHT / 2 };

/**
 * Stilprobe für M2: das Riff, solange es unter Wasser steht. Gezeichnet über der echten Karte.
 * Nur ein Zielbild, das Spiel nutzt es nicht. Die Teile wandern mit F6 ins Spiel.
 */
export function paintStyleProbe(map: MapFile): PixelImage {
  const relief = new Relief(map, FRAME);
  const canvas = new Canvas(PROBE_WIDTH, PROBE_HEIGHT);
  const diver = feetAt(DIVER.x, DIVER.y, FRAME);

  paintSky(canvas, relief);
  paintSea(canvas, relief);
  paintNeedles(canvas, relief);
  paintGulls(canvas);
  paintFog(canvas, relief);
  paintFarReef(canvas, relief);
  paintCaveWall(canvas, relief);
  paintRuin(canvas, relief, relief.placeOf("riffschleuse"));
  paintFish(canvas, relief);
  paintFarKelp(canvas, relief);
  paintShafts(canvas, relief);
  paintHouse(canvas, relief);
  paintSluice(canvas, relief, relief.placeOf("riffschleuse"));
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
  paintFloat(canvas, relief, relief.seaLevel - 7);
  paintMist(canvas, relief);
  return canvas.toImage();
}

/** Zweite Stilprobe: derselbe Ausschnitt, nachdem die Riffschleuse offen ist und das Meer gesunken. */
export function paintDryStyleProbe(map: MapFile): PixelImage {
  const relief = new Relief(map, FRAME, DRY_TIDE);
  const canvas = new Canvas(PROBE_WIDTH, PROBE_HEIGHT);
  const walker = feetAt(WALKER.x, WALKER.y, FRAME);

  paintDrySky(canvas);
  paintTowers(canvas, relief);
  paintBackSlope(canvas, relief);
  paintDryCave(canvas, relief);
  paintRuin(canvas, relief, relief.placeOf("riffschleuse"), 0xa08c78);
  paintHouse(canvas, relief, 1);
  paintSluice(canvas, relief, relief.placeOf("riffschleuse"), 32);
  paintDryTerrain(canvas, relief);
  paintPlanks(canvas, relief);
  paintLadders(canvas, relief);
  paintGauge(canvas, relief);
  paintLantern(canvas, relief);
  paintHarborObjects(canvas, relief);
  paintPool(canvas, relief, 0.45);
  paintDryGrowth(canvas, relief, walker);
  paintDriedJellyfish(canvas, relief);
  paintFinds(canvas, relief, STRAW);
  // Ein zweiter, dünner Schleier legt sich über das, was im Restsee steht.
  paintPool(canvas, relief, 0.16);
  paintSeepage(canvas, relief);
  paintFloat(canvas, relief, relief.place(46, 11).y - 7);
  paintPerchedGulls(canvas, relief);
  paintWalker(canvas, walker);
  paintDust(canvas, relief);
  return canvas.toImage();
}
