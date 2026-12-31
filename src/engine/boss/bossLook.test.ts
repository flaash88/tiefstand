import { describe, expect, it } from "vitest";
import type { BossState } from "../../contracts";
import { FRAMES } from "../../art/boss/limeback";
import { testBoss } from "../../core/testBoss";
import { likelyPictures, pictureOf, poseInSea, type Facts } from "./bossLook";

const boss: BossState = {
  id: "boss-1", boss: "shellback", mode: "fighting", section: 0, health: 120, position: { x: 38, y: 11 }, facing: "left", moving: 0,
  action: { phase: "idle", elapsedSeconds: 0 }, hunts: ["a"], attacks: 0, pauseSeconds: 0, wetSeconds: 0, crust: { hits: 0, brokenSeconds: 0 },
  pillars: [true], bumps: 0, rocks: [], losses: 0, votes: {},
};
const calm: Facts = { sinceHit: Infinity, seconds: 0, way: 0, wasLying: false, impactFrame: 0, sinceBegun: Infinity };
const seen = (change: Partial<BossState>, facts: Partial<Facts> = {}) => pictureOf({ ...boss, ...change }, testBoss, { ...calm, ...facts }, FRAMES);
const act = (phase: BossState["action"]["phase"], elapsedSeconds: number, attack?: string): Pick<BossState, "action"> => ({ action: { phase, elapsedSeconds, ...(attack !== undefined && { attack }) } });

describe("Aussehen im ersten Abschnitt", () => {
  it("verteilt Aufstehen, Ausholen und Zuschlagen über ihre ganze Dauer", () => {
    expect(seen({ mode: "waiting" })?.look.pose).toBe("asleep");
    expect(seen(act("wake", 0))).toMatchObject({ look: { pose: "wake" }, index: 0 });
    expect(seen(act("wake", 0.99))).toMatchObject({ index: FRAMES.wake - 1 });
    expect(seen(act("announce", 0.5, "hammer"))).toMatchObject({ look: { pose: "hammer-announce" }, index: FRAMES["hammer-announce"] / 2 });
    expect(seen(act("attack", 0.1, "sweep"))).toMatchObject({ look: { pose: "sweep" }, index: 2 });
  });

  it("holt danach aus genau der Haltung zurück, in der er zugeschlagen hat", () => {
    expect(seen(act("recover", 0, "sweep"))?.look).toMatchObject({ pose: "recover", after: "sweep" });
    expect(seen(act("open", 0, "hammer"))?.look).toMatchObject({ pose: "open", after: "hammer" });
  });

  it("setzt beim Gehen für zwei Felder Weg einen ganzen Durchgang ein, auch rückwärts", () => {
    expect(seen({ moving: -3 }, { way: 1 })).toMatchObject({ look: { pose: "walk" }, index: FRAMES.walk / 2 });
    expect(seen({ moving: -3 }, { way: -0.5 })).toMatchObject({ index: (FRAMES.walk * 3) / 4 });
  });

  it("zeigt Kruste, Nässe und Treffer", () => {
    expect(seen({})?.look).toMatchObject({ crust: "whole", wet: false, hurt: false });
    expect(seen({ crust: { hits: 2, brokenSeconds: 0 } })?.look.crust).toBe("cracked");
    expect(seen({ crust: { hits: 3, brokenSeconds: 8 } })?.look.crust).toBe("none");
    expect(seen({ crust: { hits: 3, brokenSeconds: 1 } })?.look.crust).toBe("fading");
    expect(seen({ wetSeconds: 9 })?.look).toMatchObject({ crust: "none", wet: true });
    expect(seen({}, { sinceHit: 0.05 })?.look.hurt).toBe(true);
  });

  it("knickt am Ende ein und ruht", () => {
    expect(seen({ mode: "resting", health: 0, ...act("idle", 0.1) })?.look.pose).toBe("kneel");
    expect(seen({ mode: "resting", health: 0, ...act("idle", 3) })?.look.pose).toBe("rest");
  });
});

describe("Aussehen im zweiten Abschnitt", () => {
  const rolled = { section: 1 };

  it("bleibt nach der Ruhe liegen und rollt sich von dort ein, sonst aus dem Stehen", () => {
    expect(seen(rolled, { wasLying: true })?.look.pose).toBe("rest");
    expect(seen({ ...rolled, ...act("announce", 0.2, "roll") }, { wasLying: true })?.look).toMatchObject({ pose: "curl", after: "rest" });
    expect(seen(rolled)?.look.pose).toBe("stand");
    expect(seen({ ...rolled, ...act("announce", 0.2, "roll") })?.look.after).toBeUndefined();
  });

  it("dreht sich auf zwanzig Feldern einmal", () => {
    expect(seen({ ...rolled, ...act("attack", 0.5, "roll") }, { way: 5 })).toMatchObject({ look: { pose: "roll" }, index: FRAMES.roll / 4 });
  });

  it("prallt mit dem letzten Bild des Rollens auf, liegt dann da und trägt die Schäden", () => {
    expect(seen({ ...rolled, bumps: 2, ...act("dazed", 0.1) }, { impactFrame: 7 })?.look).toMatchObject({ pose: "bump", impactFrame: 7, damage: 2 });
    expect(seen({ ...rolled, bumps: 2, ...act("dazed", 1.5) }, { impactFrame: 7 })?.look).toEqual({ pose: "dazed", inSea: false, crust: "whole", wet: false, hurt: false, damage: 2 });
    expect(seen({ ...rolled, bumps: 9, ...act("dazed", 3.49) })).toMatchObject({ look: { damage: 3 }, index: FRAMES.dazed - 1 });
  });

  it("steht nach dem Aufprall an der Wand schnell wieder auf", () => {
    expect(seen({ ...rolled, ...act("recover", 0.1, "roll") })?.look.pose).toBe("bump");
    const late = seen({ ...rolled, ...act("recover", 0.49, "roll") });
    expect(late).toMatchObject({ look: { pose: "dazed" }, index: FRAMES.dazed - 1 });
  });

  it("bricht am Ende auseinander, dann kauert er zwischen den Stücken", () => {
    const over = { section: 1, mode: "resting", bumps: 3, wreckX: 30 } as const;
    expect(seen({ ...over, ...act("idle", 0.2) })?.look.pose).toBe("burst");
    expect(seen({ ...over, ...act("idle", 3) })?.look).toMatchObject({ pose: "bare-cower", crust: "none" });
  });
});

