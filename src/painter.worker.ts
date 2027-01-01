import { art } from "./art";
import { brushOf, servePainter, type PaintScope } from "./engine/landscape/painter";

/** Malt Gelände, Hintergrund und Gestrandete neben dem Spiel. Läuft ohne `document`. */
const brush = brushOf(art);
// TypeScript hält `self` hier für ein Fenster, es ist aber der Worker.
if (brush) servePainter(self as unknown as PaintScope, brush);
