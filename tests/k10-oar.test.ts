import { expect, it } from "vitest";
import { stranded } from "../src/core/testCombat";
import { testMap } from "../src/core/testContent";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";

const reef = loadContent();
const open = ".".repeat(30);
const map = { ...testMap([open, open, open, open, "#".repeat(30)], { x: 10, y: 3 }), legend: { "#": "rock" } };

function answerAttack(weapon: string) {
  const game = testGame({ ...reef, map });
  game.give("a", { [weapon]: 1 });
  game.command("a", { type: "equip", item: weapon });
  game.command("a", { type: "takeInHand", hand: "melee" });
  game.patch({ actors: [stranded("crab", 11.85, 4, { species: "salt-crab", health: 76, facing: "left" })] });
  game.runUntil(() => game.heard("strandedAnnounced").length > 0);
  game.run(0.27);
  game.run(0.95, { a: { mine: true, aim: { x: 11.85, y: 3.6 } } });
  return { caught: game.heard("attackCaught").length, hurt: game.heard("playerHurt").length, hits: game.heard("strandedHit") };
}

it("lässt Zeit zum Reagieren und fängt die trockene Krabbe ohne eigenen Treffer ab", () => {
  const oar = answerAttack("oar-blade");
  expect(oar).toMatchObject({ caught: 1, hurt: 0, hits: [{ weapon: "oar-blade", isCounter: true, damage: 9 }] });
  for (const weapon of ["boat-hook", "salt-hammer"]) {
    expect(answerAttack(weapon)).toMatchObject({ caught: 0, hurt: 1 });
  }
});
