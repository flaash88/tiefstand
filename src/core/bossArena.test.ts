import { describe, expect, it } from "vitest";
import { bossFight, FLOOR, testBoss } from "./testBoss";

describe("Scheitern", () => {
  const fall = (section: number, difficulty: "normal" | "harsh" = "normal") => {
    const f = bossFight();
    f.enter(section, { health: 50, pillars: [false, true, true, true, true], losses: 1 });
    f.patchFighter({ health: 0, difficulty });
    f.stand(30);
    f.patchPlayer("a", { gathered: { counts: { claw: 2 } }, inventory: { counts: { ...f.counts(), claw: 2 } }, blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 1 } });
    f.runUntil(() => f.heard("playerWokeUp").length > 0);
    f.step();
    return f;
  };

  it("beginnt beim erreichten Abschnitt neu, mit vollem Leben und allen Säulen", () => {
    const f = fall(1);
    expect(f.boss()).toMatchObject({ mode: "waiting", section: 1, health: 140, losses: 2, position: { x: 38.5, y: FLOOR }, pillars: [true, true, true, true, true] });
    expect(f.heard("bossWaits")).toMatchObject([{ section: 1, isLoss: true, losses: 2 }]);
  });

  it("beginnt auf Rau wieder ganz von vorn", () => {
    expect(fall(1, "harsh").boss()).toMatchObject({ mode: "waiting", section: 0, health: 120 });
  });

  it("lässt das Bündel vor dem Eingang liegen", () => {
    expect(fall(1).heard("bundleDropped")).toMatchObject([{ position: { x: 7.5, y: FLOOR } }]);
  });

  it("geht zu zweit weiter, solange noch jemand steht", () => {
    const f = bossFight({ ids: ["a", "b"] });
    f.enter(1, { health: 50 });
    f.stand(30);
    f.stand(28, "b");
    f.shield("b");
    f.patchPlayer("a", { blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 1 } });
    f.run(1.5);
    expect(f.boss()).toMatchObject({ mode: "fighting", health: 50 });
  });
});

describe("Die Arena verlassen", () => {
  it("lässt ihn warten, und wer gleich zurückkommt, kämpft weiter", () => {
    const f = bossFight();
    f.enter(1, { health: 50, pauseSeconds: 0 });
    f.stand(5);
    f.run(3);
    expect(f.boss()).toMatchObject({ mode: "fighting", health: 50 });
    expect(f.heard("bossAnnounced")).toHaveLength(0);
    f.stand(20);
    f.step();
    expect(f.boss().absentSeconds ?? 0).toBe(0);
  });

  it("setzt nach einer Weile nur den Abschnitt zurück und zählt nicht als Niederlage", () => {
    const f = bossFight();
    f.enter(1, { health: 50 });
    f.stand(5);
    f.run(10.2);
    expect(f.boss()).toMatchObject({ mode: "waiting", section: 1, health: 140, losses: 0 });
    expect(f.heard("bossWaits")).toMatchObject([{ isLoss: false }]);
  });
});

describe("Bauen in der Arena", () => {
  const built = [{ x: 30, y: 7, tile: "plank", by: "a", day: 1 }];

  it("gibt beim Neubeginn alles zurück und stellt den losen Stein und das Wasser wieder her", () => {
    const f = bossFight();
    f.enter(1);
    f.patch({ tileChanges: [...built, { x: 14, y: 9, tile: null, day: 1 }, { x: 5, y: 7, tile: "plank", day: 1 }] });
    f.stand(5);
    f.run(10.2);
    expect(f.state().tileChanges).toEqual([{ x: 5, y: 7, tile: "plank", day: 1 }]);
    expect(f.counts().plank).toBe(1);
    expect(f.heard("buildingsReturned")).toMatchObject([{ player: "a", items: [{ item: "plank", count: 1 }], cells: [{ x: 30, y: 7 }] }]);
    expect(f.state().water.pools).toMatchObject([{ surfaceY: 8 }]);
    expect([f.world().isWet(12, 9), f.world().isSolid(14, 9)]).toEqual([true, true]);
  });

  it("merkt sich nur dort, wer gebaut hat", () => {
    const f = bossFight();
    f.give("a", { plank: 5 });
    f.command("a", { type: "takeInHand", hand: "tool" });
    f.command("a", { type: "selectPlaceable", item: "plank" });
    f.stand(18);
    f.step({ a: { build: true, aim: { x: 19.5, y: 10.5 } } });
    f.stand(4);
    f.step();
    f.step({ a: { build: true, aim: { x: 5.5, y: 10.5 } } });
    expect(f.state().tileChanges).toMatchObject([{ x: 19, by: "a" }, { x: 5 }]);
    expect(f.state().tileChanges[1]).not.toHaveProperty("by");
  });

  it("löst, wogegen er im Rollen stößt, ohne es zu zerstören", () => {
    const f = bossFight();
    f.enter(1, { pauseSeconds: 0 });
    f.patch({ tileChanges: [{ x: 35, y: 10, tile: "plank", by: "a", day: 1 }] });
    f.stand(30);
    f.shield();
    f.runUntil(() => f.heard("bossBumped").length > 0);
    expect(f.state().tileChanges).toEqual([]);
    expect(f.counts().plank).toBe(1);
  });

  it("geht nicht dicht neben einem, der gerade angreift", () => {
    const f = bossFight();
    f.give("a", { plank: 5 });
    f.command("a", { type: "takeInHand", hand: "tool" });
    f.command("a", { type: "selectPlaceable", item: "plank" });
    f.enter(0, { action: { phase: "announce", elapsedSeconds: 0, attack: "sweep" } });
    f.stand(31);
    f.step({ a: { aim: { x: 32.5, y: 10.5 } } });
    expect(f.focus().buildPreview).toMatchObject({ problem: "enemyNear" });
  });
});

