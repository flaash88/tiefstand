import { assert, describe, expect, it } from "vitest";
import rewards from "../content/kalkruecken-belohnungen.json";
import { STEP_SECONDS, type BossObject, type BossState, type InputFrame, type MapObject } from "../src/contracts";
import { boxesOf, findBoss, reachOf, sectionOf } from "../src/core/bossState";
import { readSave, writeSave } from "../src/core/saves";
import { SOLO_PLAYER } from "../src/core/soloSession";
import { testGame } from "../src/core/testGame";
import { loadWorld } from "../src/engine/content";

const content = loadWorld();
const found = content.map.objects.find((object): object is BossObject => object.kind === "boss");
const def = content.bosses?.find(({ id }) => id === found?.boss);
const gate = content.map.objects.find((object) => object.kind === "sluice");
if (!found || !def || !gate) throw new Error("Arena, Bossdaten oder Schleuse fehlen");
const arena = found;
const bossDef = def;
const sluice = gate;
type Game = ReturnType<typeof testGame>;

const at = (game: Game, { x, y }: Pick<MapObject, "x" | "y">) => {
  game.patchPlayer(SOLO_PLAYER, { position: { x: x + 0.5, y: y + 1 }, velocity: { x: 0, y: 0 }, pose: "idle" });
};

function lower(game: Game) {
  game.give(SOLO_PLAYER, Object.fromEntries(sluice.repairCost.map(({ item, count }) => [item, count])));
  at(game, sluice);
  game.command(SOLO_PLAYER, { type: "repairSluice", sluice: sluice.id });
  game.command(SOLO_PLAYER, { type: "setSluiceConsent", sluice: sluice.id, consent: true });
  const start = content.map.objects.find(({ kind }) => kind === "spawn");
  if (!start) throw new Error("Start fehlt");
  at(game, start);
  game.run(content.tuning.water.loweringSeconds + 0.05);
  expect(game.rejections()).toEqual([]);
  expect(game.state().water.surfaceY).toBe(sluice.lowersToY);
}

function bossOf(game: Game): BossState {
  const boss = findBoss(game.state(), arena.id);
  if (!boss) throw new Error("Der Kalkrücken ist noch nicht gestrandet");
  return boss;
}

function opposeRock(boss: BossState, x: number): number {
  const danger = boss.rocks.find(({ x: landing }) => Math.abs(landing - x) < 1.15);
  return danger ? (x >= danger.x ? 1 : -1) : 0;
}

