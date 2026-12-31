import type { GameContent, GameState, IncomingArt, IncomingFlight, IncomingPlace, ViewRect } from "../../contracts";
import { spitFrom } from "../../core/hunting";
import { SPIT_GRAVITY } from "../../core/spit";
import type { World } from "../../core/world";

/** Was fliegt, und wer gerade zum Spucken ausholt. */
export function* flightsOf(content: GameContent, state: GameState, world: World): Generator<{ readonly id: string; readonly flight: IncomingFlight }> {
  for (const { id, kind, position: at, velocity } of state.projectiles ?? []) if (kind === "spit") yield { id, flight: { at, velocity, gravity: SPIT_GRAVITY } };
  for (const actor of state.actors ?? []) {
    if (actor.kind !== "stranded" || actor.action.phase !== "announce") continue;
    const def = content.species?.find(({ id }) => id === actor.species);
    const target = state.players.find(({ id }) => id === actor.action.target);
    if (def?.behavior !== "cling" || !target) continue;
    const { position: at, velocity } = spitFrom(content, world, actor, def, target);
    yield { id: actor.id, flight: { at, velocity, gravity: SPIT_GRAVITY } };
  }
}

/**
 * Wo das Zeichen steht. `cover`: Felder unter einem offenen Fenster der Oberfläche, es steht immer an einer Seite. Was dahinter
 * fliegt, sieht man so wenig wie das, was draußen ist, darum steht das Zeichen dann an der Kante des Fensters.
 */
export function signFor(art: IncomingArt, flight: IncomingFlight, view: ViewRect, cover: ViewRect | null): IncomingPlace | null {
  if (cover) {
    const isRight = cover.x + cover.width / 2 > view.x + view.width / 2;
    const edge = isRight ? cover.x : cover.x + cover.width;
    const open = isRight ? { ...view, width: edge - view.x } : { ...view, x: edge, width: view.x + view.width - edge };
    const place = art.place(flight, open);
    if (place?.quarter === (isRight ? 2 : 0) && place.y >= cover.y && place.y <= cover.y + cover.height) return place;
  }
  return art.place(flight, view);
}
