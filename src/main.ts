import { art } from "./art";
import { mountAudio } from "./audio";
import { createSoloSession } from "./core/soloSession";
import { loadContent } from "./engine/content";
import { startEngine } from "./engine/engine";
import { mountUi } from "./ui";

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt in index.html`);
  return found;
}

// Der Zufall kommt nur hier von außen. Ab dann hängt alles am Startwert der Welt.
const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
const session = createSoloSession(loadContent(), { seed });
const ui = mountUi(element("ui"), session);
mountAudio(session);
// Nur in der Entwicklung: Zustand ansehen und Befehle geben, solange Fenster dafür fehlen.
if (import.meta.env.DEV) Object.assign(window, { session });
startEngine(element("game"), session, ui.input, art);
