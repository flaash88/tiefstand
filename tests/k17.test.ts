import { describe, expect, it } from "vitest";
import { testGame } from "../src/core/testGame";
import { bossFight, testBoss, FLOOR } from "../src/core/testBoss";
import { loadWorld } from "../src/engine/content";

const world = loadWorld();
const def = world.bosses?.find(b => b.id === "limeback");
if (!def) throw new Error("Kampfdaten fehlen");
const real = def;

// Nur den nächsten Angriff festlegen. Zeiten und Trefferfelder stammen aus dem Riff.
function start(section: number, attack: string, x: number) {
  const setup = bossFight({ def: { ...real, id: testBoss.id, fates: testBoss.fates,
    sections: real.sections.map((s, i) => i === section ? { ...s, pattern: [attack] } : s) } });
  setup.enter(section, { pauseSeconds: 0 });
  setup.stand(x);
  const f = testGame({ ...setup.content, tuning: world.tuning });
  f.patch(setup.state());
  f.runUntil(() => f.heard("bossAnnounced").length === 1);
  return f;
}

describe("K17: Antworten auf die Ansagen", () => {
  it.each([[0, "sweep", 33], [2, "pinch", 35], [0, "hammer", 33], [1, "roll", 34]] as const)(
    "%s / %s lässt Zeit für die Reaktion", (section, attack, x) => {
      for (const delay of [null, 0.25, 0.35]) {
        const f = start(section, attack, x);
        if (delay !== null) {
          f.run(delay);
          if (attack === "roll") f.run(0.85, { a: { moveX: -1 } });
          else if (attack === "hammer") {
            f.runUntil(() => f.heard("rockLoosened").length > 0, { a: { moveX: -1 } });
            f.run(0.3, { a: { moveX: -1 } });
          } else {
            const move = real.attacks[attack];
            if (!move) throw new Error(attack);
            const seconds = move.announceSeconds;
            f.run(seconds - (delay === 0.25 ? 0.18 : 0.22) - delay);
            f.run(0.55, { a: { jump: true } });
          }
        }
        f.runUntil(() => f.heard("bossAttacked").length > 0);
        f.run(attack === "hammer" ? 1.1 : 0.7);
        expect(f.heard("playerHurt").length, String(delay)).toBe(delay === null ? 1 : 0);
      }
    });
});

it("zählt die Treffer derselben Ansage auch bei Rückkehr unter den Stein", () => {
  const f = start(0, "hammer", 33);
  f.runUntil(() => f.heard("playerHurt").length > 0);
  f.run(0.3);
  f.patchPlayer("a", { position: { x: 33, y: FLOOR }, velocity: { x: 0, y: 0 } });
  f.runUntil(() => f.heard("rockLanded").length === 3);
  expect(f.heard("playerHurt").map(h => h.damage)).toEqual([35]);
});
