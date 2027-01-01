import { describe, expect, it } from "vitest";
import type { BossDef } from "../contracts";
import { peacefulBosses } from "./peaceful";
import { bossContent, bossFight, FLOOR, testBoss } from "./testBoss";
import { testGame } from "./testGame";

/** Ein Boss, der in diesem Abschnitt nur den einen Angriff kennt. */
const only = (section: number, attack: string, change: Partial<BossDef> = {}): BossDef => ({
  ...testBoss,
  ...change,
  sections: testBoss.sections.map((def, index) => (index === section ? { ...def, pattern: [attack] } : def)),
});

describe("Solange das Meer da ist", () => {
  it("liegt er friedlich da und lässt sich nicht bekämpfen", () => {
    const g = testGame(bossContent(1));
    g.run(1);
    expect(g.state().bosses ?? []).toEqual([]);
    expect(peacefulBosses(bossContent(1), g.state(), g.world())).toMatchObject([{ id: "boss-1", boss: "shellback", position: { x: 20.5, y: FLOOR } }]);
  });

  it("liegt er jeden Tag woanders und zieht nachts dorthin", () => {
    const content = bossContent(1);
    const g = testGame(content);
    const xAt = (day: number, hour: number) => {
      g.patch({ clock: { day, minuteOfDay: hour * 60 } });
      return peacefulBosses(content, g.state(), g.world())[0];
    };
    expect(xAt(1, 12)?.position.x).toBe(20.5);
    expect(xAt(2, 12)?.position.x).toBe(30.5);
    expect(xAt(3, 12)?.position.x).toBe(45.5);
    expect(xAt(4, 12)?.position.x).toBe(20.5);
    const onTheWay = xAt(2, 2.5);
    expect(onTheWay?.pose).toBe("wander");
    expect(onTheWay?.position.x).toBeGreaterThan(20.5);
    expect(onTheWay?.position.x).toBeLessThan(30.5);
    expect(onTheWay?.facing).toBe("right");
  });

  it("ist er verschwunden, sobald er gestrandet ist", () => {
    const f = bossFight();
    expect(peacefulBosses(f.content, f.state(), f.world())).toEqual([]);
  });
});

describe("Der Kampf beginnt", () => {
  it("strandet, sobald sein Platz trocken liegt, und wartet", () => {
    const f = bossFight();
    expect(f.heard("bossStranded")).toHaveLength(1);
    expect(f.boss()).toMatchObject({ id: "boss-1", mode: "waiting", section: 0, health: 120, position: { x: 38.5, y: FLOOR }, pillars: [true, true, true, true, true] });
    f.run(3);
    expect(f.boss().mode).toBe("waiting");
  });

  it("wacht auf, wenn jemand in der Arena nahe kommt", () => {
    const f = bossFight();
    f.stand(18);
    f.run(0.5);
    expect(f.boss().mode).toBe("waiting");
    f.stand(31);
    f.step();
    expect(f.boss()).toMatchObject({ mode: "fighting", action: { phase: "wake" } });
    expect(f.heard("bossWoke")).toMatchObject([{ boss: "boss-1", kind: "shellback", section: 0, seconds: 1 }]);
    f.run(0.9);
    expect(f.heard("bossAnnounced")).toHaveLength(0);
  });

  it("wacht auch vom ersten Treffer auf", () => {
    const f = bossFight({ def: { ...testBoss, wakesWithin: 0 } });
    f.stand(33);
    f.command("a", { type: "takeInHand", hand: "melee" });
    f.tap({ x: 38, y: 10 });
    expect(f.boss().mode).toBe("fighting");
  });

  it("hält allein die Uhr an, bis der Kampf vorbei ist", () => {
    const f = bossFight();
    f.stand(18);
    const before = f.state().clock.minuteOfDay;
    f.run(1);
    const later = f.state().clock.minuteOfDay;
    expect(later).toBeGreaterThan(before);
    f.enter(0);
    f.step();
    const start = f.state().clock.minuteOfDay;
    f.run(2);
    expect(f.state().clock.minuteOfDay).toBe(start);
    f.enter(2, { mode: "yielded" });
    f.run(1);
    expect(f.state().clock.minuteOfDay).toBeGreaterThan(start);
  });

  it("lässt die Uhr zu zweit weiterlaufen", () => {
    const f = bossFight({ ids: ["a", "b"] });
    f.stand(18);
    f.enter(0);
    f.step();
    const start = f.state().clock.minuteOfDay;
    f.run(1);
    expect(f.state().clock.minuteOfDay).toBeGreaterThan(start);
  });

  it("gilt als Gefahr: Ausruhen geht nicht, und die Kerze zeigt sich", () => {
    const f = bossFight();
    f.stand(18);
    f.enter(0);
    f.step();
    expect(f.focus().isThreatened).toBe(true);
    f.stand(3);
    f.step();
    expect(f.focus().isThreatened).toBe(false);
  });
});

