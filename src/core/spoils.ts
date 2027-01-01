import type { BossId, BossLesson, BossSpoils, CommandFailure, DecisionOptionId, GameCommand, GameContent, GameState, PlayerState, RecipeDef } from "../contracts";
import { find } from "./carrying";
import { bossObjects, findBoss } from "./bossState";
import { isLoot } from "./crafting";
import { isInHarbor } from "./objects";
import { emit, updatePlayer, updateProgress, type Step } from "./step";
import { pay } from "./storage";

/** Aus dem, was ein Boss lehrt, werden Rezepte für die Werkbank. */
export function spoilsRecipes(spoils: readonly BossSpoils[]): readonly RecipeDef[] {
  return spoils.flatMap(({ boss, outcomes, memento }) => [
    ...outcomes.map(({ option, device: { id, station, cost } }) => ({ id, station, cost, result: { item: id, count: 1 }, lesson: { boss, option } })),
    { id: memento.id, station: memento.station, cost: memento.cost, result: { item: memento.id, count: 1 }, lesson: { boss } },
  ]);
}

/** Wie es mit ihm ausging. `null`: noch gar nicht, auch nicht auf dem Heimweg. */
function outcomeOf(content: GameContent, state: GameState, boss: BossId): DecisionOptionId | null {
  const object = bossObjects(content).find((candidate) => candidate.boss === boss);
  const decision = content.bosses?.find(({ id }) => id === boss)?.fates.decision;
  const isOver = object !== undefined && findBoss(state, object.id)?.mode === "settled";
  return (isOver && decision !== undefined && state.progress.decisions[decision]) || null;
}

/** Kann die Gruppe das schon? Erlebt oder später am Hafen nachgelernt. */
export function isLearned(content: GameContent, state: GameState, { boss, option }: BossLesson): boolean {
  const own = outcomeOf(content, state, boss);
  if (own !== null && (option === undefined || own === option)) return true;
  return (state.progress.lessons ?? []).some((lesson) => lesson.boss === boss && (option === undefined || lesson.option === option));
}

/** Darf man dieses Rezept schon sehen und bauen? */
export const isKnownRecipe = (content: GameContent, state: GameState, { id, lesson, learnedBy }: Pick<RecipeDef, "id" | "lesson" | "learnedBy">): boolean =>
  (lesson === undefined || isLearned(content, state, lesson)) && (learnedBy === undefined || (state.progress.learned ?? []).includes(id));

/** Ist seit der Schleuse, die seine Arena trockengelegt hat, noch eine aufgegangen? Erst dann lässt sich der andere Weg nachlernen. */
function isNextSluiceOpen({ map }: GameContent, { progress }: GameState, boss: BossId): boolean {
  const arena = map.objects.find((object) => object.kind === "boss" && object.boss === boss);
  const deeper = map.objects.filter((object) => object.kind === "sluice" && progress.openedSluices.includes(object.id) && arena !== undefined && object.lowersToY > arena.y);
  return deeper.length > 1;
}

/** Was die Gruppe am Hafen gerade nachlernen könnte. */
export function openLessons(content: GameContent, state: GameState): readonly Required<BossLesson>[] {
  return (content.spoils ?? []).flatMap(({ boss, outcomes, laterTrade }) =>
    laterTrade.afterNextSluice && !isNextSluiceOpen(content, state, boss)
      ? []
      : outcomes.map(({ option }) => ({ boss, option })).filter((lesson) => !isLearned(content, state, lesson)),
  );
}

export function learnLesson(step: Step, player: PlayerState, { boss, option, loot }: Extract<GameCommand, { type: "learnLesson" }>): CommandFailure | null {
  const { content, state } = step;
  const spoils = content.spoils?.find((candidate) => candidate.boss === boss);
  if (!spoils?.outcomes.some((outcome) => outcome.option === option) || !isLoot(content, loot)) return "unknownId";
  if (isLearned(content, state, { boss, option })) return "alreadyDone";
  if (!openLessons(content, state).some((lesson) => lesson.boss === boss && lesson.option === option)) return "notReady";
  if (!isInHarbor(content, state, player)) return "wrongPlace";
  if (!pay(step, player.id, [{ item: loot, count: spoils.laterTrade.anyLoot }])) return "missingItems";
  updateProgress(step, { lessons: [...(state.progress.lessons ?? []), { boss, option }] });
  emit(step, "lessonLearned", { player: player.id, boss, option });
  return null;
}

/** Jeder bekommt zu allem, was nachgelernt ist, sein eigenes Stück, auch wer erst später dazukommt. */
export function handOutPieces(step: Step): void {
  for (const { boss, option } of step.state.progress.lessons ?? []) {
    const piece = step.content.spoils?.find((candidate) => candidate.boss === boss)?.outcomes.find((outcome) => outcome.option === option)?.piece;
    const mark = `lesson:${boss}:${option}`;
    for (const { id, presence, finds = [] } of step.state.players) {
      if (!piece || presence === "gone" || finds.includes(mark)) continue;
      updatePlayer(step, id, { finds: [...finds, mark] });
      find(step, id, piece, { source: "gift" });
    }
  }
}
