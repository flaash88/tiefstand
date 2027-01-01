import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type GameEventMap, type StrandedState } from "../../contracts";
import { createSoloSession } from "../../core/soloSession";
import { strandedOf } from "../../core/stranded";
import { loadWorld } from "../content";
import { createPractice, ROOM, withPracticeRoom } from "./practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");
const mixed = ROOM.bouts.findIndex(({ id }) => id === "all");

/** Ein schwerer Zug mit den echten Zahlen des Spiels an einem Tier, das 2,7 Felder vor der Figur am Boden sitzt. */
function pullOnce(species: string, wetSeconds: number) {
  const practice = createPractice(content);
  const start = practice.start(1);
  let isPlaced = false;
  const session = createSoloSession(content, {
    seed: 1,
    saved: start,
    before: (state) => {
      const next = practice.before(state);
      const [player] = next.players;
      const actor = (next.actors ?? []).find((one): one is StrandedState => one.kind === "stranded" && one.species === species);
      if (isPlaced || !player || !actor) return next;
      isPlaced = true;
      const { x, y } = player.position;
      return { ...next, actors: [{ ...actor, position: { x: x + 2.7, y }, facing: "left", wetSeconds, pauseSeconds: 9 }] };
    },
  });
  practice.choose(mixed);
  const hits: GameEventMap["strandedHit"][] = [];
  session.events.on("strandedHit", (hit) => hits.push(hit));
  const spent = { pulled: 0, free: 0 };
  let from = NaN;
  let left = NaN;
  for (let tick = 0; tick < 240; tick++) {
    const player = session.state.players[0];
    const [actor] = strandedOf(session.state);
    if (!player?.fighter || !actor) throw new Error("Figur oder Tier fehlt");
    const { action } = player.fighter;
    left = actor.position.x - player.position.x;
    const isLying = actor.action.phase === "down";
    if (hits.length === 0) from = left;
    else if (isLying && !actor.pull) {
      spent.pulled += STEP_SECONDS;
      if (!action) spent.free += STEP_SECONDS;
    } else if (!isLying) break;
    const holds = hits.length === 0 && (!action || (action.kind === "attack" && action.phase === "windup"));
    session.step({ ...IDLE_INPUT, aim: { x: actor.position.x, y: actor.position.y - 0.35 }, mine: tick > 2 && holds });
  }
  return { hits, spent, from, left };
}

describe("Der schwere Bootshaken im Übungsraum", () => {
  const species = (content.species ?? []).map(({ id }) => id);

  it.each(species.flatMap((id) => [[id, "trocken", 0], [id, "nass", 15]] as const))("holt %s %s heran, danach liegt es rund eine Sekunde offen", (id, _, wetSeconds) => {
    const { hits, spent, from, left } = pullOnce(id, wetSeconds);
    expect(hits).toMatchObject([{ tug: "pulled" }]);
    expect(hits[0]?.damage === 0).toBe(wetSeconds > 0);
    expect(from).toBeGreaterThan(1.9);
    expect(left).toBeCloseTo(1.2, 1);
    // Ab dem Ende des Zugs, und so lange davon hat die Figur die Hände frei.
    expect(spent.pulled).toBeGreaterThan(0.9);
    expect(spent.pulled).toBeLessThan(1.3);
    expect(spent.free).toBeGreaterThan(0.9);
  });
});