describe("Die Wahl", () => {
  const yielded = (ids?: readonly string[]) => {
    const f = bossFight({ ids });
    f.enter(2, { health: 1 });
    f.stand(36);
    f.shield();
    f.tap({ x: 38, y: 10 });
    return f;
  };
  const house = Array.from({ length: 6 }, (_, i) => ({ x: 42 + i, y: 8, tile: "plank", by: "a", day: 1 }));

  it("beginnt erst nach dem Kampf, und er nimmt keinen Schaden mehr", () => {
    const f = yielded();
    expect(f.heard("bossYielded")).toHaveLength(1);
    expect(f.boss()).toMatchObject({ mode: "yielded", health: 0 });
    const before = f.heard("bossHit").length;
    f.tap({ x: 38, y: 10 });
    expect(f.heard("bossHit")).toHaveLength(before);
    f.run(30);
    expect(f.boss().mode).toBe("yielded");
  });

  it("geht vorher und von draußen nicht", () => {
    const f = bossFight();
    f.stand(18);
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    f.command("a", { type: "chooseFate", boss: "nobody", fate: "slay" });
    f.enter(2, { mode: "yielded" });
    f.stand(5);
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    expect(f.rejections()).toEqual(["notReady", "unknownId", "wrongPlace"]);
  });

  it("erlegt ihn, bringt sein Stück und bleibt im Gedächtnis", () => {
    const f = yielded();
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    f.step();
    expect(f.boss()).toMatchObject({ mode: "settled", fate: "slay" });
    expect(f.state().progress.decisions).toEqual({ shellback: "slain" });
    expect(f.state().progress.memories).toMatchObject([{ decision: "shellback", option: "slain", players: ["a"] }]);
    expect(f.counts().plate).toBe(1);
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "release" });
    expect(f.rejections()).toEqual(["alreadyDone"]);
  });

  it("wartet mit dem Heimweg, bis sein neues Haus fertig ist", () => {
    const f = yielded();
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "release" });
    f.patch({ tileChanges: house.slice(0, 5) });
    f.step();
    expect(f.boss().mode).toBe("yielded");
    expect(f.focus().boss?.house).toEqual({ built: 5, needed: 6 });
    f.patch({ tileChanges: [...house, { x: 20, y: 7, tile: "plank", by: "a", day: 1 }] });
    f.step();
    expect(f.boss()).toMatchObject({ mode: "leading", fate: "release" });
    expect(f.state().tileChanges).toEqual([]);
    expect(f.counts().plank).toBe(1);
    expect(f.state().progress.decisions).toEqual({ shellback: "released" });
  });

  it("folgt jemandem zum Wasser und lässt dort sein Stück da", () => {
    const f = yielded();
    f.setBoss({ mode: "leading", fate: "release" });
    f.stand(30);
    f.run(2);
    const start = f.boss().position.x;
    expect(f.boss().moving).toBe(0);
    f.stand(43);
    f.run(1);
    expect(f.boss().position.x).toBeGreaterThan(start + 1);
    f.stand(59);
    f.runUntil(() => f.boss().position.x > 50, {});
    f.runUntil(() => f.boss().mode === "settled");
    expect(f.heard("bossSettled")).toMatchObject([{ fate: "release" }]);
    expect(f.counts()["old-claw"]).toBe(1);
  });

  it("braucht zu zweit beide, und wer loslässt, zieht zurück", () => {
    const f = yielded(["a", "b"]);
    f.stand(35, "b");
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    f.run(1);
    expect(f.boss().mode).toBe("yielded");
    f.command("b", { type: "chooseFate", boss: "boss-1", fate: "release" });
    f.run(1);
    expect(f.boss().mode).toBe("yielded");
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: null });
    f.command("b", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    f.run(1);
    expect(f.boss().mode).toBe("yielded");
    f.command("a", { type: "chooseFate", boss: "boss-1", fate: "slay" });
    f.step();
    expect(f.boss().mode).toBe("settled");
    expect(f.heard("bossVoteChanged").map(({ fate }) => fate)).toEqual(["slay", "release", null, "slay", "slay"]);
    expect([f.counts("a").plate, f.counts("b").plate]).toEqual([1, 1]);
  });
});

it("kämpft für denselben Startwert immer gleich", () => {
  const play = () => {
    const f = bossFight();
    f.stand(31);
    f.shield();
    f.run(20);
    return f.state();
  };
  expect(play()).toEqual(play());
  expect(testBoss.sections).toHaveLength(3);
});
