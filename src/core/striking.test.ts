import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../contracts";
import { pourPath } from "./pouring";
import { isCrusted } from "./stranded";
import { fight, fightContent, stranded } from "./testCombat";

const hall = fightContent([...Array.from({ length: 4 }, () => ".".repeat(30)), "#".repeat(30)], { x: 10, y: 3 });
/** Dieselbe Halle, aber sie sehen die Figur. */
const sighted = { ...hall, species: (hall.species ?? []).map((def) => ({ ...def, sight: 10 })) };
const soft = { crust: { hits: 0, brokenSeconds: 99 } };

describe("Treffer", () => {
  it("rechnet Schaden, Schwachstelle und Kruste in dieser Reihenfolge und rundet erst am Schluss", () => {
    const left = (change: object, x = 12) => {
      const g = fight([stranded("crab", x, 4, change)]);
      g.tap();
      return [g.actor()?.health, g.heard("strandedHit")[0]] as const;
    };
    expect(left(soft)).toMatchObject([30, { damage: 10, crusted: false, weakSpot: false, isLast: false, weapon: "hook", heavy: false }]);
    expect(left({})).toMatchObject([37, { crusted: true }]);
    // Sie schaut weg: von hinten.
    expect(left({ ...soft, facing: "right" })).toMatchObject([25, { weakSpot: true }]);
    // 40 − 10 × 1,5 × 0,3 = 35,5
    expect(left({ facing: "right" })[0]).toBe(36);
  });

  it("der Rücken zählt erst, wenn man wirklich hinter ihr steht und nicht noch halb in ihr", () => {
    const isWeak = (x: number, facing: "left" | "right") => {
      const g = fight([stranded("crab", x, 4, { ...soft, facing })]);
      g.tap();
      return g.heard("strandedHit")[0]?.weakSpot;
    };
    expect(isWeak(10.7, "right")).toBe(false);
    expect(isWeak(11.1, "right")).toBe(true);
    expect(isWeak(11.1, "left")).toBe(false);
  });

  it("eine fliehende Krabbe trifft man von vorn", () => {
    const g = fight([stranded("crab", 11.8, 4, { wetSeconds: 15, coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], sighted);
    g.run(0.2);
    g.tap();
    expect(g.heard("strandedHit")).toMatchObject([{ weakSpot: false }]);
  });

  it("trifft jeden nur einmal je Schlag, aber alle in Reichweite", () => {
    const g = fight([stranded("crab", 12, 4, soft), stranded("star", 13, 4, { id: "star-1" }), stranded("urchin", 15.5, 4, { id: "fern" })]);
    g.tap();
    expect(g.heard("strandedHit").map(({ actor }) => actor)).toEqual(["crab-1", "star-1"]);
    expect(g.heard("attackMissed")).toEqual([]);
  });

  it("trifft nicht hinter dem Rücken und nicht durch Fels", () => {
    const behind = fight([stranded("crab", 9, 4)]);
    behind.tap();
    expect(behind.heard("strandedHit")).toEqual([]);
    const wall = fightContent(["....................", "...........#........", "...........#........", "...........#........", "####################"], { x: 9, y: 3 });
    const blocked = fight([stranded("crab", 12.6, 4)], wall);
    blocked.tap();
    expect(blocked.heard("strandedHit")).toEqual([]);
  });

  it("stößt zurück", () => {
    const g = fight([stranded("crab", 12, 4)]);
    g.tap();
    g.run(0.5);
    expect(g.actor()?.position.x).toBeGreaterThan(12.4);
    expect(g.actor()?.velocity.x).toBe(0);
  });

  it("zielt ohne Maus auf den Nächsten vor der Figur, auch schräg", () => {
    const ceiling = fightContent(["####################", "....................", "....................", "....................", "####################"], { x: 10, y: 3 });
    const g = fight([stranded("star", 11.5, 1.6)], ceiling);
    g.tap();
    expect(g.heard("strandedHit")).toHaveLength(1);
  });

  it("wirkt mit einem stärkenden Gericht stärker", () => {
    const g = fight([stranded("crab", 12, 4, soft)]);
    g.patchFighter({ boost: { food: "soup", secondsLeft: 10 } });
    g.tap();
    expect(g.actor()?.health).toBe(20);
  });
});

describe("Schlag gegen Fels", () => {
  const wall = fightContent(["....................", "...........k........", "...........k........", "...........k........", "####################"], { x: 9, y: 3 });
  it("meldet, wo er trifft und was dort ist, nur wenn niemand dazwischen steht", () => {
    const g = fight([], wall);
    g.tap({ x: 13, y: 3 });
    expect(g.heard("groundStruck")).toMatchObject([{ weapon: "hook", heavy: false, tile: "chalk" }]);
    expect(g.heard("groundStruck")[0]?.at.x).toBeCloseTo(11, 0);
    const free = fight();
    free.tap();
    expect(free.heard("groundStruck")).toEqual([]);
    const guarded = fight([stranded("crab", 10.4, 4)], wall);
    guarded.tap();
    expect(guarded.heard("groundStruck")).toEqual([]);
  });

  it("der schwere Hammer trifft den Boden vor den Füßen", () => {
    const g = fight();
    g.command("a", { type: "equip", item: "hammer" });
    g.hold();
    expect(g.heard("groundStruck")).toMatchObject([{ heavy: true, at: { y: 4 }, tile: "rock" }]);
    expect(g.heard("groundStruck")[0]?.at.x).toBeGreaterThan(11);
  });
});

describe("Besiegt", () => {
  it("ist weg, lässt ein Stück zurück und wird gemerkt", () => {
    const g = fight([stranded("crab", 12, 4, { ...soft, health: 5, spawn: "bucht" })]);
    g.tap();
    expect(g.actor()).toBeUndefined();
    expect(g.heard("strandedHit")[0]?.isLast).toBe(true);
    expect(g.heard("strandedSettled")).toMatchObject([{ actor: "crab-1", outcome: "defeated" }]);
    expect(g.heard("itemCollected")).toEqual([{ player: "a", item: "claw", count: 1, source: "loot", at: { x: 12, y: 3.6 } }]);
    expect(g.state().progress.encounters).toEqual([{ spawn: "bucht", outcome: "defeated", day: 1 }]);
  });

  it("wer die Schwäche ausgenutzt hat, bekommt zwei, auch wenn der letzte Treffer woanders sitzt", () => {
    const g = fight([stranded("crab", 12, 4, { ...soft, health: 20, facing: "right" })]);
    g.tap();
    g.patch({ actors: [{ ...g.actor()!, facing: "left" }] });
    g.tap();
    expect(g.counts().claw).toBe(2);
  });
});

describe("Schwere Schläge", () => {
  it("der Hammer bricht die Kruste, wirft um und trifft rundherum, der brechende Schlag zählt noch auf die Kruste", () => {
    const g = fight([stranded("crab", 9, 4, { facing: "right" }), stranded("urchin", 12, 4)]);
    g.command("a", { type: "equip", item: "hammer" });
    g.hold();
    expect(g.actor("crab-1")).toMatchObject({ health: 31, action: { phase: "down" } });
    expect(isCrusted(g.actor("crab-1")!)).toBe(false);
    expect(g.actor("urchin-1")?.crust?.hits).toBe(1);
    expect(isCrusted(g.actor("urchin-1")!)).toBe(true);
    expect(g.heard("crustChanged").map(({ actor, change }) => [actor, change])).toEqual([["crab-1", "broken"], ["urchin-1", "cracked"]]);
    expect(g.heard("strandedDowned")).toHaveLength(2);
  });

  it("wer umgeworfen war, steht wieder auf und ist danach vier Sekunden dagegen gefeit", () => {
    const g = fight([stranded("urchin", 12, 4)]);
    g.command("a", { type: "equip", item: "hammer" });
    g.hold();
    g.runUntil(() => g.actor()?.action.phase === "idle");
    expect(g.actor()?.steadySeconds).toBeCloseTo(4, 1);
    g.patch({ actors: [{ ...g.actor()!, position: { x: 12, y: 4 } }] });
    g.hold();
    expect(g.heard("strandedDowned")).toHaveLength(1);
    expect(g.heard("strandedHit")).toHaveLength(2);
  });

  it("wer schon liegt, bleibt nicht länger liegen, auch wenn man ihn ohne Pause trifft", () => {
    // Nass schadet ihm der Haken nicht, er kommt nur mit.
    const g = fight([stranded("crab", 12, 4, { wetSeconds: 15 })]);
    const lying: number[] = [0];
    for (let i = 0; i < Math.round(8 / STEP_SECONDS); i++) {
      // Immer wieder schwer, so schnell es geht.
      const { action } = g.fighter();
      g.step({ a: { mine: action?.kind !== "attack" || action.phase === "windup" } });
      const last = lying.length - 1;
      if (g.actor()?.action.phase === "down") lying[last] = (lying[last] ?? 0) + STEP_SECONDS;
      else if (lying[last] !== 0) lying.push(0);
    }
    expect(g.heard("strandedHit").length).toBeGreaterThan(5);
    expect(lying.length).toBeGreaterThan(1);
    // Umgeworfen liegt man in diesen Tests eine Sekunde.
    expect(Math.max(...lying)).toBeLessThan(1.1);
  });

  it("der Haken holt auch einen heran, der schon liegt", () => {
    const g = fight([stranded("crab", 13, 4, { action: { phase: "down", elapsedSeconds: 0, target: null } })]);
    g.hold();
    g.run(0.3);
    expect(g.actor()!.position.x).toBeLessThan(12.5);
  });

  it("der Haken holt heran", () => {
    const g = fight([stranded("crab", 13, 4)]);
    g.hold();
    g.run(1);
    expect(g.actor()?.position.x).toBeLessThan(12);
    expect(g.actor()?.position.x).toBeGreaterThan(11);
  });

  it("der Haken holt den Seestern von der Decke, und unten ist er verwundbar", () => {
    const ceiling = fightContent(["####################", "....................", "....................", "....................", "####################"], { x: 10, y: 3 });
    const g = fight([stranded("star", 11.5, 1.6, { health: 40 })], ceiling);
    g.run(0.5);
    expect(g.actor()?.position.y).toBe(1.6);
    g.hold({ x: 11.5, y: 1.3 });
    expect(g.heard("strandedHit")[0]?.weakSpot).toBe(false);
    g.run(0.2);
    expect(g.actor()?.position.y).toBeCloseTo(4);
    g.tap({ x: 11.5, y: 3.7 });
    expect(g.heard("strandedHit")[1]?.weakSpot).toBe(true);
  });
});

describe("Schwerer Haken", () => {
  const wet = { wetSeconds: 15 };

  it.each([["trocken", {}], ["nass", wet]])("zieht %s heran und wirft um", (_, change) => {
    const g = fight([stranded("crab", 13, 4, change)]);
    g.hold();
    expect(g.actor()?.action.phase).toBe("down");
    expect(g.heard("strandedHit")).toMatchObject([{ tug: "pulled" }]);
    g.run(0.4);
    expect(g.actor()?.position.x).toBeLessThan(12);
    expect(g.actor()?.action.phase).toBe("down");
  });

  it("schadet Nassen beim Ziehen nicht, Trockenen schon", () => {
    const damageOf = (change: object) => {
      const g = fight([stranded("crab", 13, 4, change)]);
      g.hold();
      return g.heard("strandedHit")[0]?.damage;
    };
    expect(damageOf(wet)).toBe(0);
    expect(damageOf(soft)).toBe(12);
  });

  it.each(["crab", "star", "urchin"])("danach zählt bei %s jeder Treffer als Schwachstelle, auch von vorn, und nur solange er liegt", (species) => {
    const g = fight([stranded(species, 12.5, 4, { ...wet, health: 200 })]);
    g.hold();
    g.tap();
    g.runUntil(() => g.actor()?.action.phase === "idle");
    g.run(0.5);
    g.tap();
    expect(g.heard("strandedHit")).toMatchObject([{ damage: 0 }, { damage: 15, weakSpot: true }, { damage: 10, weakSpot: false }]);
  });

  it("legt auch offen, wer schon vom Hammer liegt, aber nicht länger", () => {
    const g = fight([stranded("crab", 12.5, 4, { ...wet, action: { phase: "down", elapsedSeconds: 0.2, target: null } })]);
    g.runUntil(() => g.heard("strandedHit").length > 0, { a: { mine: true } });
    expect(g.actor()?.action.elapsedSeconds).toBeGreaterThan(0.5);
    expect(g.actor()?.action.isExposed).toBe(true);
  });

  it("vom Hammer umgeworfen zählt bei der Krabbe weiter nur der Rücken", () => {
    const g = fight([stranded("crab", 12, 4, { ...wet, action: { phase: "down", elapsedSeconds: 0, target: null } })]);
    g.tap();
    expect(g.actor()?.action.phase).toBe("down");
    expect(g.heard("strandedHit").at(-1)).toMatchObject({ weakSpot: false });
  });

  it("doppelte Beute gibt es bei der Krabbe weiter nur für den Rücken", () => {
    const g = fight([stranded("crab", 12.5, 4, { ...wet, health: 15 })]);
    g.hold();
    g.run(0.3);
    g.tap();
    expect(g.heard("strandedHit").at(-1)).toMatchObject({ weakSpot: true, isLast: true });
    expect(g.counts().claw).toBe(1);
  });

  it("wer eben erst lag, stemmt sich dagegen: kein Zug, kein Umwerfen, und es wird gemeldet", () => {
    const g = fight([stranded("crab", 13, 4, { ...wet, steadySeconds: 3 })]);
    g.hold();
    g.run(0.4);
    expect(g.heard("strandedHit")).toMatchObject([{ tug: "braced", damage: 0 }]);
    expect(g.actor()?.position.x).toBe(13);
    expect(g.actor()?.action.phase).toBe("idle");
  });

  it("andere Schläge melden keinen Zug", () => {
    const g = fight([stranded("crab", 12, 4)]);
    g.tap();
    expect(g.heard("strandedHit")[0]?.tug).toBeUndefined();
  });

  it.each([["trocken", 0], ["nass", 99]])("hält %s niemanden dauerhaft am Boden: Zwischen zwei Zügen steht er vier Sekunden", (_, wetSeconds) => {
    const g = fight([stranded("crab", 12, 4, { wetSeconds, health: 9999 })]);
    const phases: { lies: boolean; seconds: number }[] = [];
    for (let i = 0; i < Math.round(20 / STEP_SECONDS); i++) {
      const { action } = g.fighter();
      g.step({ a: { mine: action?.kind !== "attack" || action.phase === "windup" } });
      const lies = g.actor()?.action.phase === "down";
      const last = phases.at(-1);
      if (last?.lies === lies) last.seconds += STEP_SECONDS;
      else phases.push({ lies, seconds: STEP_SECONDS });
    }
    const whole = phases.slice(1, -1);
    expect(whole.length).toBeGreaterThan(4);
    expect(Math.max(...whole.filter(({ lies }) => lies).map(({ seconds }) => seconds))).toBeLessThan(1.1);
    expect(Math.min(...whole.filter(({ lies }) => !lies).map(({ seconds }) => seconds))).toBeGreaterThan(3.9);
  });
});

describe("Harpune", () => {
  const armed = (...args: Parameters<typeof fight>) => {
    const g = fight(...args);
    g.command("a", { type: "takeInHand", hand: "ranged" });
    return g;
  };

  it("fliegt nicht weiter, wenn man sie weglegt, sonst flögen zu zweit zwei aus einer", () => {
    const g = armed([]);
    g.step({ a: { mine: true, aim: { x: 18, y: 3.5 } } });
    g.run(0.25, { a: { aim: { x: 18, y: 3.5 } } });
    expect(g.state().projectiles).toHaveLength(1);
    g.throwAway("harpoon");
    expect(g.state().projectiles).toEqual([]);
  });

  it("fliegt, trifft aus der Ferne und kommt nach ihrem Takt zurück", () => {
    const g = armed([stranded("crab", 18, 4, soft)]);
    g.step({ a: { mine: true, aim: { x: 18, y: 3.5 } } });
    g.run(0.25, { a: { aim: { x: 18, y: 3.5 } } });
    expect(g.state().projectiles).toMatchObject([{ kind: "harpoon", player: "a", isReturning: false }]);
    expect(g.actor()?.health).toBe(40);
    g.run(0.4);
    expect(g.actor()?.health).toBe(22);
    const steps = g.runUntil(() => g.fighter().action === null);
    expect(0.65 + steps / 60).toBeCloseTo(1.4, 1);
    expect(g.state().projectiles).toEqual([]);
  });

  it("trifft unter zwei Feldern nur halb so stark", () => {
    const g = armed([stranded("crab", 12, 4, soft)]);
    g.tap({ x: 12, y: 3.5 });
    expect(g.actor()?.health).toBe(31);
  });

  it("bleibt im Fels stecken, kommt trotzdem zurück und meldet den Fehlschlag", () => {
    const g = armed([stranded("crab", 16, 4)], fightContent(["....................", "....................", "..............#.....", "..............#.....", "####################"], { x: 10, y: 3 }));
    g.tap({ x: 16, y: 3.2 });
    expect(g.heard("strandedHit")).toEqual([]);
    expect(g.heard("projectileLanded")).toMatchObject([{ projectile: "harpoon" }]);
    expect(g.heard("attackMissed")).toHaveLength(1);
    expect(g.state().projectiles).toEqual([]);
  });

  it("reicht zehn Felder weit", () => {
    const g = armed([stranded("crab", 23, 4)]);
    g.tap({ x: 23, y: 3.6 });
    expect(g.heard("strandedHit")).toEqual([]);
  });

  it("schwer hält sie den Getroffenen zwei Sekunden fest, danach ist er gefeit", () => {
    const g = armed([stranded("crab", 15, 4)]);
    g.step({ a: { mine: true, aim: { x: 15, y: 3.5 } } });
    const isCaught = () => g.state().projectiles?.some((shot) => shot.kind === "harpoon" && shot.caught === "crab-1") ?? false;
    g.runUntil(isCaught, { a: { mine: true, aim: { x: 15, y: 3.5 } } });
    g.run(1.8);
    expect(g.actor()?.action.phase).toBe("down");
    g.run(0.5);
    expect(g.actor()?.action.phase).toBe("idle");
    expect(g.actor()?.steadySeconds).toBeGreaterThan(3);
  });

  it("kommt zurück, sobald der Getroffene an der Leine gerettet ist", () => {
    const g = armed([stranded("crab", 15, 4)]);
    const input = { a: { mine: true, aim: { x: 15, y: 3.5 } } };
    g.runUntil(() => g.state().projectiles?.some((shot) => shot.kind === "harpoon" && shot.caught !== null) ?? false, input);
    g.patch({ water: { ...g.state().water, pools: [{ cells: [14, 15, 16].map((x) => ({ x, y: 3 })), surfaceY: 3 }] } });
    g.runUntil(() => g.actor()?.isRescued === true);
    g.run(2);
    expect(g.state().projectiles).toEqual([]);
    expect(g.actor()?.isRescued).toBe(true);
    g.press("a", { mine: true });
    g.run(0.4);
    expect(g.state().projectiles).toHaveLength(1);
  });

  it("zwei Harpunen im selben Tier kommen beide zurück", () => {
    const g = fight([stranded("crab", 15, 4)], undefined, ["a", "b"]);
    for (const id of ["a", "b"]) g.command(id, { type: "takeInHand", hand: "ranged" });
    const input = { mine: true, aim: { x: 15, y: 3.5 } };
    const caught = () => g.state().projectiles?.filter((shot) => shot.kind === "harpoon" && shot.caught !== null).length ?? 0;
    g.runUntil(() => caught() === 1, { a: input });
    g.runUntil(() => caught() === 2, { b: input });
    g.run(5);
    expect(g.state().projectiles).toEqual([]);
  });

  it("lässt einen ausweichen, während sie unterwegs ist, aber nicht noch einmal schießen", () => {
    const g = armed();
    g.press("a", { mine: true });
    g.run(0.4);
    g.press("a", { dodge: true });
    expect(g.fighter().action?.kind).toBe("dodge");
    g.run(0.4);
    g.press("a", { mine: true });
    expect(g.state().projectiles).toHaveLength(1);
    expect(g.fighter().action).toBeNull();
  });

  it("zeigt beim Ausholen, wohin sie fliegt", () => {
    const g = armed();
    expect(g.focus().trajectory).toBeNull();
    g.step({ a: { mine: true, aim: { x: 18, y: 3 } } });
    g.step({ a: { mine: true, aim: { x: 18, y: 3 } } });
    expect(g.focus().trajectory?.at(-1)?.x).toBeGreaterThan(18);
  });
});

describe("Schöpfeimer", () => {
  const basin = fightContent(["..............", "..............", "..............", "..............", "####..########", "##############"], { x: 6, y: 3 });
  const withPool = (...args: Parameters<typeof fight>) => {
    const g = fight(args[0], basin);
    g.patch({ water: { ...g.state().water, pools: [{ surfaceY: 4, cells: [{ x: 4, y: 4 }, { x: 5, y: 4 }] }] } });
    return g;
  };
  const pool = { x: 5.5, y: 4.5 };

  it("füllt sich am Wasser, reicht für zwei Güsse, und halb voll füllt man nach, wenn man aufs Wasser zielt", () => {
    const g = withPool();
    g.press("a", { build: true, aim: pool });
    g.run(0.55, { a: { aim: pool } });
    expect(g.fighter().charges).toEqual({ bucket: 2 });
    g.press("a", { build: true, aim: { x: 9, y: 3 } });
    g.run(0.5);
    expect(g.fighter().charges).toEqual({ bucket: 1 });
    g.press("a", { build: true, aim: pool });
    g.run(0.55, { a: { aim: pool } });
    expect(g.heard("gadgetFilled")).toHaveLength(2);
    expect(g.heard("waterPoured")).toHaveLength(1);
  });

  it("füllt sich nicht weiter, wenn man ihn dabei weglegt", () => {
    const g = withPool();
    g.press("a", { build: true, aim: pool });
    g.run(0.2, { a: { aim: pool } });
    g.throwAway("bucket");
    expect(g.fighter().action).toBeNull();
    g.run(0.5, { a: { aim: pool } });
    expect(g.heard("gadgetFilled")).toEqual([]);
  });

  it("füllt sich leer an jedem Wasser in Reichweite, egal wohin man zielt", () => {
    const g = withPool();
    g.press("a", { build: true, aim: { x: 9, y: 3 } });
    g.run(0.6);
    expect(g.fighter().charges).toEqual({ bucket: 2 });
  });

  it("schöpft auch über eine Kante hinweg, aber nicht durch Fels", () => {
    const dry = ".".repeat(20);
    // Links unten steht das Meer, die Figur ein Feld hinter der Kante.
    const shore = ["....................", dry, dry, dry, "......##############", "......##############", "####################"];
    const g = fight([], fightContent(shore, { x: 7, y: 3 }, [], 5));
    const sea = { x: 5.3, y: 5.3 };
    g.press("a", { build: true, aim: sea });
    g.run(0.6, { a: { aim: sea } });
    expect(g.fighter().charges).toEqual({ bucket: 2 });

    const walled = shore.map((row, y) => (y < 4 ? `${row.slice(0, 5)}#${row.slice(6)}` : row));
    const behind = fight([], fightContent(walled, { x: 7, y: 3 }, [], 5));
    const beyond = { x: 4.7, y: 5.3 };
    behind.press("a", { build: true, aim: beyond });
    behind.run(0.6, { a: { aim: beyond } });
    expect(behind.heard("gadgetEmpty")).toHaveLength(1);
  });

  it("fliegt weit geschüttet im Bogen bis zum Boden, ohne in der Luft abzuknicken", () => {
    const { content, world } = { ...fight(), content: fightContent([], { x: 0, y: 0 }) };
    for (const aim of [{ x: 1, y: 0 }, { x: -0.8, y: 0.6 }, { x: 0.95, y: -0.3 }]) {
      const hand = { x: 15, y: 3 };
      const path = pourPath(world(), content, hand, aim, 9, 3);
      const moves = path.slice(1).map((point, i) => Math.abs(point.x - (path[i]?.x ?? 0)));
      expect(Math.min(...moves.slice(0, -1))).toBeGreaterThan(0.02);
      const landed = Math.abs((path.at(-1)?.x ?? 0) - hand.x);
      expect(landed).toBeLessThanOrEqual(3);
      // Schräg nach unten gezielt landet er früher.
      expect(landed).toBeGreaterThan(aim.y > 0 ? 1.4 : 1.9);
    }
  });

  it("sagt, wenn er leer ist", () => {
    const g = fight();
    g.press("a", { build: true });
    g.run(0.5);
    expect(g.heard("gadgetEmpty")).toEqual([{ player: "a", gadget: "bucket" }]);
    expect(g.heard("waterPoured")).toEqual([]);
  });

  it("macht drei Felder breit nass, löst die Kruste ganz, und das Wasser liegt kurz am Boden", () => {
    const g = fight([stranded("crab", 13, 4)]);
    g.patchFighter({ charges: { bucket: 1 } });
    g.press("a", { build: true, aim: { x: 14, y: 3 } });
    g.run(0.25, { a: { aim: { x: 14, y: 3 } } });
    expect(g.heard("waterPoured")[0]?.cells).toHaveLength(3);
    expect(g.state().water.spills).toHaveLength(1);
    expect(isCrusted(g.actor()!)).toBe(false);
    expect(g.actor()?.wetSeconds).toBeGreaterThan(14);
    expect(g.heard("strandedSoaked")).toHaveLength(1);
    expect(g.heard("crustChanged")).toMatchObject([{ change: "dissolved" }]);
    g.run(1);
    expect(g.state().water.spills).toEqual([]);
    g.run(15);
    expect(g.heard("strandedDried")).toHaveLength(1);
    expect(g.heard("crustChanged").at(-1)).toMatchObject({ change: "returned" });
  });

  it("holt den nassen Seestern von der Decke, auch wenn das Wasser ihn nur im Vorbeifliegen trifft", () => {
    const ceiling = fightContent(["####################", "....................", "....................", "....................", "####################"], { x: 10, y: 3 });
    const g = fight([stranded("star", 11.5, 1.6)], ceiling);
    g.patchFighter({ charges: { bucket: 1 } });
    g.press("a", { build: true, aim: { x: 11.5, y: 1.3 } });
    g.run(0.8, { a: { aim: { x: 11.5, y: 1.3 } } });
    expect(g.actor()?.position.y).toBeCloseTo(4);
  });

  it("spritzt nicht durch Fels", () => {
    const g = fight([stranded("crab", 13, 4)], fightContent(["....................", "............#.......", "............#.......", "............#.......", "####################"], { x: 10, y: 3 }));
    g.patchFighter({ charges: { bucket: 1 } });
    g.press("a", { build: true });
    g.run(0.3);
    expect(g.actor()?.wetSeconds).toBe(0);
  });
});
