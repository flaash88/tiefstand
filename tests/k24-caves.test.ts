import { expect, it } from "vitest";
import caves from "../content/karten/kalkhoehlen.json";
import type { FixtureDef, MapFile } from "../src/contracts";
import { joinSections } from "../src/core/sections";
import { testGame } from "../src/core/testGame";
import { loadWorld, SKY_ROWS } from "../src/engine/content";

const world = loadWorld();
const sections = world.map.sections ?? [];
const map = joinSections([...sections.filter(section => section.id !== caves.id), caves as MapFile], SKY_ROWS);
const content = { ...world, map };
// Bis zum zweiten Teil von K24 nur im Test vorhanden.
const bench: FixtureDef = { id: "workbench", kind: "fixture", sets: "station", takeSeconds: 0.5,
  bench: { station: "workbench", width: 2, upgrades: [] } };
const items = world.items.some(item => item.id === bench.id) ? world.items : [...world.items, bench];

it("hält im Pegelhaus zwei Felder für die gemeinsame Werkbank frei", () => {
  const game = testGame({ ...world, items }, ["a", "b"]);
  expect(game.state().placed).toContainEqual(expect.objectContaining({ station: "workbench", x: 51, y: 7, width: 2 }));
  expect(world.map.objects.filter(o => o.y === 7 && [51, 52].includes(o.x))).toEqual([]);
});

it("entwässert den Quergang beim echten Pegelwechsel und lässt Platz zum Bauen", () => {
  const game = testGame({ ...content, items });
  const gate = map.objects.find(o => o.id === "riffschleuse");
  if (gate?.kind !== "sluice") throw new Error("Schleuse fehlt");
  for (let x = 40; x <= 65; x++) expect(game.world().isWet(x, 29)).toBe(true);
  game.give("a", Object.fromEntries(gate.repairCost.map(s => [s.item, s.count])));
  game.patchPlayer("a", { position: { x: gate.x + 0.5, y: gate.y + 1 } });
  game.command("a", { type: "repairSluice", sluice: gate.id });
  game.command("a", { type: "setSluiceConsent", sluice: gate.id, consent: true });
  game.run(content.tuning.water.loweringSeconds + 1);
  expect(game.state().water.surfaceY).toBe(31);
  for (let x = 40; x <= 65; x++) for (let y = 27; y <= 30; y++) {
    expect(game.world().isSolid(x, y)).toBe(false);
    expect(game.world().isWet(x, y)).toBe(false);
  }
  for (const x of [44, 61]) for (let y = 31; y <= 43; y++) expect(game.world().isWet(x, y)).toBe(true);
  for (let x = 0; x <= 12; x++) expect(game.world().isWet(x, 34)).toBe(true);
  for (let y = 34; y <= 42; y++) expect(game.world().isWet(12, y)).toBe(true);
  for (let x = 12; x <= 44; x++) expect(game.world().isWet(x, 42)).toBe(true);
  game.patchPlayer("a", { position: { x: 50.5, y: 31 } });
  game.give("a", { workbench: 1 });
  game.command("a", { type: "selectPlaceable", item: "workbench" });
  game.press("a", { build: true, aim: { x: 52.5, y: 30.5 } });
  expect(game.state().placed).toContainEqual(expect.objectContaining({ station: "workbench", x: 52, y: 30 }));
});

it("schwimmt vor dem Absenken durch beide Schächte mit acht Sekunden Umweg und acht Sekunden Reserve", () => {
  const g = testGame(content);
  g.dress("a", { "air-pouch": 1, pickaxe: 1 });
  g.patchPlayer("a", { position: { x: 61.5, y: 10 } });
  g.run(3);
  expect(g.player().maxAirSeconds).toBe(45);
  const x = () => g.player().position.x;
  const y = () => g.player().position.y;
  const east = (stop: number) => g.runUntil(() => x() >= stop, { a: { moveX: 1 } });
  const west = (stop: number) => g.runUntil(() => x() <= stop, { a: { moveX: -1 } });
  const down = (stop: number) => g.runUntil(() => y() >= stop, { a: { moveY: 1 } });
  const up = (stop: number) => g.runUntil(() => y() <= stop, { a: { moveY: -1 } });
  down(43);
  west(55.6);
  g.run(8);
  g.runUntil(() => g.heard("tileMined").length > 0, { a: { mine: true, aim: { x: 55.5, y: 47.5 } } });
  expect(g.heard("tileMined")[0]).toMatchObject({ x: 55, y: 47 });
  up(43);
  west(44.5);
  up(28.9);
  east(55);
  up(29);
  east(61.45);
  up(13);
  expect(g.player().airSeconds).toBeGreaterThanOrEqual(8);
  up(12);
  expect(g.player().airSeconds).toBeGreaterThanOrEqual(8);
  expect(g.heard("airDepleted")).toEqual([]);
});
