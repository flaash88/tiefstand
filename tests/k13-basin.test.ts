import { expect, it } from "vitest";
import { isSwimming } from "../src/core/movement";
import { isPresent } from "../src/core/objects";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";

const reef = loadContent();
const object = (id: string) => {
  const found = reef.map.objects.find(o => o.id === id);
  if (!found) throw new Error(id);
  return found;
};
const wheel = object("eddas-handrad");
const fish = object("eddas-grundel");
const find = object("eddas-fund");
type Game = ReturnType<typeof testGame>;
function stand(g: Game, x: number, y: number) {
  g.patchPlayer("a", { position: {x: x + 0.5, y}, velocity: {x: 0, y: 0} });
}

it("lässt am selben Grund schwimmen und laufen, ohne Gegner oder doppelte Funde", () => {
  if (wheel.kind !== "wheel") throw new Error("Handrad fehlt");
  const g = testGame(reef);
  const turn = () => {
    stand(g, wheel.x, wheel.y + 1);
    g.press("a", { interact: true });
    g.run(wheel.seconds);
  };
  const cross = (wet: boolean) => {
    stand(g, wheel.basin.x + wheel.basin.width - 1, find.y + 1);
    g.runUntil(() => g.player().position.x < find.x + 0.1, { a: { moveX: -1 } });
    expect(isSwimming(g.player(), g.world(), reef.tuning.player)).toBe(wet);
    expect(g.world().isWet(find.x, find.y)).toBe(wet);
  };
  g.step();
  expect(isPresent(g.state(), find)).toBe(false);
  cross(true);
  turn();
  expect(isPresent(g.state(), fish)).toBe(true);
  expect(fish.kind).toBe("prop");
  expect(g.state().actors ?? []).toHaveLength(0);
  cross(false);
  stand(g, find.x, find.y + 1);
  g.press("a", { interact: true });
  expect(g.counts().limestone).toBe(2);
  for (const x of [wheel.basin.x, wheel.basin.x + wheel.basin.width - 1]) {
    stand(g, x, find.y + 1);
    g.runUntil(() => g.player().position.y <= 11.1, { a: { moveY: -1 } });
  }
  turn();
  cross(true);
  expect(isPresent(g.state(), fish)).toBe(false);
  turn();
  expect(isPresent(g.state(), find)).toBe(false);
});

it.each([true, false])("vergleicht Steg, Leiter und Algenmulde mit und ohne Vorbereitung (%s)", prepared => {
  const g = testGame(reef);
  g.give("a", { "plank-platform": 5, ladder: 5 });
  function build(item: string, x: number, y: number) {
    g.command("a", { type: "selectPlaceable", item });
    g.press("a", { build: true, aim: { x: x + 0.5, y: y + 0.5 } });
    expect(g.world().tileAt(x, y), `${item} bei ${x},${y}`).toBe(item === "ladder" ? "ladder" : "planks");
  }
  if (prepared) {
    stand(g, 15, 25);
    for (const x of [14, 15, 16]) build("plank-platform", x, 27);
    stand(g, 17, 24);
    for (let y = 25; y >= 21; y--) build("ladder", 18, y);
    stand(g, 71, 13);
    for (const y of [14, 13]) build("plank-platform", 71, y);
  }
  stand(g, 54, 8);
  g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] } });
  g.run(reef.tuning.water.loweringSeconds + 1);
  expect(g.world().isWet(70, 13)).toBe(prepared);
  expect(g.world().tileAt(70, 13)).toBe(prepared ? "algae" : "dry-algae");
  stand(g, 15, 27);
  g.run(0.7);
  expect(g.player().position.y <= 27.01).toBe(prepared);
  stand(g, 18, 26);
  g.run(1.3, {a: {moveY: -1}});
  expect(g.player().position.y < 23).toBe(prepared);
});