describe("Aussehen im dritten Abschnitt", () => {
  const bare = { section: 2, wreckX: 30, crust: null } as const;

  it("steht erst auf, läuft, watet und zwickt", () => {
    expect(seen(bare, { wasLying: true })?.look).toMatchObject({ pose: "bare-recover", after: "rest", crust: "none" });
    expect(seen({ ...bare, moving: 6 }, { wasLying: true })?.look.pose).toBe("bare-run");
    expect(seen(bare)?.look.pose).toBe("bare");
    expect(seen({ ...bare, moving: 1, wetSeconds: 5 })?.look.pose).toBe("bare-wade");
    expect(seen({ ...bare, wetSeconds: 5 })?.look.pose).toBe("bare-calm");
    expect(seen({ ...bare, ...act("announce", 0.1, "pinch") })?.look.pose).toBe("bare-announce");
    expect(seen({ ...bare, ...act("attack", 0.1, "pinch") })?.look.pose).toBe("bare-attack");
    expect(seen({ ...bare, ...act("recover", 0.1, "pinch") })?.look).toEqual({ pose: "bare-recover", inSea: false, crust: "none", wet: false, hurt: false });
    expect(seen({ ...bare, ...act("open", 0.1, "pinch") })?.look.pose).toBe("bare-open");
  });

  it("kauert, bis entschieden ist", () => {
    expect(seen({ ...bare, mode: "yielded" })?.look.pose).toBe("bare-cower");
    const slain = (sinceBegun: number) => seen({ ...bare, mode: "settled", fate: "slay" }, { sinceBegun });
    expect(slain(0)).toMatchObject({ look: { pose: "gone" }, index: 0 });
    // Wer später dazukommt, sieht nur noch, was übrig blieb.
    expect(slain(Infinity)?.index).toBe(FRAMES.gone - 1);
  });

  it("legt sich das neue Haus auf, trägt es heim und verschwindet im Wasser", () => {
    const led = (sinceBegun: number, moving = 0) => seen({ ...bare, mode: "leading", fate: "release", moving }, { sinceBegun });
    expect(led(0)).toMatchObject({ look: { pose: "house" }, index: 0 });
    expect(led(2, 2)?.look.pose).toBe("home-walk");
    expect(led(2)?.look.pose).toBe("home");
    expect(seen({ ...bare, mode: "settled", fate: "release" }, { sinceBegun: 1 })?.look.pose).toBe("home-walk");
    expect(seen({ ...bare, mode: "settled", fate: "release" })).toBeNull();
  });
});

describe("Im Meer", () => {
  it("steht ruhig auf und legt sich genauso wieder hin", () => {
    let state = { up: 0, peekSince: null as number | null };
    const go = (pose: "asleep" | "graze", seconds: number, isWatched = false) => {
      const next = poseInSea(pose, isWatched, state, seconds, 0.25, 0, FRAMES);
      state = next.state;
      return next;
    };
    expect(go("asleep", 0).look.pose).toBe("asleep");
    const rising = [1, 2, 3].map((i) => go("graze", i / 4));
    expect(rising.map(({ look }) => look.pose)).toEqual(["rise", "rise", "rise"]);
    expect(rising.map(({ index }) => index)).toEqual([2, 5, 7]);
    expect(go("graze", 1).look).toMatchObject({ pose: "graze", inSea: true, crust: "none" });
    expect(go("asleep", 1.25)).toMatchObject({ look: { pose: "rise" }, index: 7 });
  });

  it("schaut heraus, wenn jemand in der Nähe ist, und zieht sich erst nach einem ganzen Durchgang zurück", () => {
    let state = { up: 0, peekSince: null as number | null };
    const go = (seconds: number, isWatched: boolean) => {
      const next = poseInSea("asleep", isWatched, state, seconds, 0.1, 0, FRAMES);
      state = next.state;
      return next;
    };
    expect(go(5, true)).toMatchObject({ look: { pose: "peek" }, index: 0 });
    expect(go(6, false).look.pose).toBe("peek");
    expect(go(9, false).look.pose).toBe("asleep");
  });
});

it("nennt für jeden Abschnitt zuerst, was gleich gebraucht wird, und nur Bilder, die es gibt", () => {
  for (const section of [0, 1, 2]) {
    const wishes = likelyPictures({ ...boss, section, ...(section === 2 && { wreckX: 30, crust: null }) }, testBoss, FRAMES);
    expect(wishes.length).toBeGreaterThan(20);
    for (const { look, index } of wishes) expect(index).toBeLessThan((FRAMES as Record<string, number>)[look.pose] ?? 0);
  }
  expect(likelyPictures(boss, testBoss, FRAMES)[0]?.look.pose).toBe("wake");
});
