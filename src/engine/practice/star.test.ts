import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS } from "../../contracts";
import { createSoloSession } from "../../core/soloSession";
import { strandedOf } from "../../core/stranded";
import { loadWorld } from "../content";
import { createBoutLog, HEARD } from "./boutLog";
import { createPractice, ROOM, withPracticeRoom } from "./practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");
/** So weit reicht der Haken, gemessen ab der Schulter. */
const HOOK_REACH = 3;
const SHOULDER = 0.9;
/** So lange braucht ein flinker Mensch bis zum nächsten Druck. */
const REACTION = 0.35;

/**
 * Lage 4 so schnell, wie es ein Mensch schafft.
 * - `both`: mit der schweren Harpune an die Leine, darunter laufen, mit dem Haken nachsetzen. Oben kommt gleich der nächste Schuss.
 * - `harpoon`: nur leichte Schüsse aus der Entfernung.
 * - `hook`: hinaufspringen, herunterziehen, nachsetzen.
 */
function playStar(gear: "both" | "harpoon" | "hook", distance: number, blow: "light" | "heavy" = "light") {
  const index = ROOM.bouts.findIndex(({ id }) => id === "star");
  const practice = createPractice(content);
  const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: (state) => practice.before(state) });
  const log = createBoutLog();
  for (const name of HEARD) session.events.on(name, (payload) => log.hear(name, payload, session.state.tick));
  practice.choose(index);
  session.step(IDLE_INPUT);
  log.begin("star", 1);
  let ready = 0;
  for (let tick = 0; tick < 1800 && !log.result; tick++) {
    const player = session.state.players[0];
    const [star] = strandedOf(session.state);
    if (!player?.fighter || !star) throw new Error("Figur oder Tier fehlt");
    const { fighter, position } = player;
    const { x, y } = star.position;
    const gap = Math.abs(x - position.x);
    const isLying = star.action.phase === "down";
    const hand = gear === "hook" || (gear === "both" && isLying) ? "melee" : "ranged";
    if (fighter.hand !== hand) session.dispatch({ type: "takeInHand", hand });
    if (fighter.action) ready = tick + REACTION / STEP_SECONDS;
    const canPin = !isLying && gear !== "harpoon" && (star.steadySeconds ?? 0) === 0;
    const isHeavy = canPin || (isLying && blow === "heavy");
    const isNear = gap < (isLying ? 1.2 : distance);
    const isInReach = hand === "melee" ? Math.hypot(gap, position.y - SHOULDER - y) < HOOK_REACH : isNear;
    const { action } = fighter;
    const mine = fighter.hand === hand && (action ? isHeavy && action.kind === "attack" && action.phase === "windup" : isInReach && tick >= ready);
    session.step({ ...IDLE_INPUT, moveX: isNear ? 0 : Math.sign(x - position.x), aim: { x, y: y - 0.3 }, mine, jump: gear === "hook" && !isLying && position.y - y > 2.4 && gap < 2 && tick % 40 < 2 });
  }
  return log.result;
}

describe("Der Seestern im Übungsraum", () => {
  it.each(["light", "heavy"] as const)("hält gegen schwere Harpune und Haken (%s) mindestens 4 Sekunden durch, aber nicht ewig", (blow) => {
    for (const distance of [3, 4, 5, 6]) {
      const result = playStar("both", distance, blow);
      expect(result?.isWon).toBe(true);
      expect(result?.used.find(({ item }) => item === "harpoon")?.heavy, `Abstand ${distance}`).toBeGreaterThan(0);
      expect(result?.seconds, `Abstand ${distance}`).toBeGreaterThanOrEqual(4);
      expect(result?.seconds, `Abstand ${distance}`).toBeLessThanOrEqual(7);
    }
  });

  // Darum bleibt die Harpune die Waffe gegen alles, was an der Decke klebt (K7).
  it("fällt mit der Harpune allein schneller als mit dem Haken allein", () => {
    const harpoon = [3, 4, 5, 6].map((distance) => playStar("harpoon", distance)?.seconds ?? Infinity);
    const hook = [0.4, 1].map((distance) => playStar("hook", distance)?.seconds ?? 0);
    expect(Math.max(...harpoon)).toBeLessThan(Math.min(...hook));
    expect(Math.max(...harpoon)).toBeLessThanOrEqual(7);
  });
});
