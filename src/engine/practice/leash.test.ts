import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS } from "../../contracts";
import { createSoloSession } from "../../core/soloSession";
import { strandedOf } from "../../core/stranded";
import { loadWorld } from "../content";
import { createPractice, ROOM, withPracticeRoom } from "./practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");

/** Schwerer Harpunenschuss auf den Seestern an der Decke, mit den echten Zahlen. Liefert seine Höhe ab dem Treffer. */
function shootStar() {
  const practice = createPractice(content);
  const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: (state) => practice.before(state) });
  practice.choose(ROOM.bouts.findIndex(({ id }) => id === "star"));
  session.dispatch({ type: "takeInHand", hand: "ranged" });
  let hits = 0;
  session.events.on("strandedHit", () => hits++);
  const course: { readonly y: number; readonly isLying: boolean }[] = [];
  for (let tick = 0; tick < 600; tick++) {
    const player = session.state.players[0];
    const [actor] = strandedOf(session.state);
    if (!player?.fighter || !actor) throw new Error("Figur oder Tier fehlt");
    const { action } = player.fighter;
    const { x, y } = actor.position;
    const isNear = Math.abs(x - player.position.x) < 5;
    if (hits > 0) course.push({ y, isLying: actor.action.phase === "down" });
    const aims = isNear && hits === 0 && (!action || (action.kind === "attack" && action.phase === "windup"));
    session.step({ ...IDLE_INPUT, moveX: isNear ? 0 : Math.sign(x - player.position.x), aim: { x, y: y - 0.3 }, mine: tick > 2 && aims });
  }
  return course;
}

describe("Die schwere Harpune im Übungsraum", () => {
  const course = shootStar();
  const heldFor = course.findIndex(({ isLying }) => !isLying);

  it("hält ein Tier rund 2,7 Sekunden an der Leine", () => {
    expect(course[0]?.isLying).toBe(true);
    expect(heldFor * STEP_SECONDS).toBeCloseTo(2.7, 1);
  });

  it("danach springt der Seestern einmal und ruhig zurück an die Decke", () => {
    const freed = course.slice(heldFor);
    const [home] = course;
    const back = freed.findIndex(({ y }) => Math.abs(y - (home?.y ?? 0)) < 0.05);
    expect(back * STEP_SECONDS).toBeGreaterThan(0);
    expect(back * STEP_SECONDS).toBeLessThan(0.7);
    expect(freed.slice(back).filter(({ y }) => Math.abs(y - (home?.y ?? 0)) > 0.05)).toEqual([]);
  });
});
