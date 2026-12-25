import { art } from "./art";
import { mountAudio } from "./audio";
import { createSoloSession } from "./core/soloSession";
import { loadContent } from "./engine/content";
import { createDisplay } from "./engine/display";
import { startEngine } from "./engine/engine";
import { createPainter } from "./engine/landscape/painter";
import { mountUi } from "./ui";

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt in index.html`);
  return found;
}

// Der Zufall kommt nur hier von außen. Ab dann hängt alles am Startwert der Welt.
const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
const session = createSoloSession(loadContent(), { seed });
const stage = element("game");
const display = createDisplay(stage);
const ui = mountUi(element("ui"), session, undefined, display);
mountAudio(session);
// Nur in der Entwicklung: Zustand ansehen und Befehle geben, solange Fenster dafür fehlen.
if (import.meta.env.DEV) Object.assign(window, { session });

/** Einer reicht oft, aber nach dem Abbauen sollen mehrere Blöcke zugleich fertig werden. Ein Kern bleibt fürs Spiel frei. */
const painters = Math.min(3, Math.max(1, navigator.hardwareConcurrency - 1));
const { landscape } = art;
const painter =
  landscape &&
  createPainter(
    landscape,
    Array.from({ length: painters }, () => new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" })),
  );
startEngine(stage, { session, input: ui.input, art, painter: painter ?? null, frameDrawn: display.frameDrawn });
