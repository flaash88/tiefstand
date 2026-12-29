import { TICKS_PER_SECOND, type DialogId, type Effect, type PlayerId, type QuestId, type RadioMessageId } from "../contracts";
import { useUp } from "./bundles";
import { addItems, hasItems } from "./inventory";
import { emit, findPlayer, updatePlayer, updateProgress, type Step } from "./step";

/**
 * Führt Folgen der Reihe nach aus. `actor` ist der auslösende Spieler, null, wenn es keinen gibt.
 * `together`: Wer gemeinsam entschieden hat, sonst nur er.
 */
export function applyEffects(step: Step, effects: readonly Effect[] | undefined, actor: PlayerId | null, together: readonly PlayerId[] = actor === null ? [] : [actor]): void {
  for (const effect of effects ?? []) applyEffect(step, effect, actor, together);
}

function applyEffect(step: Step, effect: Effect, actor: PlayerId | null, together: readonly PlayerId[]): void {
  switch (effect.do) {
    case "decide": {
      const { decision, option } = effect;
      const { decisions, memories = [] } = step.state.progress;
      if (decisions[decision] !== undefined) return;
      const { clock, water } = step.state;
      const position = actor === null ? null : (findPlayer(step.state, actor)?.position ?? null);
      const memory = { decision, option, day: clock.day, surfaceY: water.surfaceY, position, players: together };
      updateProgress(step, { decisions: { ...decisions, [decision]: option }, memories: [...memories, memory] });
      emit(step, "decisionMade", { decision, option });
      return;
    }
    case "giveItems": {
      const { item, count } = effect;
      for (const { id, inventory } of step.state.players) {
        if (actor !== null && id !== actor) continue;
        updatePlayer(step, id, { inventory: addItems(inventory, { item, count }) });
        emit(step, "itemCollected", { player: id, item, count, source: "gift" });
      }
      return;
    }
    case "takeItems": {
      const owner = actor ?? step.state.players.find((player) => player.presence !== "gone" && hasItems(player.inventory, effect))?.id;
      const player = owner === undefined ? undefined : findPlayer(step.state, owner);
      const paid = player && useUp(player, [effect]);
      if (player && paid) updatePlayer(step, player.id, paid);
      return;
    }
    case "startQuest":
      startQuest(step, effect.quest);
      return;
    case "startDialog":
      startDialog(step, effect.dialog, actor);
      return;
    case "sendMessage":
      sendMessage(step, effect.message);
  }
}

export function startQuest(step: Step, id: QuestId): void {
  const first = step.content.quests.find((quest) => quest.id === id)?.steps[0];
  const { quests } = step.state.progress;
  if (!first || quests.some(({ quest }) => quest === id)) return;
  updateProgress(step, { quests: [...quests, { quest: id, status: "active", step: first.id }] });
  emit(step, "questStarted", { quest: id });
}

/** Ohne auslösenden Spieler führt es der erste, der da ist und Zeit hat. Findet sich keiner, beginnt es nicht. */
export function startDialog(step: Step, id: DialogId, actor: PlayerId | null): boolean {
  const { dialogs, players, progress } = step.state;
  const def = step.content.texts.dialogs.find((dialog) => dialog.id === id);
  const [first] = def?.nodes ?? [];
  if (!def || !first || dialogs.some(({ dialog }) => dialog === id)) return false;
  if (!def.repeats && progress.endedDialogs.includes(id)) return false;

  const starter = players.find(
    (player) =>
      (actor === null || player.id === actor) &&
      player.presence === "here" &&
      !dialogs.some(({ startedBy }) => startedBy === player.id),
  );
  if (!starter) return false;
  step.state = { ...step.state, dialogs: [...dialogs, { dialog: id, node: first.id, startedBy: starter.id, votes: {} }] };
  emit(step, "dialogStarted", { player: starter.id, dialog: id });
  return true;
}

export function sendMessage(step: Step, id: RadioMessageId): boolean {
  const { receivedMessages, pendingMessages } = step.state.progress;
  const def = step.content.texts.messages.find((message) => message.id === id);
  if (!def) return false;
  const known = receivedMessages.includes(id) || pendingMessages.some(({ message }) => message === id);
  if (known && !def.repeats) return false;
  const atTick = step.state.tick + Math.round(def.delaySeconds * TICKS_PER_SECOND);
  updateProgress(step, { pendingMessages: [...pendingMessages, { message: id, atTick }] });
  return true;
}
