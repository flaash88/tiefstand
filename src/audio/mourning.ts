import type { GameContent, GameState } from "../contracts";
import { bossObjects, setupOf } from "../core/bossState";

/** Von dann bis zum nächsten Morgen ist es stiller, in Spielminuten. */
const FROM = 17 * 60;
const UNTIL = 5 * 60;

/** Fehlt an diesem Abend jemand im Riff? Dann spielt nirgends Musik, und auch der Hafen hält sich zurück. Erklärt wird das nicht. */
export function isMourning(content: GameContent, { clock, progress }: Pick<GameState, "clock" | "progress">): boolean {
  const ends = bossObjects(content).flatMap(({ id }) => setupOf(content, id)?.def.fates ?? []);
  return (progress.memories ?? []).some(
    ({ decision, option, day }) =>
      ends.some((fates) => fates.decision === decision && fates.slay.option === option) &&
      ((clock.day === day && clock.minuteOfDay >= FROM) || (clock.day === day + 1 && clock.minuteOfDay < UNTIL)),
  );
}