function choosePillar(boss: BossState, x: number): number | undefined {
  const { width } = sectionOf(bossDef, boss);
  return arena.pillars?.filter((pillar, i) => boss.pillars[i] && Math.abs(pillar - boss.position.x) > width / 2 + 0.8)
    .toSorted((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
}

function input(game: Game, boss: BossState): Partial<InputFrame> {
  const player = game.player(SOLO_PLAYER);
  const { position, fighter } = player;
  if (!fighter) throw new Error("Kein Bootshaken");
  const { action, section } = boss;
  const { body } = boxesOf(bossDef, boss);
  const x = position.x;
  const side = Math.sign(x - boss.position.x) || 1;
  const distance = Math.abs(x - boss.position.x);
  const aim = { x: boss.position.x, y: boss.position.y - 0.6 };
  const attack = action.attack === undefined ? undefined : bossDef.attacks[action.attack];
  const strike = fighter.action?.kind === "attack" ? fighter.action : null;
  const rock = opposeRock(boss, x);
  if (rock !== 0) return { aim, moveX: rock };
  if (section === 1 && action.phase !== "dazed" && action.phase !== "open") {
    const pillar = choosePillar(boss, x);
    const target = pillar === undefined ? x : pillar + Math.sign(pillar - boss.position.x) * 2;
    const moveX = Math.abs(target - x) > 0.25 ? Math.sign(target - x) : 0;
    const rollIsNear = action.phase === "attack" && distance < 4.5;
    return { aim, moveX, dodge: rollIsNear && fighter.dodgeCooldownSeconds === 0 };
  }
  if (attack && (action.phase === "announce" || action.phase === "attack")) {
    const hit = reachOf(attack, boss);
    const onAttackSide = side === (boss.facing === "right" ? 1 : -1);
    const nearby = x >= hit.left - 1.1 && x <= hit.right + 1.1;
    if (onAttackSide && nearby) {
      const room = side > 0 ? arena.floor.to - x : x - arena.floor.from;
      const moveX = room > 2 ? side : -side;
      const due = action.phase === "attack" || action.elapsedSeconds >= attack.announceSeconds - 0.16;
      return { aim, moveX, dodge: due && fighter.dodgeCooldownSeconds === 0, jump: due && attack.height <= 1.6 };
    }
  }
  const gap = Math.max(body.left - x, x - body.right);
  return {
    aim,
    moveX: gap > 1.05 ? -side : 0,
    mine: !strike && !fighter.action && gap <= 1.35,
  };
}

function fight(game: Game) {
  const starts: number[] = [];
  const reloadedSections = new Set<number>();
  let previousSection = -1;
  const end = game.state().tick + Math.ceil(420 / STEP_SECONDS);
  while (game.state().tick < end) {
    const boss = bossOf(game);
    if (boss.mode === "yielded") break;
    if (boss.mode === "fighting" && boss.section !== previousSection) {
      starts.push(game.state().tick);
      previousSection = boss.section;
    }
    if (boss.mode === "fighting" && boss.action.phase === "announce" && !reloadedSections.has(boss.section)) {
      const loaded = readSave(writeSave(game.state(), "2026-12-30T12:00:00.000Z"), content);
      if (!("state" in loaded)) throw new Error("Der Kampf konnte nicht geladen werden");
      assert.deepEqual(loaded.state.bosses, game.state().bosses, "Der Kampfstand bleibt beim Laden gleich");
      game.patch(loaded.state);
      reloadedSections.add(boss.section);
    }
    if (game.player(SOLO_PLAYER).blackout) throw new Error(`Ohnmacht in Abschnitt ${boss.section + 1} bei ${(game.state().tick * STEP_SECONDS).toFixed(2)} s und ${boss.health} Gegnerleben`);
    game.step({ [SOLO_PLAYER]: input(game, boss) });
  }
  const boss = bossOf(game);
  const seconds = (game.state().tick - (starts[0] ?? 0)) * STEP_SECONDS;
  const ticks = [...starts, game.state().tick];
  const sections = starts.map((tick, i) => ((ticks[i + 1] ?? tick) - tick) * STEP_SECONDS);
  expect(sections).toHaveLength(3);
  for (const duration of sections) {
    expect(duration).toBeGreaterThan(seconds / 6);
    expect(duration).toBeLessThan(seconds / 2);
  }
  if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") {
    console.warn(JSON.stringify({ seconds, sections, mode: boss.mode, hits: game.heard("playerHurt").length }));
  }
  expect(boss.mode).toBe("yielded");
  expect([...reloadedSections]).toEqual([0, 1, 2]);
  return seconds;
}

function take(game: Game, id: string) {
  const pickup = content.map.objects.find((object) => object.id === id);
  if (pickup?.kind !== "pickup") throw new Error(`Fund fehlt: ${id}`);
  at(game, pickup);
  game.press(SOLO_PLAYER, { interact: true, aim: { x: pickup.x + 0.5, y: pickup.y + 0.5 } });
  expect(game.counts(SOLO_PLAYER)[pickup.contents.item]).toBeGreaterThanOrEqual(pickup.contents.count);
}

function build(game: Game, item: string, x: number, y: number) {
  at(game, { x: x + 2, y: arena.y });
  game.command(SOLO_PLAYER, { type: "selectPlaceable", item });
  const aim = { x: x + 0.5, y: y + 0.5 };
  game.step({ [SOLO_PLAYER]: { aim } });
  expect(game.focus(SOLO_PLAYER).buildPreview).toMatchObject({ at: { x, y }, problem: null });
  game.press(SOLO_PLAYER, { build: true, aim });
}


describe("K9: Echte Arena im Riff", () => {
  it("plant für beide Ausgänge gleich viele Stücke und gleich teure Rezepte aus gewöhnlichem Material", () => {
    expect(rewards.boss).toBe(bossDef.id);
    expect(rewards.outcomes.map(({ option }) => option).toSorted()).toEqual([bossDef.fates.slay.option, bossDef.fates.release.option].toSorted());
    expect(rewards.outcomes.map(({ piece }) => piece.count)).toEqual([1, 1]);
    expect(new Set(rewards.outcomes.map(({ piece }) => piece.item)).size).toBe(2);
    expect(rewards.outcomes.map(({ device }) => device.cost.reduce((sum, { count }) => sum + count, 0))).toEqual([5, 5]);
    const materials = new Set(content.items.filter(({ kind }) => kind === "material").map(({ id }) => id));
    for (const { cost } of [...rewards.outcomes.map(({ device }) => device), rewards.memento]) {
      expect(cost.every(({ item }) => materials.has(item) && !rewards.outcomes.some(({ piece }) => piece.item === item))).toBe(true);
    }
    expect(rewards.laterTrade).toEqual({ afterNextSluice: true, anyLoot: 1 });
  });

  it("lässt sich mit Grundausrüstung abschließen, lädt in allen Abschnitten und lässt beide Wege offen", { timeout: 20000 }, () => {
    const game = testGame(content, [SOLO_PLAYER]);
    game.step();
    expect(game.world().isWet(arena.x, arena.y)).toBe(true);
    expect(findBoss(game.state(), arena.id)).toBeUndefined();
    lower(game);
    game.give(SOLO_PLAYER, { "boat-hook": 1 });
    take(game, "kalkruecken-rastpaket");
    take(game, "kalkruecken-treibholz");
    take(game, "kalkruecken-ersatzhacke");
    build(game, "rest-place", arena.outside.x - 3, arena.y);
    expect(game.state().placed?.some(({ kind }) => kind === "restPlace")).toBe(true);
    game.press(SOLO_PLAYER, { interact: true });
    expect(game.heard("restPlaceUsed")).toHaveLength(1);
    at(game, arena.outside);
    expect(game.world().isWet(arena.floor.to + 1, sluice.lowersToY)).toBe(true);
    game.command(SOLO_PLAYER, { type: "equip", item: "boat-hook" });
    game.command(SOLO_PLAYER, { type: "takeInHand", hand: "melee" });
    game.runUntil(() => bossOf(game).mode === "fighting", { [SOLO_PLAYER]: { moveX: 1 } });
    const seconds = fight(game);
    expect(seconds).toBeGreaterThanOrEqual(270);
    expect(seconds).toBeLessThanOrEqual(330);

    const finished = game.state();
    game.command(SOLO_PLAYER, { type: "chooseFate", boss: arena.id, fate: "slay" });
    expect(bossOf(game)).toMatchObject({ mode: "settled", fate: "slay" });
    expect(game.state().progress.decisions.limeback).toBe("slain");
    expect(game.world().isSolid(arena.outside.x, arena.y)).toBe(false);
    game.runUntil(() => game.player(SOLO_PLAYER).position.x <= arena.outside.x + 0.6, { [SOLO_PLAYER]: { moveX: -1 } });

    game.patch(finished);
    // Der Kampf kann direkt am Ausgang enden. Für die Wegprobe beginnt das Ende weiter drin.
    const yielded = bossOf(game);
    game.patch({ bosses: [{ ...yielded, position: { ...yielded.position, x: arena.building.x - 3 } }] });
    game.runUntil(() => game.player(SOLO_PLAYER).fighter?.action === null);
    const { count } = bossDef.fates.release.needs;
    for (let i = 0; i < Math.ceil(count / 2); i++) game.command(SOLO_PLAYER, { type: "craft", recipe: "plank-platform" });
    game.command(SOLO_PLAYER, { type: "chooseFate", boss: arena.id, fate: "release" });
    expect(bossOf(game).mode).toBe("yielded");
    for (let i = 0; i < count; i++) build(game, "plank-platform", arena.building.x + i, arena.y);
    expect(game.heard("itemCrafted").filter(({ recipe }) => recipe === "plank-platform")).toHaveLength(count / 2);
    expect(game.heard("tileBuilt").filter(({ tile }) => tile === "planks")).toHaveLength(count);
    expect(bossOf(game).mode).toBe("leading");
    const startX = bossOf(game).position.x;
    game.runUntil(() => game.player(SOLO_PLAYER).position.x >= arena.floor.to - 0.6, { [SOLO_PLAYER]: { moveX: 1 } });
    game.run(25);
    expect(bossOf(game).position.x - startX).toBeGreaterThan(8);
    expect(bossOf(game)).toMatchObject({ mode: "settled", fate: "release" });
    expect(game.state().progress.decisions.limeback).toBe("released");
    expect(game.world().isSolid(arena.outside.x, arena.y)).toBe(false);
    expect(game.rejections()).toEqual([]);
  });
});
