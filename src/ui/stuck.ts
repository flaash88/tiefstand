import type { GameHandle, PlayerState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, setText } from "./dom";
import { ownPlayer } from "./views";

/** `soon`: Es ging eben erst, oder die Figur hat gerade zu tun. */
export type StuckRefusal = "hunted" | "talking" | "soon";

/** Warum „Ich stecke fest“ gerade nicht geht, mit denselben Regeln wie `unstick` in src/core. */
export function whyNotBack({ talk, unstickSeconds, fighter, blackout }: PlayerState, isThreatened: boolean): StuckRefusal | null {
  if (isThreatened) return "hunted";
  if (talk) return "talking";
  return unstickSeconds || fighter?.action || blackout ? "soon" : null;
}

const refusalNow = (game: GameHandle) => whyNotBack(ownPlayer(game), game.focusOf(game.localPlayer).isThreatened ?? false);

/** Was über der Figur steht, wenn der Kern ablehnt. */
export const stuckAnswer = (game: GameHandle): string => texts.stuck.refused[refusalNow(game) ?? "soon"];

export interface StuckButton {
  readonly node: HTMLElement;
  readonly button: HTMLButtonElement;
  /** Beim Öffnen des Menüs. Solange es offen ist, steht die Welt still und nichts daran ändert sich. */
  refresh(): void;
}

/** Klein unter den Bereichen im Pausenmenü. Geht es gerade nicht, steht der Grund darunter. */
export function createStuckButton(game: GameHandle, close: () => void): StuckButton {
  const { label, how } = texts.stuck;
  const knob = button("stuck-button", label, label);
  const line = el("p", "", how);
  line.id = "stuck-how";
  knob.setAttribute("aria-describedby", line.id);
  onTap(knob, () => {
    // Erst schließen: Während der Pause wartet jeder Befehl.
    close();
    game.dispatch({ type: "unstick" });
  });

  return {
    node: el("div", "stuck", knob, line),
    button: knob,
    refresh() {
      const refusal = refusalNow(game);
      // Im Koop läuft die Welt weiter. Dort sagt es der Kern, sobald man drückt.
      knob.disabled = refusal !== null && game.mode === "solo";
      setText(line, knob.disabled && refusal ? texts.stuck.refused[refusal] : how);
    },
  };
}
