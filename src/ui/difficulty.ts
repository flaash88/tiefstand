import type { Difficulty, GameHandle } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, setText } from "./dom";
import { ownPlayer } from "./views";

const LEVELS: readonly Difficulty[] = ["gentle", "normal", "harsh"];

export interface DifficultyPanel {
  readonly node: HTMLElement;
  /** Steht beim Spielstand, solange eine neue Wahl noch nicht gilt: Wer jetzt geht oder eine Datei mitnimmt, hat noch die alte. */
  readonly reminder: HTMLElement;
  /** Beim Öffnen des Menüs. */
  refresh(): void;
  destroy(): void;
}

/** Abschnitt „Schwierigkeit“ in den Einstellungen. Jeder stellt sie für sich, jederzeit. */
export function createDifficultyPanel(game: GameHandle): DifficultyPanel {
  const { title, levels, pending, pendingSave } = texts.pause.difficulty;
  /** In der Pause wartet der Befehl. Bis er wirkt, zeigt die Auswahl schon, was gilt. */
  let wanted: Difficulty | null = null;

  const choices = LEVELS.map((id) => {
    const node = button("level-choice", `${levels[id].name}. ${levels[id].does}`, el("strong", "", levels[id].name), el("span", "", levels[id].does));
    node.setAttribute("role", "radio");
    onTap(node, () => {
      if (id === (wanted ?? ownPlayer(game).fighter?.difficulty)) return;
      wanted = id;
      game.dispatch({ type: "setDifficulty", difficulty: id });
      show();
    });
    return { id, node };
  });
  const group = el("div", "level-choices", ...choices.map(({ node }) => node));
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", title);
  const note = el("p", "pending hidden", pending);
  note.setAttribute("role", "status");
  const reminder = el("p", "pending hidden");
  const node = el("div", "difficulty", el("div", "heading", el("h2", "", title), note), group);

  function show(): void {
    const { fighter } = ownPlayer(game);
    node.classList.toggle("hidden", !fighter);
    const now = wanted ?? fighter?.difficulty;
    for (const choice of choices) choice.node.setAttribute("aria-checked", String(choice.id === now));
    const next = game.paused && fighter && wanted !== fighter.difficulty ? wanted : null;
    for (const line of [note, reminder]) line.classList.toggle("hidden", next === null);
    if (next && fighter) setText(reminder, `„${levels[next].name}“ ${pendingSave} „${levels[fighter.difficulty].name}“.`);
  }
  const settle = () => {
    wanted = null;
    show();
  };
  show();
  const stopListening = [
    game.events.on("difficultyChanged", ({ player, difficulty }) => {
      // Wer zweimal umstellt, hat zwei Befehle unterwegs. Erst der letzte zählt.
      if (player === game.localPlayer && difficulty === wanted) settle();
    }),
    game.events.on("commandRejected", ({ player, command }) => {
      if (player === game.localPlayer && command.type === "setDifficulty") settle();
    }),
  ];
  return {
    node,
    reminder,
    refresh: show,
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
