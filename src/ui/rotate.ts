import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { el } from "./dom";

/** Nur Geräte, die man in der Hand dreht. Ein schmales Fenster am Computer bleibt spielbar. */
const UPRIGHT = "(orientation: portrait) and (pointer: coarse)";

export interface RotateHint {
  readonly node: HTMLElement;
  /** Liegt der Hinweis gerade über dem Spiel? */
  isCovering(): boolean;
  destroy(): void;
}

/** Verdeckt das Spiel im Hochformat und hält es allein solange an, damit niemand ungesehen ertrinkt. */
export function createRotateHint(game: GameHandle, onCover: () => void): RotateHint {
  const node = el(
    "div",
    "rotate",
    el("div", "phone"),
    el("strong", "", texts.rotate.title),
    el("p", "", texts.rotate.text),
    el("small", "", texts.rotate.hint),
  );
  const upright = window.matchMedia(UPRIGHT);
  /** Fremde Pausen, zum Beispiel beim App-Wechsel, bleiben unangetastet. */
  let isOwnPause = false;

  const check = () => {
    node.classList.toggle("hidden", !upright.matches);
    if (upright.matches) {
      onCover();
      if (game.paused || game.mode !== "solo") return;
      isOwnPause = true;
      game.setPaused(true);
    } else if (isOwnPause) {
      isOwnPause = false;
      game.setPaused(false);
    }
  };
  // Beendet jemand anderes die Pause, während das Handy noch hochkant ist, halten wir wieder an.
  // Erst danach, damit alle Zuhörer die beiden Ereignisse in der richtigen Reihenfolge bekommen.
  const stopListening = game.events.on("gameResumed", () => queueMicrotask(check));

  upright.addEventListener("change", check);
  check();

  return {
    node,
    isCovering: () => upright.matches,
    destroy() {
      upright.removeEventListener("change", check);
      stopListening();
      if (isOwnPause) game.setPaused(false);
    },
  };
}
