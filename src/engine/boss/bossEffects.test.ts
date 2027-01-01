import { expect, it } from "vitest";
import { createEventBus } from "../../core/eventBus";
import { bossFight, bossSpot } from "../../core/testBoss";
import type { EffectKind, GameEvent, GameEventMap } from "../../contracts";
import type { Hit } from "../fight/hitStop";
import type { Burst } from "../fight/Particles";
import { listenToBosses } from "./bossEffects";

/** Arena und Figur kommen aus dem Kern, was zu sehen wäre, wird nur mitgeschrieben. */
function watched() {
  const f = bossFight();
  const events = createEventBus();
  const log = { shown: [] as EffectKind[], bursts: [] as Burst[], rattles: [] as number[], holds: [] as number[], blows: [] as Hit[], flinches: [] as [string, number, boolean][] };
  listenToBosses(
    { content: f.content, events, playerAt: (id) => f.state().players.find((player) => player.id === id)?.position },
    {
      flinch: (id, side, isHurt) => void log.flinches.push([id, side, isHurt]),
      boxOf: () => ({ left: 34, right: 42, top: 5, bottom: 11 }),
    },
    {
      show: (kind, _, burst) => void (log.shown.push(kind), log.bursts.push(burst)),
      burst: (burst) => void log.bursts.push(burst),
      rattle: (strength) => void log.rattles.push(strength),
      hold: (seconds) => void log.holds.push(seconds),
      blow: (blow) => void log.blows.push(blow),
    },
  );
  return { stand: f.stand, events, log };
}
const say = <K extends keyof GameEventMap>(events: ReturnType<typeof createEventBus>, name: K, payload: GameEventMap[K]) => events.emit({ name, payload } as GameEvent);
const ofBoss = { boss: "boss-1", kind: "shellback", at: { x: 38, y: 11 } };
const hit = { ...ofBoss, player: "a", weapon: "hook", heavy: false, damage: 10, crusted: false, weakSpot: false, glanced: false, isLast: false };

it("ein Treffer hält das Bild an, stößt ihn weg und splittert dort, wo die Waffe hinkommt", () => {
  const { events, log, stand } = watched();
  stand(32);
  say(events, "bossHit", hit);
  expect(log.blows).toMatchObject([{ player: "a", weapon: "hook", heavy: false, isLast: false }]);
  expect(log.flinches).toEqual([["boss-1", 1, true]]);
  expect(log.shown).toEqual(["flesh"]);
  expect(log.bursts[0]?.at.x).toBeCloseTo(34, 0);
});

it("an Panzer und Rumpf prallt es ab: Steinsplitter, und er sieht nicht getroffen aus", () => {
  const { events, log, stand } = watched();
  stand(32);
  say(events, "bossHit", { ...hit, damage: 0, glanced: true });
  expect(log.shown).toEqual(["chips"]);
  expect(log.flinches).toEqual([["boss-1", 1, false]]);
});

it("wo er offen liegt, steht dazu das Zeichen für die Schwachstelle, auf der Kruste nicht", () => {
  const { events, log } = watched();
  say(events, "bossHit", { ...hit, weakSpot: true });
  say(events, "bossHit", { ...hit, weakSpot: true, crusted: true });
  expect(log.shown).toEqual(["flesh", "weak", "crust"]);
});

it("tut ihm der Treffer nichts, fehlt das Zeichen", () => {
  const { events, log } = watched();
  say(events, "bossHit", { ...hit, weakSpot: true, damage: 0 });
  expect(log.shown).toEqual(["flesh"]);
});

it("auf die Kruste spritzt Salz, der letzte Treffer wirkt doppelt", () => {
  const { events, log } = watched();
  say(events, "bossHit", { ...hit, crusted: true });
  say(events, "bossHit", { ...hit, isLast: true });
  expect(log.shown).toEqual(["crust", "flesh"]);
  expect(log.blows.map(({ isLast }) => isLast)).toEqual([false, true]);
  expect(log.rattles).toHaveLength(1);
});

it("der große Schlag und jeder Aufprall lassen das Bild zittern, das Fegen nicht", () => {
  const { events, log } = watched();
  say(events, "bossAttacked", { ...ofBoss, attack: "sweep" });
  expect(log.rattles).toEqual([]);
  say(events, "bossAttacked", { ...ofBoss, attack: "hammer" });
  say(events, "bossBumped", { ...ofBoss, side: 1, on: "pillar", pillar: 1, counts: true });
  expect(log.rattles).toHaveLength(2);
  const { arena } = bossSpot;
  expect(log.bursts.some(({ at }) => at.y < arena.y + arena.height / 2)).toBe(true);
});

it("ein Stein rieselt erst unter der Decke, dann staubt es, wo er aufschlägt", () => {
  const { events, log } = watched();
  say(events, "rockLoosened", { at: { x: 30, y: 11 }, seconds: 1 });
  expect(log.bursts.at(-1)?.at).toEqual({ x: 30, y: bossSpot.arena.y });
  say(events, "rockLanded", { at: { x: 30, y: 11 } });
  expect(log.bursts.at(-1)?.at.y).toBeGreaterThan(10);
});

it("geht er ins Wasser, spritzt es. Sonst bleibt es still", () => {
  const { events, log } = watched();
  say(events, "bossSettled", { ...ofBoss, fate: "slay" });
  expect(log.bursts).toEqual([]);
  say(events, "bossSettled", { ...ofBoss, fate: "release" });
  expect(log.shown).toEqual(["splash"]);
});
