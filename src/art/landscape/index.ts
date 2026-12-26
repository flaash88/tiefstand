import type { LandscapeArt } from "../../contracts";
import { paintBlock } from "./block";
import { drawSwimmer } from "./figure";
import { drawSwimTurn } from "./turn";
import { drawLayer, layerAlpha, LAYERS } from "./layers";
import { drawScenery, scenery } from "./scenery";
import { drawParticle, drawSurface, PARTICLES } from "./water";

export const landscape: LandscapeArt = {
  drawBlock: paintBlock,
  layers: LAYERS,
  drawLayer,
  layerAlpha,
  drawSurface,
  scenery,
  drawScenery,
  placeOf: () => "behindFigures",
  particles: PARTICLES,
  drawParticle,
  drawSwimmer,
  drawSwimTurn,
};
