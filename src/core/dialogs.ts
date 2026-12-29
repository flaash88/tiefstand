import type {
  CommandFailure,
  DialogChoice,
  DialogChoiceId,
  DialogNode,
  DialogNodeId,
  DialogState,
  GameCommand,
  GameContent,
  GameState,
  PlayerId,
} from "../contracts";
import { allHold } from "./conditions";
import { applyEffects } from "./effects";
import { emit, updateProgress, type Step } from "./step";

type DialogCommand = Extract<GameCommand, { type: "advanceDialog" | "chooseInDialog" }>;

const nodeOf = (content: GameContent, { dialog, node }: DialogState): DialogNode | undefined =>
  content.texts.dialogs.find(({ id }) => id === dialog)?.nodes.find(({ id }) => id === node);

/** Was am aktuellen Knoten gerade zur Wahl steht. */
export function visibleChoices(content: GameContent, state: GameState, running: DialogState): readonly DialogChoice[] {
  return (nodeOf(content, running)?.choices ?? []).filter(({ when }) => allHold(state, when, running.startedBy));
}

/** Liefert den Grund, falls der Befehl nicht geht. */
export function handleDialogCommand(step: Step, player: PlayerId, command: DialogCommand): CommandFailure | null {
  const running = step.state.dialogs.find(({ dialog }) => dialog === command.dialog);
  const node = running && nodeOf(step.content, running);
  // Doppelter Tipp auf etwas, das schon weitergegangen ist: kein Fehler, nur zu spät.
  if (!running || !node || running.node !== command.node) return null;
  if (running.startedBy !== player && !node.needsAll) return "notReady";

  if (command.type === "advanceDialog") {
    if (node.choices) return "notReady";
    goTo(step, running, node.next);
    return null;
  }

  const choice = visibleChoices(step.content, step.state, running).find(({ id }) => id === command.choice);
  if (!choice) return "unknownId";
  let together: readonly PlayerId[] | undefined;
  if (node.needsAll) {
    const votes = { ...running.votes, [player]: choice.id };
    replaceDialog(step, running, { ...running, votes });
    if (!allAgree(step.state, votes, choice.id)) return null;
    together = step.state.players.map(({ id }) => id).filter((id) => votes[id] === choice.id);
  }
  // Erst weitergehen, dann die Folgen: Sie können schon das nächste Gespräch beginnen.
  goTo(step, running, choice.next);
  applyEffects(step, choice.effects, running.startedBy, together);
  return null;
}

const allAgree = (state: GameState, votes: DialogState["votes"], choice: DialogChoiceId) =>
  state.players.every(({ id, presence }) => presence === "gone" || votes[id] === choice);

function goTo(step: Step, running: DialogState, next: DialogNodeId | undefined): void {
  if (next !== undefined) {
    replaceDialog(step, running, { ...running, node: next, votes: {} });
    return;
  }
  const { dialog, startedBy } = running;
  replaceDialog(step, running, null);
  const { endedDialogs } = step.state.progress;
  if (!endedDialogs.includes(dialog)) updateProgress(step, { endedDialogs: [...endedDialogs, dialog] });
  emit(step, "dialogEnded", { player: startedBy, dialog });
}

function replaceDialog(step: Step, { dialog }: DialogState, next: DialogState | null): void {
  const dialogs = step.state.dialogs.flatMap((other) => (other.dialog === dialog ? (next ?? []) : other));
  step.state = { ...step.state, dialogs };
}

/** Zählt nicht als geführt und hat darum kein `dialogEnded` zur Folge. Man kann es wieder von vorn beginnen. */
export function breakOffDialog(step: Step, player: PlayerId): void {
  step.state = { ...step.state, dialogs: step.state.dialogs.filter(({ startedBy }) => startedBy !== player) };
}

export function withdrawVotes(step: Step, player: PlayerId): void {
  for (const running of step.state.dialogs) {
    if (running.votes[player] === undefined) continue;
    const { [player]: _, ...votes } = running.votes;
    replaceDialog(step, running, { ...running, votes });
  }
}
