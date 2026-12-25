import { art } from "./art";
import { mountAudio } from "./audio";
import { createSoloSession } from "./core/soloSession";
import { loadContent } from "./engine/content";
import { startEngine } from "./engine/engine";
import { watchPresence } from "./engine/presence";
import { createSaves } from "./engine/saves";
import { mountUi } from "./ui";

/** So viel geht höchstens verloren, wenn der Browser abstürzt. Beim Verlassen des Spiels wird immer gespeichert. */
const SAVE_EVERY_MS = 10_000;

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt in index.html`);
  return found;
}

const content = loadContent();
const saves = createSaves({
  content,
  storage: () => window.localStorage,
  now: () => new Date(),
  reload: () => window.location.reload(),
});
// Der Zufall kommt nur hier von außen. Ab dann hängt alles am Startwert der Welt.
const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
const session = createSoloSession(content, { seed, saved: saves.initial });
saves.attach(session);

let isPresent = watchPresence(window, (present) => {
  isPresent = present;
  if (present && saves.catchUp()) return;
  session.setSuspended(!present);
  if (!present) saves.save();
});
session.setSuspended(!isPresent);
// Wechselt man von einem Reiter zum anderen, kann dessen letzter Stand einen Moment später ankommen als der Fokus.
window.addEventListener("storage", () => isPresent && saves.catchUp());
window.setInterval(saves.save, SAVE_EVERY_MS);

const ui = mountUi(element("ui"), session, saves);
mountAudio(session);
// Nur in der Entwicklung: Zustand ansehen, Befehle geben und Spielstände laden, solange Fenster dafür fehlen.
if (import.meta.env.DEV) Object.assign(window, { session, saves });
startEngine(element("game"), session, ui.input, art);
