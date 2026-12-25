import { art } from "./art";
import { servePainter, type PaintScope } from "./engine/landscape/painter";

/** Malt Gelände und Hintergrund neben dem Spiel. Läuft ohne `document`. */
// TypeScript hält `self` hier für ein Fenster, es ist aber der Worker.
if (art.landscape) servePainter(self as unknown as PaintScope, art.landscape);
