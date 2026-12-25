import { art } from "./art";
import { mountAudio } from "./audio";
import { createGame } from "./core/game";
import { loadContent } from "./engine/content";
import { startEngine } from "./engine/engine";
import { mountUi } from "./ui";

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt in index.html`);
  return found;
}

const game = createGame(loadContent());
const ui = mountUi(element("ui"), game);
mountAudio(game);
startEngine(element("game"), game, ui.input, art);
