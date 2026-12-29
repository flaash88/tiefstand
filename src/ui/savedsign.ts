import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, replay } from "./dom";
import { drawBottle } from "./pixels";

/** Gespeichert wird alle paar Sekunden. So oft will niemand daran erinnert werden. */
export const CALM_MS = 60_000;

/** Nach einem Ereignis, das man nicht verlieren will, kommt das Zeichen sofort, sonst höchstens einmal in der Minute. */
export const isSignDue = (sinceLast: number, isPrecious: boolean) => isPrecious || sinceLast >= CALM_MS;

/** Kleine Flaschenpost am Rand, die kurz auftaucht, wenn das Spiel gespeichert hat. */
export function createSavedSign(game: GameHandle): { readonly node: HTMLElement; destroy(): void } {
  /** Beim ersten Mal steht dabei, was die Flasche heißt. Danach kennt man sie. */
  const label = el("span", "", texts.saves.saved);
  const node = el("div", "saved-sign", pixelArt(drawBottle(), 2), label);
  let shownAt = -Infinity;
  let isPrecious = false;
  const precious = () => (isPrecious = true);
  const { events } = game;
  function show(): void {
    const now = performance.now();
    if (!isSignDue(now - shownAt, isPrecious)) return;
    if (shownAt > -Infinity) label.remove();
    shownAt = now;
    isPrecious = false;
    replay(node, "shown");
  }
  const stopListening = [
    // Öffnet sich eine Schleuse, speichert das Spiel noch, bevor das Ereignis hier ankommt. Darum erst danach nachsehen.
    events.on("gameSaved", () => queueMicrotask(show)),
    events.on("sluiceOpened", precious),
    events.on("questStepDone", precious),
    events.on("decisionMade", precious),
    // Klappt es wieder, soll man das gleich sehen.
    events.on("saveFailed", precious),
  ];
  return {
    node,
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
