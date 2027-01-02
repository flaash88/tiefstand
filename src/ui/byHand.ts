import type { GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { el, setText } from "./dom";
import { createSwitch } from "./switch";
import { ownPlayer } from "./views";

/** Zeile „Selbst schmieden“ in den Einstellungen. Die Wahl gehört zur Figur. Ohne Handwerk im Spiel gibt es sie nicht. */
export function createByHandPanel(game: GameHandle): { readonly node: HTMLElement; refresh(): void } {
  const { title, off, pending } = texts.pause.byHand;
  /** In der Pause wartet der Befehl. Bis er wirkt, zeigt der Schalter schon, was gilt. */
  let wanted: boolean | null = null;
  const real = () => !(ownPlayer(game).skill?.byButton ?? false);
  const isOn = () => wanted ?? real();
  const note = el("p", "pending");
  const { node: toggle, show } = createSwitch(title, isOn, (next) => {
    wanted = next;
    game.dispatch({ type: "craftByButton", isOn: !next });
    refresh();
    // Unter dem Schalter steht jetzt ein Satz mehr.
    note.scrollIntoView({ block: "nearest" });
  });
  const node = el("div", "by-hand", el("div", "shake", el("h2", "", title), toggle), note);
  function refresh(): void {
    if (wanted === real()) wanted = null;
    node.classList.toggle("hidden", game.content.tuning.handiwork === undefined);
    setText(note, [isOn() ? "" : off, wanted === null ? "" : pending].filter(Boolean).join(" "));
    note.classList.toggle("hidden", note.textContent === "");
    show();
  }
  refresh();
  return { node, refresh };
}
