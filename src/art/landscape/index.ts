import type { LandscapeArt } from "../../contracts";
import { BLOCK_TILES } from "../../contracts";
import { paintBlock } from "./block";
import { drawSwimmer } from "./figure";
import { drawLayer, layerAlpha, LAYERS } from "./layers";
import { drawScenery, scenery } from "./scenery";
import { drawParticle, drawSurface, PARTICLES } from "./water";

/** Spalten rund um den Hafen, die schon im neuen Stil gemalt sind. Der Rest folgt, wenn Daniel ihn hier freigegeben hat. */
const HARBOR = { first: 32, last: 79 };

export const landscape: LandscapeArt = {
  drawBlock: (patch) => (patch.column < HARBOR.first || patch.column + BLOCK_TILES - 1 > HARBOR.last ? null : paintBlock(patch)),
  layers: LAYERS,
  drawLayer,
  layerAlpha,
  drawSurface,
  scenery,
  drawScenery,
  placeOf: (object) => (object.kind === "sluice" ? "behindTerrain" : "behindFigures"),
  particles: PARTICLES,
  drawParticle,
  drawSwimmer,
};
