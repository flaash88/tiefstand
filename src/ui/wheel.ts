import type { GameContent, GameState, ObjectId } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";

/** Was E am Handrad gerade tut, siehe `turnWheel` im Kern: Ist das Meer gesunken, lässt es nur noch ab, was da ist. */
export function wheelLabel({ map }: Pick<GameContent, "map">, { water }: Pick<GameState, "water">, id: ObjectId): string {
  const wheel = map.objects.find((object) => object.id === id);
  const basin = water.basins?.find((known) => known.wheel === id);
  if (wheel?.kind !== "wheel" || !basin) return texts.wheel.drain;
  const isFed = water.lowering === null && water.surfaceY <= map.startSurfaceY;
  const isRunningOut = basin.to === "empty" && basin.surfaceY < wheel.basin.y + wheel.basin.height;
  const drains = isFed ? basin.to === "full" : basin.stands !== "empty" && !isRunningOut;
  return drains ? texts.wheel.drain : texts.wheel.fill;
}
