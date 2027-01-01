import { STEP_SECONDS } from "../src/contracts";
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

function lower(prepared: boolean) {
  const g = testGame(reef);
  g.give("a", { "plank-platform": 8, ladder: 10 });
  function build(item: string, x: number, y: number) {
    expect(g.world().isWet(x, y)).toBe(true);
    g.command("a", { type: "selectPlaceable", item });
    g.press("a", { build: true, aim: { x: x + 0.5, y: y + 0.5 } });
    expect(g.world().tileAt(x, y), `${item} bei ${x},${y}`).toBe(item === "ladder" ? "ladder" : "planks");
  }
  if (prepared) {
    stand(g, 15, 20);
    for (let x = 13; x <= 18; x++) build("plank-platform", x, 22);
    for (let y = 25; y >= 16; y--) {
      stand(g, 85, y + 1);
      build("ladder", 85, y);
    }
    stand(g, 71, 13);
    for (const y of [14, 13]) build("plank-platform", 71, y);
  }
  stand(g, 54, 8);
  g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] } });
  g.run(reef.tuning.water.loweringSeconds + 1);
  return g;
}

it.each([true, false])("vergleicht Steg und Algenmulde mit und ohne Vorbereitung (%s)", prepared => {
  const g = lower(prepared);
  expect(g.world().isWet(70, 13)).toBe(prepared);
  expect(g.world().tileAt(70, 13)).toBe(prepared ? "algae" : "dry-algae");
  stand(g, 11, 23);
  g.step({ a: { jump: true, moveX: 1 } });
  let wet = false;
  for (let i = 0; i < 120 && g.player().position.x < 18.6; i++) {
    g.step({ a: { moveX: 1 } });
    const { x, y } = g.player().position;
    wet ||= g.world().isWet(Math.floor(x), Math.floor(y - 0.01));
  }
  expect(g.player().position.x).toBeGreaterThanOrEqual(18.6);
  expect(wet).toBe(!prepared);
});

/** Vom Grund der Grotte auf dieselbe Kante. Ohne Bau führt der Aufstieg über die feste Ostleiter.
 * Schon vor ihr abspringen und von der Leiter auf die Stufen springen spart Kletterzeit. */
function climb(prepared: boolean, takeoff: number) {
  const g = lower(prepared);
  stand(g, 85, 26);
  const position = () => g.player().position;
  const start = g.state().tick;
  if (!prepared) {
    g.runUntil(() => position().x >= takeoff, { a: { moveX: 1 } });
    g.step({ a: { moveX: 1, jump: true } });
    g.runUntil(() => position().x >= 92.1, { a: { moveX: 1 } });
  }
  g.runUntil(() => position().y <= (prepared ? 18.3 : 20.1), { a: { moveY: -1 } });
  for (let i = 0; i < 180; i++) {
    g.step({ a: { moveX: -1, jump: i % 2 === 0 } });
    if (position().x <= 84.6 && position().y <= 17) return (g.state().tick - start) * STEP_SECONDS;
  }
  throw new Error(`Kante verfehlt bei ${JSON.stringify(position())}`);
}

it("spart gegenüber dem schnellsten Aufstieg über die feste Leiter mindestens eine Sekunde", () => {
  const direct = climb(true, 0);
  const detour = Math.min(...[89, 90, 91, 92].map((x) => climb(false, x)));
  expect(detour - direct).toBeGreaterThanOrEqual(1);
});
