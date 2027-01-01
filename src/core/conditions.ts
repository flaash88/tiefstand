import type { Condition, GameState, PlayerId } from "../contracts";
import { hasItems } from "./inventory";

/** Gilt die Bedingung gerade? `actor` ist der auslösende Spieler, null, wenn es keinen gibt. */
export function conditionHolds(state: GameState, condition: Condition, actor: PlayerId | null): boolean {
  const { progress, players } = state;
  switch (condition.is) {
    case "decided": {
      const option = progress.decisions[condition.decision];
      return option !== undefined && (condition.option === undefined || condition.option === option);
    }
    case "quest":
      return progress.quests.some(({ quest, status }) => quest === condition.quest && status === condition.status);
    case "sluiceRepaired":
      return progress.repairedSluices.includes(condition.sluice);
    case "sluiceOpened":
      return progress.openedSluices.includes(condition.sluice);
    case "basin":
      return state.water.basins?.some(({ wheel, stands }) => wheel === condition.wheel && stands === condition.stands) ?? false;
    case "collected":
      return progress.collectedPickups.includes(condition.pickup);
    case "stationBuilt":
      return (progress.stations?.includes(condition.station) ?? false) || (state.placed ?? []).some((thing) => thing.kind === "station" && thing.station === condition.station);
    case "voiceFound":
      return progress.foundVoices.includes(condition.voice);
    case "messageReceived":
      return progress.receivedMessages.includes(condition.message);
    case "dialogEnded":
      return progress.endedDialogs.includes(condition.dialog);
    case "bossLost": {
      const { boss: id, times, section = 0 } = condition;
      return state.bosses?.some((boss) => boss.boss === id && boss.losses >= times && boss.section >= section) ?? false;
    }
    case "bossSettled":
      return state.bosses?.some(({ boss, mode }) => boss === condition.boss && mode === "settled") ?? false;
    case "hasItems":
      return players.some(
        ({ id, presence, inventory }) =>
          (actor === null ? presence !== "gone" : id === actor) && hasItems(inventory, condition),
      );
    case "playersAtLeast":
      return players.filter(({ presence }) => presence !== "gone").length >= condition.count;
    case "not":
      return !conditionHolds(state, condition.condition, actor);
    case "any":
      return condition.conditions.some((option) => conditionHolds(state, option, actor));
  }
}

export const allHold = (state: GameState, conditions: readonly Condition[] | undefined, actor: PlayerId | null) =>
  (conditions ?? []).every((condition) => conditionHolds(state, condition, actor));
