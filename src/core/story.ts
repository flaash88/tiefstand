import type { Cue, GameContent, GameEvent, PlayerId, QuestDef, QuestState, Trigger } from "../contracts";
import { allHold } from "./conditions";
import { applyEffects, sendMessage, startDialog, startQuest } from "./effects";
import { emit, updateProgress, type Step } from "./step";

interface Moment {
  readonly trigger: Trigger;
  readonly actor: PlayerId | null;
}

/**
 * Lässt Quests, Dialoge und Funksprüche auf alles reagieren, was in diesem Schritt passiert ist.
 * Folgen lösen neue Ereignisse aus, die gleich mitverarbeitet werden.
 */
export function advanceStory(step: Step): void {
  if (step.state.tick === 0) react(step, { trigger: { on: "gameStart" }, actor: null });
  deliverMessages(step);

  let next = 0;
  do {
    for (let event = step.events[next]; event; event = step.events[next]) {
      next++;
      const moment = momentOf(event, step.content);
      if (moment) react(step, moment);
    }
    // Was an keinem Ereignis hängt, reagiert auf den Stand danach. Alles darin geschieht höchstens einmal, also endet das.
  } while (react(step, null) || next < step.events.length);
}

function momentOf({ name, payload }: GameEvent, { species = [] }: GameContent): Moment | null {
  switch (name) {
    case "hourStruck":
      return { trigger: { on: "hour", hour: payload.hour }, actor: null };
    // Was erst am Boden lag, ist beim Aufheben gefunden.
    case "itemCollected":
    case "dropCollected":
      return { trigger: { on: "itemCollected", item: payload.item }, actor: payload.player };
    case "itemCrafted":
      return { trigger: { on: name, recipe: payload.recipe }, actor: payload.player };
    case "objectUsed":
      return { trigger: { on: name, object: payload.object }, actor: payload.player };
    case "radioTuned":
      return { trigger: { on: name, radio: payload.radio, frequency: payload.frequency }, actor: payload.player };
    case "sluiceRepaired":
      return { trigger: { on: name, sluice: payload.sluice }, actor: payload.player };
    case "waterLoweringStarted":
    case "waterLoweringFinished":
      return { trigger: { on: name, sluice: payload.sluice }, actor: null };
    case "voiceFound":
      return { trigger: { on: name, voice: payload.voice }, actor: payload.player };
    case "strandedSettled":
      return { trigger: { on: name, behavior: species.find(({ id }) => id === payload.species)?.behavior, outcome: payload.outcome }, actor: null };
    case "radioMessageReceived":
      return { trigger: { on: "messageReceived", message: payload.message }, actor: null };
    case "dialogEnded":
      return { trigger: { on: name, dialog: payload.dialog }, actor: payload.player };
    default:
      return null;
  }
}

const isSame = (a: Trigger, b: Trigger) => {
  const other: Readonly<Record<string, unknown>> = b;
  return Object.entries(a).every(([key, value]) => other[key] === value);
};

/** `moment` null heißt: Nur ansehen, was allein an Bedingungen hängt. Meldet, ob etwas geschehen ist. */
function react(step: Step, moment: Moment | null): boolean {
  const actor = moment?.actor ?? null;
  const fires = (cue: Cue | undefined) => {
    if (!cue) return false;
    const onTime = cue.on ? moment !== null && isSame(cue.on, moment.trigger) : moment === null;
    return onTime && allHold(step.state, cue.when, actor);
  };
  let changed = false;

  for (const def of step.content.quests) {
    const running = step.state.progress.quests.find(({ quest }) => quest === def.id);
    if (!running) {
      if (!fires(def.start)) continue;
      startQuest(step, def.id);
      changed = true;
      continue;
    }
    if (running.status !== "active") continue;
    // Je Ereignis höchstens ein Schritt. Wer im letzten Moment fertig wird, hat es geschafft.
    const current = def.steps.find(({ id }) => id === running.step);
    if (current && fires(current.done)) {
      finishStep(step, def, current.id, actor);
      changed = true;
    } else if (fires(def.missed?.cue)) {
      endQuest(step, def, "missed", actor);
      changed = true;
    }
  }

  const { texts } = step.content;
  for (const dialog of texts.dialogs) {
    // Ohne Ereignis gäbe es bei Wiederholbarem kein Ende.
    if (!moment && step.state.progress.endedDialogs.includes(dialog.id)) continue;
    if (fires(dialog.start) && startDialog(step, dialog.id, actor)) changed = true;
  }
  for (const message of texts.messages) {
    if (!moment && isKnown(step, message.id)) continue;
    if (fires(message.start) && sendMessage(step, message.id)) changed = true;
  }
  return changed;
}

const isKnown = ({ state: { progress } }: Step, id: string) =>
  progress.receivedMessages.includes(id) || progress.pendingMessages.some(({ message }) => message === id);

function finishStep(step: Step, def: QuestDef, id: string, actor: PlayerId | null): void {
  const next = def.steps[def.steps.findIndex((other) => other.id === id) + 1];
  if (next) setQuest(step, { quest: def.id, status: "active", step: next.id });
  emit(step, "questStepDone", { quest: def.id, step: id });
  applyEffects(step, def.steps.find((other) => other.id === id)?.effects, actor);
  if (!next) endQuest(step, def, "done", actor);
}

function endQuest(step: Step, def: QuestDef, status: "done" | "missed", actor: PlayerId | null): void {
  setQuest(step, { quest: def.id, status, step: null });
  emit(step, "questEnded", { quest: def.id, status });
  applyEffects(step, status === "done" ? def.onDone : def.missed?.effects, actor);
}

function setQuest(step: Step, next: QuestState): void {
  updateProgress(step, { quests: step.state.progress.quests.map((quest) => (quest.quest === next.quest ? next : quest)) });
}

function deliverMessages(step: Step): void {
  const { pendingMessages, receivedMessages } = step.state.progress;
  const due = pendingMessages.filter(({ atTick }) => atTick <= step.state.tick).toSorted((a, b) => a.atTick - b.atTick);
  if (due.length === 0) return;
  updateProgress(step, {
    pendingMessages: pendingMessages.filter((pending) => !due.includes(pending)),
    receivedMessages: [...new Set([...receivedMessages, ...due.map(({ message }) => message)])],
  });
  for (const { message } of due) emit(step, "radioMessageReceived", { message });
}
