import type { BossId, Facing, GameContent, GameState, ObjectId, Vec2 } from "../contracts";
import { bossObjects, findBoss, homeOf } from "./bossState";
import type { World } from "./world";

/** Ein Boss, solange das Meer noch da ist. Nichts davon steht im Spielstand, es folgt allein aus der Uhr. */
export interface PeacefulBoss {
  readonly id: ObjectId;
  readonly boss: BossId;
  readonly position: Vec2;
  readonly facing: Facing;
  /** `asleep`: ein Hügel, der atmet. `graze`: morgens und abends auf den Beinen, frisst. `wander`: nachts unterwegs zum nächsten Platz. */
  readonly pose: "asleep" | "graze" | "wander";
}

const HOUR = 60;
/** Nachts zieht er um. Wer am Morgen kommt, findet den Hügel woanders. */
const WANDERS = { from: 1 * HOUR, to: 4 * HOUR };
const GRAZES = [
  { from: 6 * HOUR, to: 9 * HOUR },
  { from: 17 * HOUR, to: 20 * HOUR },
];

const isWithin = (minute: number, { from, to }: { readonly from: number; readonly to: number }) => minute >= from && minute < to;

export function peacefulBosses(content: GameContent, state: GameState, world: Pick<World, "isWet">): readonly PeacefulBoss[] {
  const { day, minuteOfDay } = state.clock;
  return bossObjects(content).flatMap((object) => {
    if (findBoss(state, object.id) || !world.isWet(object.x, object.y)) return [];
    const places = object.grazing?.length ? object.grazing.map(({ x, y }): Vec2 => ({ x: x + 0.5, y: y + 1 })) : [homeOf(object)];
    const placeOn = (when: number) => places[(((when - 1) % places.length) + places.length) % places.length] ?? homeOf(object);
    const [yesterday, today] = [placeOn(day - 1), placeOn(day)];
    const share = Math.min(1, Math.max(0, (minuteOfDay - WANDERS.from) / (WANDERS.to - WANDERS.from)));
    const position = { x: yesterday.x + (today.x - yesterday.x) * share, y: yesterday.y + (today.y - yesterday.y) * share };
    const isWandering = isWithin(minuteOfDay, WANDERS) && yesterday.x !== today.x;
    const pose = isWandering ? "wander" : GRAZES.some((hours) => isWithin(minuteOfDay, hours)) ? "graze" : "asleep";
    return [{ id: object.id, boss: object.boss, position, facing: today.x < yesterday.x ? "left" : "right", pose }];
  });
}
