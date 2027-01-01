import { BOSS_STONES } from "./art/boss/stones";
import { art } from "./art";
import { drawLimebackFish, drawLimebackFrame, FISH_FRAMES, FRAMES as LIMEBACK_FRAMES, prepareLimeback } from "./art/boss/limeback";
import { drawItem } from "./art/icons";
import { mountAudio, mountTitleMusic } from "./audio";
import type { ArtProvider } from "./contracts";
import type { MountedAudio, MountedStart, WorldShown } from "./contracts/modules";
import { createSoloSession } from "./core/soloSession";
import { loadWorld } from "./engine/content";
import { withDayLength } from "./engine/dayLength";
import { createDisplay } from "./engine/display";
import { startEngine, type Engine } from "./engine/engine";
import { brushOf, createPainter } from "./engine/landscape/painter";
import { watchPresence } from "./engine/presence";
import { listenForPractice } from "./engine/practice/practiceKeys";
import { showPracticePanel } from "./engine/practice/practicePanel";
import { createPractice, isPracticeRoom, withPracticeRoom } from "./engine/practice/practiceRoom";
import { createResume } from "./engine/resume";
import { createSaves, latestSlot, type Saves } from "./engine/saves";
import { createSaveStore } from "./engine/saveStore";
import { createMemoryStorage, isTestWorld, playTestWorld, withTestWorld } from "./engine/testWorld";
import { mountStart, mountUi } from "./ui";

/** So viel geht höchstens verloren, wenn der Browser abstürzt. Beim Verlassen des Spiels wird immer gespeichert. */
const SAVE_EVERY_MS = 10_000;
/** So oft höchstens entsteht ein neues Bild vom Hafen für den Startbildschirm. */
const PICTURE_EVERY_MS = 60_000;

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt in index.html`);
  return found;
}

// Ganz am Anfang: Bis die Maler bereit sind, dauert es, und auf ihr erstes Bild wartet alles.
/** Einer reicht oft, aber nach dem Abbauen sollen mehrere Blöcke zugleich fertig werden. Ein Kern bleibt fürs Spiel frei. */
const painters = Math.min(3, Math.max(1, navigator.hardwareConcurrency - 1));
const brush = brushOf(art);
const painter =
  brush &&
  createPainter(
    brush,
    Array.from({ length: painters }, () => new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" })),
  );

const bosses: ArtProvider["bosses"] = {
  limeback: { frames: LIMEBACK_FRAMES, prepare: prepareLimeback, draw: drawLimebackFrame, company: { frames: FISH_FRAMES, draw: drawLimebackFish }, stones: BOSS_STONES },
};

let markShown = () => {};
const worldShown: WorldShown = new Promise((resolve) => (markShown = resolve));

const { search } = window.location;
const isPractice = isPracticeRoom(search);
/** Testkarte und Übungsraum haben ihren eigenen Speicher und fangen bei jedem Öffnen neu an. Die echten Spielstände bleiben unberührt. */
const isTest = isTestWorld(search) || isPractice;
const content = withPracticeRoom(withTestWorld(withDayLength(loadWorld(), search), search), search);
const root = element("ui");
const resume = createResume(() => window.sessionStorage);
let startScreen: MountedStart | null = null;
let titleMusic: MountedAudio | null = null;
const testStorage = createMemoryStorage();
const slots = createSaves({
  content,
  storage: () => (isTest ? testStorage : window.localStorage),
  store: createSaveStore(() => window.indexedDB, isPractice ? "tiefstand-uebungsraum" : isTest ? "tiefstand-testkarte" : undefined),
  now: () => new Date(),
  reload(slot) {
    resume.remember(slot);
    window.location.reload();
  },
  begin(saves) {
    startScreen?.destroy();
    titleMusic?.destroy();
    play(saves);
  },
});
if (import.meta.env.DEV) Object.assign(window, { slots });

const resumed = resume.take();
if (isTest) {
  await playTestWorld(slots, resumed);
} else if (mountStart) {
  if (resumed === null || (await slots.play(resumed)) !== null) {
    startScreen = mountStart(root, slots);
    titleMusic = mountTitleMusic();
  }
} else {
  const slot = resumed ?? latestSlot(await slots.list()) ?? 1;
  // Ohne Startbildschirm kann niemand gefragt werden. Was sich nicht laden lässt, wird beiseitegelegt.
  if ((await slots.play(slot)) !== null) await slots.playNew(slot);
}

/** Ab hier läuft das Spiel auf dem gewählten Platz. */
function play(saves: Saves): void {
  // Sonst darf der Browser alles löschen, wenn es auf dem Gerät eng wird. Er darf auch ablehnen.
  navigator.storage?.persist?.().catch(() => {});

  // Der Zufall kommt nur hier von außen. Ab dann hängt alles am Startwert der Welt.
  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
  const practice = isPractice ? createPractice(content) : null;
  const session = createSoloSession(content, { seed, saved: practice?.start(seed) ?? saves.initial, secure: saves.secure, before: practice?.before });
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
  let engine: Engine | null = null;
  const ui = mountUi(root, session, saves, display, mountAudio(session).sound, () => engine?.locate() ?? null, worldShown, (player) => engine?.isSoaked(player) ?? false);
  // Nur in der Entwicklung: Zustand ansehen, Befehle geben und Spielstände laden, solange Fenster dafür fehlen.
  if (import.meta.env.DEV) Object.assign(window, { session, saves });

  if (practice) {
    listenForPractice(window, practice, () => root.classList.contains("desk-open"));
    showPracticePanel(root, session, practice);
  }
  engine = startEngine(stage, { session, input: ui.input, covered: () => ui.covered?.() ?? null, art: { drawLoot: drawItem, bosses, ...art }, painter: painter ?? null, frameDrawn: display.frameDrawn, isCalm: () => display.isCalm, worldShown: markShown });

  let picturedAt = -Infinity;
  session.events.on("gameSaved", async () => {
    if (performance.now() - picturedAt < PICTURE_EVERY_MS || !session.focusOf(session.localPlayer).inHarbor || session.state.water.lowering) return;
    const picture = await engine?.takePicture();
    if (!picture) return;
    picturedAt = performance.now();
    await saves.storePicture(picture);
  });
}
