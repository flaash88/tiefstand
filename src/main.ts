import { art } from "./art";
import { mountAudio } from "./audio";
import type { WorldShown } from "./contracts/modules";
import { createSoloSession } from "./core/soloSession";
import { loadContent } from "./engine/content";
import { withDayLength } from "./engine/dayLength";
import { createDisplay } from "./engine/display";
import { startEngine } from "./engine/engine";
import { createPainter } from "./engine/landscape/painter";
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

// Ganz am Anfang: Bis die Maler bereit sind, dauert es, und auf ihr erstes Bild wartet alles.
/** Einer reicht oft, aber nach dem Abbauen sollen mehrere Blöcke zugleich fertig werden. Ein Kern bleibt fürs Spiel frei. */
const painters = Math.min(3, Math.max(1, navigator.hardwareConcurrency - 1));
const { landscape } = art;
const painter =
  landscape &&
  createPainter(
    landscape,
    Array.from({ length: painters }, () => new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" })),
  );

const content = withDayLength(loadContent(), window.location.search);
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

const stage = element("game");
const display = createDisplay(stage);
let engine: ReturnType<typeof startEngine> | null = null;
let markShown = () => {};
const worldShown: WorldShown = new Promise((resolve) => (markShown = resolve));
const ui = mountUi(element("ui"), session, saves, display, mountAudio(session).sound, () => engine?.locate() ?? null, worldShown);
// Nur in der Entwicklung: Zustand ansehen, Befehle geben und Spielstände laden, solange Fenster dafür fehlen.
if (import.meta.env.DEV) Object.assign(window, { session, saves });

engine = startEngine(stage, { session, input: ui.input, art, painter: painter ?? null, frameDrawn: display.frameDrawn, worldShown: markShown });