describe("Angriffe", () => {
  it("kündigt jeden an und trifft erst danach", () => {
    const f = bossFight({ def: only(0, "sweep") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.runUntil(() => f.heard("bossAnnounced").length > 0);
    expect(f.heard("bossAnnounced")).toMatchObject([{ attack: "sweep", seconds: 0.8 }]);
    expect(f.boss().facing).toBe("left");
    f.run(0.75);
    expect(f.heard("playerHurt")).toHaveLength(0);
    f.run(0.2);
    expect(f.heard("bossAttacked")).toHaveLength(1);
    expect(f.heard("playerHurt")).toMatchObject([{ by: "shellback", damage: 18 }]);
  });

  it("trifft nicht, wer während der Ankündigung hinter ihn kommt", () => {
    const f = bossFight({ def: only(0, "sweep") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.runUntil(() => f.heard("bossAnnounced").length > 0);
    f.stand(42);
    f.run(1.2);
    expect(f.heard("playerHurt")).toHaveLength(0);
  });

  it("trifft nicht, wer über den flachen Hieb springt", () => {
    const f = bossFight({ def: only(0, "sweep") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.runUntil(() => f.heard("bossAnnounced").length > 0);
    f.run(0.75);
    f.stand(33, "a", FLOOR - 2);
    f.run(0.15);
    expect(f.heard("bossAttacked")).toHaveLength(1);
    expect(f.heard("playerHurt")).toHaveLength(0);
  });

  it("lässt den großen Schlag nicht abfangen, den kleinen schon", () => {
    for (const [attack, caught] of [["hammer", 0], ["sweep", 1]] as const) {
      const f = bossFight({ def: only(0, attack) });
      f.give("a", { oar: 1 });
      f.command("a", { type: "equip", item: "oar" });
      f.command("a", { type: "takeInHand", hand: "melee" });
      f.enter(0, { pauseSeconds: 0 });
      f.stand(33);
      f.runUntil(() => f.heard("bossAnnounced").length > 0);
      f.run(testBoss.attacks[attack]?.announceSeconds ?? 0, { a: { aim: { x: 38, y: 10 } } });
      f.patchFighter({ action: { kind: "attack", weapon: "oar", phase: "strike", heavy: true, elapsedSeconds: 0, aim: { x: 1, y: 0 }, struck: [] } });
      f.patchPlayer("a", { facing: "right" });
      f.run(0.1, { a: { mine: true, aim: { x: 38, y: 10 } } });
      expect(f.heard("attackCaught")).toHaveLength(caught);
      expect(f.heard("playerHurt")).toHaveLength(1 - caught);
    }
  });

  it("geht auf den Nächsten zu, bis er ihn erreicht", () => {
    const f = bossFight({ def: only(0, "sweep") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(22);
    f.shield();
    f.run(1);
    expect(f.boss().position.x).toBeLessThan(37);
    expect(f.boss().facing).toBe("left");
    f.runUntil(() => f.heard("bossAnnounced").length > 0);
    expect(f.boss().position.x - 22).toBeLessThanOrEqual(8.5);
  });

  it("schlägt nach einer Weile auch zu, wenn er niemanden erreicht", () => {
    const f = bossFight({ def: { ...only(0, "hammer"), sections: only(0, "hammer").sections.map((def) => ({ ...def, speed: 0.1 })) } });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(18);
    f.shield();
    f.run(3.5);
    expect(f.heard("bossAnnounced")).toHaveLength(0);
    f.run(0.8);
    expect(f.heard("bossAnnounced")).toHaveLength(1);
  });

  it("liegt nach jedem dritten Angriff drei Sekunden offen, sonst nicht", () => {
    const f = bossFight({ def: only(0, "sweep") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.shield();
    f.runUntil(() => f.heard("bossOpened").length > 0);
    expect(f.heard("bossAttacked")).toHaveLength(3);
    expect(f.heard("bossOpened")).toMatchObject([{ seconds: 3 }]);
    f.run(2.9);
    expect(f.boss().action.phase).toBe("open");
    f.run(0.2);
    expect(f.boss().action.phase).toBe("idle");
  });
});

describe("Eine Ansage", () => {
  it.each([[0, "sweep", 5], [0, "hammer", 5], [1, "roll", 1], [2, "pinch", 2]] as const)("trifft höchstens einmal, auch wer dranbleibt (Abschnitt %i, %s)", (section, attack, gap) => {
    const f = bossFight({ def: only(section, attack) });
    f.enter(section, { pauseSeconds: 0 });
    const stay = () => f.stand(f.boss().position.x - gap);
    stay();
    f.runUntil(() => f.heard("bossAnnounced").length === 1);
    f.runUntil(() => {
      stay();
      return f.heard("bossAnnounced").length === 2;
    });
    expect(f.heard("playerHurt")).toHaveLength(1);
  });
});

describe("Steine", () => {
  const underHammer = () => {
    const f = bossFight({ def: only(0, "hammer") });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.shield();
    // Der Schlag selbst soll hier nicht stören, nur die Steine.
    f.runUntil(() => f.boss().action.phase === "recover");
    f.patchFighter({ graceSeconds: 0 });
    return f;
  };

  it("fallen nach dem großen Schlag, einer dorthin, wo jemand steht, und kündigen sich an", () => {
    const f = underHammer();
    expect(f.heard("rockLoosened")).toHaveLength(3);
    expect(f.heard("rockLoosened").some(({ at }) => Math.abs(at.x - 33) < 0.1)).toBe(true);
    f.run(0.7);
    expect(f.heard("playerHurt")).toHaveLength(0);
    f.run(0.2);
    expect(f.heard("rockLanded")).toHaveLength(3);
    expect(f.heard("playerHurt")).toMatchObject([{ damage: 18 }]);
    expect(f.boss().rocks).toEqual([]);
  });

  it("treffen nicht noch einmal, wen schon der Schlag erwischt hat, egal wie lange sie fallen", () => {
    for (const fallSeconds of [0.5, 1, 1.6]) {
      const f = bossFight({ def: only(0, "hammer", { rocks: { damage: 18, fallSeconds, width: 1.2, spread: 4 } }) });
      f.enter(0, { pauseSeconds: 0 });
      f.stand(33);
      f.runUntil(() => f.heard("playerHurt").length > 0);
      // Der Stoß wirft sie weg, aber sie läuft gleich wieder darunter.
      f.run(0.3);
      f.stand(33);
      f.runUntil(() => f.heard("rockLanded").length === 3);
      expect(f.heard("playerHurt")).toMatchObject([{ damage: 35 }]);
      // Danach ist sie gleich wieder zu treffen.
      f.run(0.2);
      expect(f.fighter().graceSeconds).toBe(0);
    }
  });

  it("treffen zu zweit trotzdem, wer dem Schlag entkommen ist", () => {
    const f = bossFight({ def: only(0, "hammer"), ids: ["a", "b"] });
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    f.stand(20, "b");
    f.runUntil(() => f.heard("rockLoosened").length > 0);
    f.runUntil(() => f.heard("rockLanded").length === 3);
    expect(f.heard("playerHurt").map(({ player, damage }) => [player, damage])).toEqual([["a", 35], ["b", 18]]);
  });

  it("treffen nicht doch noch, wer einen davon abfängt, auch wenn zwei zugleich auf einen fallen", () => {
    const f = underHammer();
    f.give("a", { oar: 1 });
    f.command("a", { type: "equip", item: "oar" });
    f.command("a", { type: "takeInHand", hand: "melee" });
    const [rock] = f.boss().rocks;
    const both = [rock!, { ...rock!, x: rock!.x + 0.5 }].map((falling) => ({ ...falling, secondsLeft: 0.01 }));
    f.patch({ bosses: [{ ...f.boss(), rocks: both }] });
    f.stand(rock!.x);
    f.patchFighter({ action: { kind: "attack", weapon: "oar", phase: "strike", heavy: true, elapsedSeconds: 0, aim: { x: 1, y: 0 }, struck: [] } });
    f.run(0.05, { a: { mine: true, aim: { x: 38, y: 10 } } });
    expect(f.heard("rockLanded")).toHaveLength(2);
    expect(f.heard("attackCaught")).toHaveLength(1);
    expect(f.heard("playerHurt")).toHaveLength(0);
  });

  it("treffen nicht, wer zur Seite geht", () => {
    const f = underHammer();
    f.stand(35);
    f.run(1.2);
    expect(f.heard("rockLanded")).toHaveLength(3);
    expect(f.heard("playerHurt")).toHaveLength(0);
  });

  it("bleiben auf einem Steg über dem Kopf liegen", () => {
    const f = underHammer();
    f.patch({ tileChanges: [32, 33].map((x) => ({ x, y: 7, tile: "plank", by: "a", day: 1 })) });
    f.run(1.2);
    expect(f.heard("playerHurt")).toHaveLength(0);
  });
});

describe("Treffer", () => {
  const strike = (section: number, change: Parameters<ReturnType<typeof bossFight>["enter"]>[1] = {}, aim = { x: 38, y: 10 }) => {
    const f = bossFight();
    f.enter(section, change);
    f.stand(section === 0 ? 33 : 35);
    f.shield();
    f.tap(aim);
    return f;
  };

  it("ziehen ihm Leben ab, durch die Kruste nur einen Teil", () => {
    expect(strike(0).heard("bossHit")).toMatchObject([{ player: "a", weapon: "hook", damage: 3, crusted: true, weakSpot: false, glanced: false }]);
    expect(strike(0, { wetSeconds: 10 }).boss().health).toBe(110);
  });

  it("prallen am Rücken ab, wenn man die Beine nicht erreicht", () => {
    const f = bossFight();
    f.enter(0);
    f.shield();
    f.stand(33, "a", FLOOR - 4.5);
    f.step({ a: { mine: true, aim: { x: 38, y: 5 } } });
    f.stand(33, "a", FLOOR - 4.5);
    f.runUntil(() => f.fighter().action === null, { a: { aim: { x: 38, y: 5 } } });
    expect(f.heard("bossHit")).toMatchObject([{ damage: 0, glanced: true }]);
    expect(f.boss().health).toBe(120);
  });

  it("zählen als Schwachstelle, solange er offen liegt", () => {
    const f = strike(0, { wetSeconds: 10, action: { phase: "open", elapsedSeconds: 0 } });
    expect(f.heard("bossHit")).toMatchObject([{ damage: 15, weakSpot: true }]);
  });

  it("brechen nach drei schweren Hammerschlägen die Kruste", () => {
    const f = bossFight();
    f.command("a", { type: "equip", item: "hammer" });
    f.enter(0);
    f.stand(33);
    f.shield();
    for (let i = 0; i < 3; i++) f.hold({ x: 38, y: 10 });
    expect(f.heard("bossCrustChanged").map(({ change }) => change)).toEqual(["cracked", "cracked", "broken"]);
    expect(f.heard("bossHit").at(-1)).toMatchObject({ crusted: true });
    f.run(8.2);
    expect(f.heard("bossCrustChanged").at(-1)).toMatchObject({ change: "returned" });
  });

  it("kommen mit der Harpune auch aus der Ferne an, halten kann ihn die Leine nicht", () => {
    const f = bossFight();
    f.command("a", { type: "takeInHand", hand: "ranged" });
    f.enter(0, { wetSeconds: 10 });
    f.stand(28);
    f.shield();
    f.hold({ x: 38, y: 10 });
    expect(f.heard("bossHit")).toMatchObject([{ weapon: "harpoon", heavy: true, damage: 18 }]);
    expect(f.heard("projectileLanded")).toMatchObject([{ on: "boss" }]);
    f.run(2);
    expect(f.state().projectiles).toEqual([]);
  });

  it("werden mit einem Guss Wasser stärker, denn die Kruste löst sich", () => {
    const f = bossFight();
    f.enter(0);
    f.stand(34);
    f.shield();
    f.patchFighter({ charges: { bucket: 2 } });
    f.press("a", { build: true, aim: { x: 38, y: 10 } });
    f.run(0.5);
    expect(f.heard("bossSoaked")).toHaveLength(1);
    expect(f.heard("bossCrustChanged")).toMatchObject([{ change: "dissolved" }]);
    expect(f.boss().wetSeconds).toBeGreaterThan(14);
  });

  it("machen ihn zu zweit um sechzig Prozent zäher, entschieden mit dem ersten Treffer", () => {
    const f = bossFight({ ids: ["a", "b"] });
    f.enter(0, { wetSeconds: 10 });
    f.stand(33);
    f.stand(20, "b");
    f.shield();
    f.tap({ x: 38, y: 10 });
    expect(f.boss()).toMatchObject({ healthFactor: 1.6, health: 182 });
    expect(f.focus().boss?.maxHealth).toEqual([192, 224, 224]);
  });
});

describe("Zwischen den Abschnitten", () => {
  it("ist fünf Sekunden Ruhe, und niemand kann ihm etwas tun", () => {
    const f = bossFight();
    f.enter(0, { health: 1, wetSeconds: 10 });
    f.stand(33);
    f.shield();
    f.tap({ x: 38, y: 10 });
    expect(f.heard("bossHit").at(-1)).toMatchObject({ isLast: true });
    expect(f.heard("bossSectionEnded")).toMatchObject([{ section: 0, seconds: 5 }]);
    expect(f.boss().mode).toBe("resting");
    f.tap({ x: 38, y: 10 });
    expect(f.heard("bossHit")).toHaveLength(1);
    f.runUntil(() => f.boss().mode === "fighting");
    expect(f.boss()).toMatchObject({ section: 1, health: 140, attacks: 0, crust: { hits: 0 } });
    expect(f.heard("bossSectionStarted")).toMatchObject([{ section: 1 }]);
  });
});

describe("Der zweite Abschnitt", () => {
  const rolling = (x: number, change = {}) => {
    const f = bossFight();
    f.enter(1, { pauseSeconds: 0, ...change });
    f.stand(x);
    f.shield();
    return f;
  };

  it("lässt alles abprallen, solange er zu ist", () => {
    const f = bossFight();
    f.enter(1, { wetSeconds: 10 });
    f.stand(34);
    f.shield();
    f.tap({ x: 38, y: 10 });
    expect(f.heard("bossHit")).toMatchObject([{ glanced: true, damage: 0 }]);
  });

  it("rollt gegen die Säule, hinter der man steht, bricht sie und liegt benommen da", () => {
    const f = rolling(30);
    f.runUntil(() => f.heard("bossBumped").length > 0);
    expect(f.heard("bossBumped")).toMatchObject([{ side: -1, on: "pillar", pillar: 2, counts: true }]);
    expect(f.boss()).toMatchObject({ bumps: 1, pillars: [true, true, false, true, true], action: { phase: "dazed" } });
    expect(f.heard("playerHurt")).toHaveLength(0);
    f.run(3.4);
    expect(f.boss().action.phase).toBe("dazed");
    f.run(0.2);
    expect(f.boss().action.phase).not.toBe("dazed");
  });

  it("überrollt, wer vor der Säule stehen bleibt", () => {
    const f = rolling(34);
    f.patchFighter({ graceSeconds: 0 });
    f.runUntil(() => f.heard("bossBumped").length > 0);
    expect(f.heard("playerHurt")).toMatchObject([{ damage: 18 }]);
  });

  it("prallt am Rand der Arena ab, ohne dass es ihm schadet", () => {
    const f = rolling(30, { pillars: [false, false, false, true, true] });
    f.runUntil(() => f.heard("bossBumped").length > 0);
    expect(f.heard("bossBumped")).toMatchObject([{ on: "wall", counts: false }]);
    expect(f.boss()).toMatchObject({ bumps: 0 });
  });

  it("braucht drei Aufpraller, egal wie stark man trifft", () => {
    for (const [bumps, left] of [[1, 94], [2, 47], [3, 0]] as const) {
      const f = bossFight({ def: { ...testBoss, openAfterAttacks: 99 } });
      f.enter(1, { bumps, wetSeconds: 10, health: left + 5, action: { phase: "dazed", elapsedSeconds: 0 } });
      f.stand(35);
      f.shield();
      f.tap({ x: 38, y: 10 });
      expect(f.boss().health).toBe(left);
    }
  });

  it("lässt eine neue Säule fallen, wenn keine mehr steht", () => {
    const f = rolling(30, { pillars: [false, false, false, false, false] });
    f.run(0.1);
    expect(f.heard("rockLoosened")).toMatchObject([{ seconds: 1 }]);
    const pillar = f.heard("rockLoosened")[0]?.pillar ?? -1;
    expect(pillar).toBeGreaterThanOrEqual(0);
    f.run(1.1);
    expect(f.boss().pillars[pillar]).toBe(true);
    expect(f.boss().pillars.filter(Boolean)).toHaveLength(1);
  });
});

describe("Der dritte Abschnitt", () => {
  it("läuft weg und sucht, was er verloren hat", () => {
    const f = bossFight();
    f.enter(2, { wreckX: 50 });
    f.stand(34);
    f.shield();
    f.run(1);
    expect(f.boss().position.x).toBeGreaterThan(42);
    expect(f.boss().facing).toBe("right");
  });

  it("zwickt nur, wer ihm zu nahe kommt", () => {
    const f = bossFight();
    f.enter(2, { pauseSeconds: 0, wreckX: 38.5 });
    f.stand(25);
    f.shield();
    f.run(3);
    expect(f.heard("bossAnnounced")).toHaveLength(0);
    f.stand(f.boss().position.x - 1.5);
    f.run(0.1);
    expect(f.heard("bossAnnounced")).toMatchObject([{ attack: "pinch" }]);
  });

  it("wird vom Wasser langsam und ruhig", () => {
    const f = bossFight();
    f.enter(2, { pauseSeconds: 0, wreckX: 50, wetSeconds: 10 });
    f.stand(36);
    f.shield();
    f.run(2);
    expect(f.heard("bossAnnounced")).toHaveLength(0);
    expect(f.boss().position.x).toBeLessThan(42);
  });

  it("wird vom ausgelaufenen Becken nass, sobald jemand den Randstein löst", () => {
    const f = bossFight();
    f.patch({ water: { ...f.state().water, pools: [{ surfaceY: 8, cells: [11, 12, 13].flatMap((x) => [8, 9].map((y) => ({ x, y }))) }] } });
    f.enter(2, { wreckX: 17, position: { x: 17, y: FLOOR }, action: { phase: "open", elapsedSeconds: 0 } });
    f.stand(15.5);
    f.shield();
    f.command("a", { type: "takeInHand", hand: "tool" });
    f.runUntil(() => f.heard("tileMined").length > 0, { a: { mine: true, aim: { x: 14.5, y: 9.5 } } });
    f.run(0.5);
    expect(f.heard("bossSoaked")).toHaveLength(1);
  });
});
