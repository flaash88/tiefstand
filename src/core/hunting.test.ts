import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type SpeciesDef, type StrandedState } from "../contracts";
import { isThreatened } from "./stranded";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";

const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
/** Dieselben Arten, aber wach. */
const awake = (sight = 10): readonly SpeciesDef[] => testSpecies.map((def) => ({ ...def, sight, attack: { ...def.attack, ...(def.behavior === "roll" ? { reach: 0, attackSeconds: 2, speed: 9 } : def.behavior === "cling" ? { reach: 8, speed: 9, attackSeconds: 0.1 } : {}) } }));
const hunt = (actors: readonly StrandedState[], rows: readonly string[] = HALL, spawn = { x: 10, y: rows.length - 2 }, ids?: readonly string[]) =>
  fight(actors, { ...fightContent(rows, spawn), species: awake() }, ids);
const floor = (x: number, change = {}) => stranded("crab", x, 4, change);

describe("Salzkrabbe", () => {
  it("läuft an, kündigt sich an, kneift einmal und steht danach offen", () => {
    const g = hunt([floor(16)]);
    g.runUntil(() => g.heard("strandedAnnounced").length > 0);
    const [announced] = g.heard("strandedAnnounced");
    expect(announced).toMatchObject({ actor: "crab-1", seconds: 0.5 });
    // Ihre Vorderkante ist in Reichweite, nicht erst ihre Mitte.
    const gap = g.actor()!.position.x - 0.5 - (g.player().position.x + 0.4);
    expect(gap).toBeGreaterThan(0.5);
    expect(gap).toBeLessThanOrEqual(1.5);
    const steps = g.runUntil(() => g.heard("playerHurt").length > 0);
    expect(steps * STEP_SECONDS).toBeGreaterThan(0.4);
    expect(steps * STEP_SECONDS).toBeLessThan(0.6);
    expect(g.fighter().health).toBe(88);
    g.run(0.3);
    expect(g.actor()?.action.phase).toBe("open");
    expect(g.heard("playerHurt")).toHaveLength(1);
    g.run(1);
    expect(g.heard("strandedAnnounced")).toHaveLength(1);
  });

  it("steht beim Ankündigen still und dreht sich nicht mehr um", () => {
    const g = hunt([floor(12.2)]);
    g.runUntil(() => g.actor()?.action.phase === "announce");
    const { position } = g.actor()!;
    g.patchPlayer("a", { position: { x: 15, y: 4 } });
    g.runUntil(() => g.actor()?.action.phase === "open");
    expect(g.actor()).toMatchObject({ facing: "left", position });
    expect(g.heard("playerHurt")).toEqual([]);
  });

  it("nass sucht sie zuerst Schutz und ist langsam", () => {
    const g = hunt([floor(14)], ["..............................", "..............................", "..................###.........", "..................###.........", "#".repeat(30)]);
    g.run(0.1);
    g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: 13, y: 3 }, { x: 14, y: 3 }], secondsLeft: 0.2 }] } });
    g.run(0.1);
    const from = g.actor()!.position.x;
    g.run(0.5);
    const way = g.actor()!.position.x - from;
    expect(way).toBeGreaterThan(0.5);
    expect(way).toBeLessThan(1);
  });

  describe("nach dem Guss", () => {
    /** Kurz nach dem Guss. `x`: Dort steht sie, die Figur bei 10,5. */
    const soaked = (x: number) => {
      const g = hunt([floor(x)]);
      g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: Math.floor(x) - 1, y: 3 }, { x: Math.floor(x), y: 3 }], secondsLeft: 0.1 }] } });
      g.runUntil(() => (g.actor()?.coverSeconds ?? 0) > 0);
      return g;
    };

    it("flieht sie eine Sekunde, stellt sich dann und kneift langsamer, aber voll", () => {
      const g = soaked(14);
      const from = g.actor()!.position.x;
      g.run(0.9);
      expect(g.actor()!.position.x).toBeGreaterThan(from + 1);
      expect(g.heard("strandedAnnounced")).toEqual([]);
      const far = g.actor()!.position.x;
      g.run(0.5);
      expect(g.actor()!.position.x).toBeLessThan(far);
      g.runUntil(() => g.heard("strandedAnnounced").length > 0);
      expect(g.heard("strandedAnnounced")).toMatchObject([{ seconds: 0.8 }]);
      const steps = g.runUntil(() => g.heard("playerHurt").length > 0);
      expect(steps * STEP_SECONDS).toBeGreaterThan(0.7);
      expect(g.heard("playerHurt")).toMatchObject([{ damage: 12 }]);
    });

    it("schnappt sie nach dem, der ihr auf der Flucht nachrückt, und flieht danach nicht mehr", () => {
      const g = soaked(12.6);
      const chase = () => g.patchPlayer("a", { position: { x: g.actor()!.position.x - 2, y: 4 } });
      let waited = 0;
      while (g.heard("strandedAnnounced").length === 0 && waited < 60) {
        chase();
        g.step();
        waited++;
      }
      // Erst flieht sie wirklich, dann hält sie an, bevor die Flucht vorbei wäre.
      expect(waited * STEP_SECONDS).toBeGreaterThan(0.3);
      expect(waited * STEP_SECONDS).toBeLessThan(0.6);
      expect(g.actor()).toMatchObject({ facing: "left", coverSeconds: 0 });
      g.runUntil(() => g.heard("playerHurt").length > 0);
      expect(g.heard("strandedAnnounced")).toHaveLength(1);
    });

    it("schnappt sie nicht nach dem, der stehen bleibt", () => {
      const g = soaked(12.9);
      g.run(0.8);
      expect(g.heard("strandedAnnounced")).toEqual([]);
    });

    it("trifft sie niemanden, der beim Ankündigen hinter sie kommt oder ausweicht", () => {
      const g = soaked(12.2);
      g.runUntil(() => g.actor()?.action.phase === "announce");
      g.patchPlayer("a", { position: { x: g.actor()!.position.x + 1.5, y: 4 } });
      g.runUntil(() => g.actor()?.action.phase === "open");
      expect(g.heard("playerHurt")).toEqual([]);

      const other = soaked(12.2);
      other.runUntil(() => other.actor()?.action.phase === "announce");
      other.run(0.7);
      other.step({ a: { dodge: true, moveX: -1 } });
      other.runUntil(() => other.actor()?.action.phase === "open");
      expect(other.heard("playerHurt")).toEqual([]);
    });
  });

  it("nass flieht sie seitwärts und lässt die Figur dabei nicht aus den Augen", () => {
    for (const [x, facing, away] of [[14, "left", 1], [7, "right", -1]] as const) {
      const g = hunt([floor(x)]);
      g.run(0.1);
      g.patch({ actors: [{ ...g.actor()!, wetSeconds: 15, coverSeconds: 3, action: { phase: "idle", elapsedSeconds: 0, target: "a" } }] });
      for (let i = 0; i < 2 / STEP_SECONDS; i++) {
        g.step();
        expect(g.actor()?.facing, `ab ${x}`).toBe(facing);
      }
      expect((g.actor()!.position.x - x) * away, `ab ${x}`).toBeGreaterThan(2);
    }
  });

  it("flieht auch über eine Stufe hinunter weiter weg von der Figur, ohne in der Luft umzukehren", () => {
    const rows = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), `${"#".repeat(15)}${".".repeat(15)}`, `${"#".repeat(15)}${".".repeat(15)}`, "#".repeat(30)];
    const g = hunt([floor(14, { wetSeconds: 15, coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 10, y: 3 });
    let furthest = 14;
    for (let i = 0; i < 2.5 / STEP_SECONDS; i++) {
      g.step();
      const { x } = g.actor()!.position;
      expect(x).toBeGreaterThanOrEqual(furthest - 1e-6);
      furthest = x;
      expect(g.actor()?.facing).toBe("left");
    }
    expect(g.actor()?.position.y).toBeCloseTo(6, 1);
  });

  it("dreht sich auch im Fallen mit und bietet dabei keinen Rücken an", () => {
    const rows = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), `${"#".repeat(15)}${".".repeat(15)}`, `${"#".repeat(15)}${".".repeat(15)}`, "#".repeat(30)];
    const g = hunt([floor(14, { wetSeconds: 15, coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 10, y: 3 });
    g.runUntil(() => g.actor()!.position.y > 4.4);
    const { x, y } = g.actor()!.position;
    g.patchPlayer("a", { position: { x: x + 1.5, y } });
    g.step();
    expect(g.actor()!.position.y).toBeLessThan(5.9);
    expect(g.actor()?.facing).toBe("right");
    // Der Weg nach unten bleibt derselbe.
    expect(g.actor()!.position.x).toBeGreaterThan(x);
    // Beide auf gleicher Höhe unten, ihre Flucht dauert noch an.
    g.runUntil(() => g.actor()!.position.y > 5.9 && g.player().position.y > 5.9);
    expect(g.actor()?.coverSeconds).toBeGreaterThan(2);
    g.tap(g.actor()!.position);
    expect(g.heard("strandedHit")).toMatchObject([{ weakSpot: false, damage: 10 }]);
  });

  it("dreht sich mit, wenn die Figur auf der Flucht an ihr vorbeiläuft", () => {
    const g = hunt([floor(14, { wetSeconds: 15, coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })]);
    g.run(0.3);
    g.patchPlayer("a", { position: { x: 17, y: 4 } });
    g.run(0.1);
    expect(g.actor()?.facing).toBe("right");
  });

  it("wer fern bleibt, im Wasser schwimmt oder ohnmächtig ist, wird nicht angegriffen", () => {
    const far = hunt([floor(25)]);
    far.run(3);
    expect(far.heard("strandedAnnounced")).toEqual([]);
    const out = hunt([floor(12)]);
    out.patchPlayer("a", { blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 99 } });
    out.run(2);
    expect(out.heard("strandedAnnounced")).toEqual([]);
  });
});

describe("Wer nicht herankommt", () => {
  /** Die Figur steht vier Felder hoch auf einem Sockel, links ist eine Wand als Deckung. */
  const TOWER = [".".repeat(30), ".".repeat(30), "..........###.................", "..........###.................", "..........###........##.......", "..........###........##.......", "#".repeat(30)];
  const atTower = () => {
    const g = hunt([stranded("crab", 18, 6)], TOWER, { x: 11, y: 1 });
    g.run(0.2);
    return g;
  };

  it("sucht sofort Deckung, wenn man ihn von dort beschießt", () => {
    const g = atTower();
    g.command("a", { type: "takeInHand", hand: "ranged" });
    g.patchFighter({ action: null });
    g.tap({ x: g.actor()!.position.x, y: 5.6 });
    expect(g.heard("strandedHit").length).toBe(1);
    expect(g.actor()?.coverSeconds).toBeGreaterThan(0);
    expect(g.heard("strandedAnnounced")).toEqual([]);
  });

  it("zieht sich nach fünf Sekunden zurück und erholt sich dort", () => {
    const g = atTower();
    g.patch({ actors: [{ ...g.actor()!, health: 10 }] });
    g.run(4);
    expect(g.actor()?.coverSeconds ?? 0).toBe(0);
    g.run(5);
    expect(g.actor()?.health).toBeGreaterThan(10);
    expect(g.actor()?.health).toBeLessThanOrEqual(40);
  });
});

describe("Umdrehen", () => {
  /** So oft dreht er in dieser Zeit um. `place`: Hier hängt die Figur solange in der Luft. */
  /** Wohin er läuft. Auf der Flucht ist das bei der Krabbe nicht dort, wohin sie schaut. */
  const headingOf = (actor: StrandedState | undefined) => {
    const side = (actor?.coverSeconds ?? 0) > 0 ? actor?.coverSide : 0;
    return side ? (side < 0 ? "left" : "right") : actor?.facing;
  };
  const turnsOf = (g: ReturnType<typeof fight>, seconds: number, place?: { x: number; y: number }) => {
    let turns = 0;
    let last = headingOf(g.actor());
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      if (place) g.patchPlayer("a", { position: place, velocity: { x: 0, y: 0 } });
      g.step();
      const now = headingOf(g.actor());
      if (now !== last) turns++;
      last = now;
    }
    return turns;
  };

  it("ohne Ziel zittert keiner am Rand seines Platzes", () => {
    for (const species of ["crab", "urchin"]) {
      for (const seed of [1, 2, 3, 4]) {
        // Die Figur ist weiter weg, als er sieht.
        const g = hunt([stranded(species, 26, 4, { position: { x: 28.7, y: 4 } })], HALL, { x: 4, y: 3 });
        g.patch({ seed });
        expect(turnsOf(g, 60), `${species}, Startwert ${seed}`).toBeLessThan(25);
        expect(Math.abs(g.actor()!.position.x - 26)).toBeLessThan(3);
      }
    }
  });

  it("wer Deckung vor einer Stufe findet, bleibt bei seinem Weg, auch wenn sie weit weg oder schmal ist", () => {
    const rows = [".", ".", ".", ".", "."].map((free) => free.repeat(30)).concat(`${".".repeat(12)}#${".".repeat(17)}`, "#".repeat(30));
    for (const species of ["crab", "urchin"]) {
      for (const x of [6, 7.86, 8.79]) {
        const g = hunt([stranded(species, 20, 6, { coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 6, y: 6 });
        expect(turnsOf(g, 4, { x, y: 1.6 }), `${species}, Figur bei ${x}`).toBeLessThan(3);
      }
    }
  });

  it("wer Deckung sucht, überlegt es sich nicht in jedem Schritt anders, wenn die Figur sich bewegt", () => {
    for (const species of ["crab", "urchin"]) {
      // Die Figur wechselt schnell die Seite, und mit ihr die Seite, auf der er sicherer wäre.
      const g = hunt([stranded(species, 15, 4, { coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })]);
      let turns = 0;
      for (let i = 0; i < 20; i++) turns += turnsOf(g, 0.05, { x: i % 2 === 0 ? 13 : 17, y: 3 });
      expect(turns, `${species}`).toBeGreaterThan(0);
      expect(turns, `${species}`).toBeLessThan(4);
    }
  });

  it("wer von weit weg über eine Stufe in Deckung will, findet den Weg von überall", () => {
    // Über der Stufe hängt ein Fels so, dass er erst dicht davor hinaufspringen kann.
    const rows = Array.from({ length: 7 }, (_, y) => Array.from({ length: 30 }, (__, x) => (y === 6 || (x === 11 && y === 4) || (x === 13 && y === 5) ? "#" : ".")).join(""));
    const g = hunt([stranded("crab", 6.5, 6, { coverSeconds: 5, action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 2, y: 6 });
    let turns = 0;
    for (let i = 0; i < 30; i++) turns += turnsOf(g, STEP_SECONDS, { x: 10.5 - 0.1 * i, y: 6 });
    expect(turns).toBeLessThan(3);
  });

  it("unter einer Figur, die genau über ihm in der Luft ist, zittert keiner", () => {
    const rows = [HALL[0] ?? "", HALL[0] ?? "", ...HALL];
    for (const species of ["crab", "urchin"]) {
      const g = hunt([stranded(species, 15, 6)], rows, { x: 15.1, y: 2 });
      expect(turnsOf(g, 1, { x: 15.1, y: 2.8 }), `${species}`).toBeLessThan(2);
      // Kommt sie auf der anderen Seite herunter, dreht er sich ihr wieder zu.
      g.patchPlayer("a", { position: { x: 13, y: 6 } });
      g.step();
      expect(g.actor()?.facing, `${species}`).toBe("left");
    }
  });

  it("wer gerettet ist, dreht erst am Rand des Beckens um und nicht schon beim Eintauchen", () => {
    const rows = [".".repeat(30), ".".repeat(30), ".".repeat(30), ...[1, 2, 3].map(() => `${"#".repeat(8)}${".".repeat(12)}${"#".repeat(10)}`), "#".repeat(30)];
    const cells = [3, 4, 5].flatMap((y) => Array.from({ length: 12 }, (_, i) => ({ x: 8 + i, y })));
    for (const species of ["crab", "urchin", "star"]) {
      for (const facing of ["left", "right"] as const) {
        const g = hunt([stranded(species, 14, 3.1, { facing })], rows, { x: 2, y: 2 });
        g.patch({ water: { ...g.state().water, pools: [{ surfaceY: 3, cells }] } });
        g.step();
        expect(g.actor()?.isRescued, `${species}`).toBe(true);
        // Bis zum Rand sind es gut 6 Felder, also mehr als 6 Sekunden.
        expect(turnsOf(g, 5), `${species}`).toBe(0);
        expect(turnsOf(g, 25), `${species}`).toBeLessThan(4);
      }
    }
  });

  it("wer Deckung sucht, geht ohne Zögern hinter den Pfosten, auf dem die Figur steht", () => {
    const post = `${".".repeat(14)}#${".".repeat(15)}`;
    const rows = [...HALL.slice(0, 3), post, post, "#".repeat(30)];
    for (const species of ["crab", "urchin"]) {
      for (const x of [11, 16.5, 18, 20]) {
        const g = hunt([stranded(species, x, 5)], rows, { x: 14, y: 2 });
        expect(turnsOf(g, 20), `${species} ab ${x}`).toBeLessThan(12);
        for (let i = 0; i < 15 / STEP_SECONDS && (g.actor()?.coverSeconds ?? 0) < 4.9; i++) g.step();
        g.run(3);
        expect(Math.abs(g.actor()!.position.x - 14.5), `${species} ab ${x}`).toBeLessThan(1.5);
      }
    }
  });
});

describe("Wer die Figur nicht mehr sieht", () => {
  it("vergisst sie nach einer Weile hinter einer festen Wand, auch wenn sie ganz nah bleibt", () => {
    const rows = [...HALL.slice(0, 4).map(() => `${".".repeat(13)}##${".".repeat(15)}`), "#".repeat(30)];
    const g = hunt([floor(17, { action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 11, y: 3 });
    g.run(4);
    expect(isThreatened(g.state(), "a")).toBe(true);
    g.run(6);
    expect(isThreatened(g.state(), "a")).toBe(false);
    g.run(10);
    expect(isThreatened(g.state(), "a")).toBe(false);
  });

  it("vergisst niemanden, den er sieht", () => {
    const g = hunt([floor(16, { wetSeconds: 15 })]);
    for (let i = 0; i < 12; i++) {
      g.run(1);
      g.patchFighter({ health: 100 });
    }
    expect(isThreatened(g.state(), "a")).toBe(true);
  });
});

describe("Spuckseestern", () => {
  const CAVE = ["#".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
  it("klebt an der Decke, kündigt sich an und spuckt im Bogen dorthin, wo man steht", () => {
    const g = hunt([stranded("star", 15, 1.6)], CAVE);
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    expect(g.heard("strandedAnnounced")).toHaveLength(1);
    expect(g.state().projectiles).toMatchObject([{ kind: "spit", actor: "star-1", species: "star" }]);
    g.runUntil(() => g.heard("playerHurt").length > 0);
    expect(g.heard("playerHurt")).toMatchObject([{ by: "star", damage: 12 }]);
    expect(g.actor()?.position.y).toBe(1.6);
  });

  it("spuckt aus dem Maul, das hängt vor ihm unter der Decke", () => {
    const g = hunt([stranded("star", 15, 1.6)], CAVE);
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    const [spit] = g.state().projectiles ?? [];
    const { facing } = g.actor() ?? {};
    // Die Decke endet bei 1. Ein Schritt Flug ist höchstens 0,15 Felder weit.
    expect(Math.abs((spit?.position.x ?? 0) - 15 - (facing === "left" ? -0.8 : 0.8))).toBeLessThan(0.2);
    expect(Math.abs((spit?.position.y ?? 0) - 2.4)).toBeLessThan(0.2);
  });

  it("spuckt aus der Mitte, wo vor dem Maul Fels ist", () => {
    const g = hunt([stranded("star", 15, 1.6)], CAVE.map((row, y) => (y === 2 ? `${".".repeat(14)}#${".".repeat(15)}` : row)));
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    expect(g.state().projectiles?.[0]?.position.y ?? 9).toBeLessThan(2);
  });

  it("spuckt aus der Mitte, wo das Maul ins Wasser hängt, statt gleich darin zu zerplatzen", () => {
    const g = hunt([stranded("star", 15, 1.6)], CAVE);
    const cells = [2, 3].flatMap((y) => [12, 13, 14, 15, 16].map((x) => ({ x, y })));
    g.patch({ water: { ...g.state().water, pools: [{ surfaceY: 2, cells }] } });
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    expect(g.state().projectiles?.[0]?.position.y ?? 9).toBeLessThan(2);
  });

  it("rutscht nass ab, liegt dann und springt erst trocken wieder hinauf", () => {
    const g = hunt([stranded("star", 15, 1.6, { health: 18 })], CAVE);
    g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: 15, y: 1 }], secondsLeft: 0.1 }] } });
    g.run(0.5);
    expect(g.actor()).toMatchObject({ position: { y: 4 }, action: { phase: "down" } });
    g.run(10);
    expect(g.actor()?.position.y).toBe(4);
    g.run(6);
    expect(g.actor()?.position.y).toBeCloseTo(1.6, 2);
  });
});

describe("Spuckseestern in einer hohen Höhle", () => {
  it("kommt mit einem einzigen Sprung zurück an die Decke, statt darunter auf und ab zu hüpfen", () => {
    const cave = ["#".repeat(30), ...Array.from({ length: 7 }, () => ".".repeat(30)), "#".repeat(30)];
    const g = hunt([stranded("star", 15, 8)], cave);
    const heights: number[] = [];
    for (let tick = 0; tick < 120; tick++) {
      g.step();
      heights.push(g.actor()!.position.y);
    }
    expect(heights.slice(1).filter((y, i) => y > heights[i]! + 0.001)).toEqual([]);
    expect(heights[45]).toBeCloseTo(1.6, 2);
  });
});

describe("Kalkigel", () => {
  const PIT = [".".repeat(30), "#............................#", "#............................#", "#............................#", "#".repeat(30)];
  it("rollt nach der Ankündigung los, trifft durch Berührung und prallt von der Wand ab", () => {
    const g = hunt([stranded("urchin", 16, 4)], PIT);
    g.runUntil(() => g.heard("strandedCrashed").length > 0);
    expect(g.heard("strandedAnnounced")).toHaveLength(1);
    expect(g.heard("playerHurt")).toMatchObject([{ by: "urchin" }]);
    expect(g.heard("strandedCrashed")).toMatchObject([{ side: -1 }]);
    g.run(0.1);
    expect(g.actor()).toMatchObject({ facing: "right", action: { phase: "open" } });
    g.run(0.5);
    expect(g.actor()!.position.x).toBeGreaterThan(1.6);
  });

  it("wer ausweicht, bleibt heil", () => {
    const g = hunt([stranded("urchin", 16, 4)], PIT);
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    g.runUntil(() => g.actor()!.position.x < g.player().position.x + 1.6);
    g.step({ a: { dodge: true, moveX: 1 } });
    g.runUntil(() => g.heard("strandedCrashed").length > 0);
    expect(g.heard("playerHurt")).toEqual([]);
  });

  it("nass kann er nicht rollen, und mitten im Rollen bleibt er liegen", () => {
    const g = hunt([stranded("urchin", 18, 4)], PIT);
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    const cells = Array.from({ length: 28 }, (_, i) => ({ x: i + 1, y: 3 }));
    g.patch({ water: { ...g.state().water, spills: [{ cells, secondsLeft: 0.1 }] } });
    g.step();
    g.step();
    expect(g.actor()?.action.phase).toBe("open");
    const { x } = g.actor()!.position;
    g.run(1);
    expect(Math.abs(g.actor()!.position.x - x)).toBeLessThan(2);
  });

  describe("nass", () => {
    const wet = (x: number, change = {}) => stranded("urchin", x, 4, { wetSeconds: 15, action: { phase: "idle", elapsedSeconds: 0, target: "a" }, ...change });

    it("schiebt er sich langsam heran, kündigt sich länger an und sticht im Stehen zu", () => {
      const g = hunt([wet(16)]);
      g.run(0.5);
      expect(16 - g.actor()!.position.x).toBeGreaterThan(0.5);
      expect(16 - g.actor()!.position.x).toBeLessThan(1.2);
      g.runUntil(() => g.heard("strandedAnnounced").length > 0);
      expect(g.heard("strandedAnnounced")).toMatchObject([{ seconds: 0.9 }]);
      const { position } = g.actor()!;
      const steps = g.runUntil(() => g.heard("playerHurt").length > 0);
      expect(steps * STEP_SECONDS).toBeGreaterThan(0.8);
      expect(g.heard("playerHurt")).toMatchObject([{ by: "urchin", damage: 12 }]);
      expect(g.actor()?.position).toEqual(position);
    });

    it("sticht er nach allen Seiten, hinter ihm ist man nicht sicher", () => {
      const g = hunt([wet(12.2)]);
      g.runUntil(() => g.actor()?.action.phase === "announce");
      g.patchPlayer("a", { position: { x: 13.6, y: 4 } });
      g.runUntil(() => g.actor()?.action.phase === "open");
      expect(g.heard("playerHurt")).toHaveLength(1);
    });

    it("trifft er niemanden, der rechtzeitig Abstand nimmt, und liegt danach offen", () => {
      const g = hunt([wet(12.2)]);
      g.runUntil(() => g.actor()?.action.phase === "announce");
      g.patchPlayer("a", { position: { x: 9, y: 4 } });
      g.runUntil(() => g.actor()?.action.phase === "open");
      expect(g.heard("playerHurt")).toEqual([]);
      g.run(0.9);
      expect(g.actor()?.action.phase).toBe("open");
      g.run(0.2);
      expect(g.actor()?.action.phase).toBe("idle");
    });

    it("prallt er beim Zustechen nicht ab, wenn ihn ein Haken gegen die Wand stößt", () => {
      // Die Wand beginnt bei x = 29.
      const g = hunt([wet(28.48)], PIT, { x: 26, y: 3 });
      g.runUntil(() => g.actor()?.action.phase === "announce");
      g.run(0.85);
      g.step({ a: { mine: true, aim: { x: 28.5, y: 3.5 } } });
      g.runUntil(() => g.heard("strandedHit").length > 0);
      expect(g.heard("strandedHit")).toMatchObject([{ actor: "urchin-1", weapon: "hook" }]);
      expect(g.actor()?.action).toMatchObject({ phase: "attack", wet: true });
      const { x } = g.actor()!.position;
      g.runUntil(() => g.actor()?.action.phase === "open");
      // Der Stoß hat ihn wirklich bis an die Wand gebracht.
      expect(x).toBeGreaterThan(28.45);
      expect(g.actor()?.position.x).toBeCloseTo(28.5, 1);
      expect(g.heard("strandedCrashed")).toEqual([]);
      expect(g.actor()).toMatchObject({ facing: "left", action: { wet: true } });
      g.run(1.05);
      expect(g.actor()?.action.phase).toBe("idle");
    });

    it("wirft ihn ein neuer Guss beim Zustechen nicht um, auch wenn er gerade trocken war", () => {
      const g = hunt([wet(12.2, { wetSeconds: 0.3 })]);
      g.runUntil(() => g.actor()?.action.phase === "announce" && g.actor()?.wetSeconds === 0);
      g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: 11, y: 3 }, { x: 12, y: 3 }], secondsLeft: 0.1 }] } });
      g.step();
      expect(g.actor()?.wetSeconds).toBe(15);
      expect(g.actor()?.action).toMatchObject({ phase: "announce", wet: true });
    });

    it("rollt er auch dann nicht los, wenn er mitten im Zustechen trocknet", () => {
      const g = hunt([wet(12.2, { wetSeconds: 0.3 })]);
      g.runUntil(() => g.actor()?.action.phase === "attack");
      expect(g.actor()?.wetSeconds).toBe(0);
      const { x } = g.actor()!.position;
      g.runUntil(() => g.actor()?.action.phase === "open");
      expect(g.actor()?.position.x).toBe(x);
      g.run(1.05);
      expect(g.actor()?.action.phase).toBe("idle");
    });
  });
});

describe("Kalkigel im Gelände", () => {
  const EDGE = [".".repeat(40), "#" + ".".repeat(38) + "#", "#" + ".".repeat(38) + "#", "#" + ".".repeat(38) + "#", "#".repeat(40)];

  it("kündigt sich erst an, wenn er die Figur aus der Nähe sieht", () => {
    // Sichtweite 10. Bemerkt hat er sie schon, darum verfolgt er sie auch von weiter weg.
    const g = hunt([stranded("urchin", 24, 4, { action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], EDGE);
    g.runUntil(() => g.heard("strandedAnnounced").length > 0);
    const distance = g.actor()!.position.x - g.player().position.x;
    expect(distance).toBeLessThanOrEqual(10);
    expect(distance).toBeGreaterThan(9);
  });

  it("rollt nicht in den Hafen und tut dort niemandem etwas", () => {
    const content = { ...fightContent(HALL, { x: 12, y: 3 }, [{ id: "hafen", kind: "harbor", x: 0, y: 0, width: 10, height: 5 }]), species: awake() };
    const g = fight([stranded("urchin", 18, 4)], content);
    g.runUntil(() => g.heard("strandedAttacked").length > 0);
    // Im letzten Moment über die Grenze.
    g.patchPlayer("a", { position: { x: 9.4, y: 4 } });
    g.runUntil(() => g.actor()?.action.phase === "open");
    expect(g.actor()!.position.x).toBeGreaterThan(10);
    expect(g.actor()!.position.x).toBeLessThan(11);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.heard("strandedCrashed")).toEqual([]);
  });

  it("kommt auf eine Stufe herauf, statt unten davor abzuprallen", () => {
    const rows = [...HALL.slice(0, 3), `${".".repeat(9)}###${".".repeat(18)}`, "#".repeat(30)];
    const g = hunt([stranded("urchin", 17, 4)], rows, { x: 10, y: 2 });
    g.runUntil(() => g.heard("playerHurt").length > 0);
    expect(g.heard("strandedCrashed")).toEqual([]);
    expect(g.actor()?.position.y).toBeLessThan(3.1);
  });

  it("hüpft nicht vor einem Schlitz, in den er nicht passt", () => {
    // Über der Stufe ist genau ein Feld Platz, so hoch wie er selbst. Die Krabbe ist flacher und kommt hinein.
    const rows = [".".repeat(30), ".".repeat(30), `${".".repeat(12)}###${".".repeat(15)}`, ".".repeat(30), `${"#".repeat(15)}${".".repeat(15)}`, "#".repeat(30)];
    const hops = (species: string) => {
      const g = hunt([stranded(species, 20, 5, { action: { phase: "idle", elapsedSeconds: 0, target: "a" } })], rows, { x: 10, y: 3 });
      let airborne = 0;
      let furthest = 20;
      for (let i = 0; i < 8 / STEP_SECONDS; i++) {
        g.step();
        g.patchFighter({ health: 100 });
        if ((g.actor()?.velocity.y ?? 0) < 0) airborne += STEP_SECONDS;
        furthest = Math.min(furthest, g.actor()?.position.x ?? 20);
      }
      return { airborne, furthest };
    };
    expect(hops("urchin").airborne).toBe(0);
    expect(hops("crab").furthest).toBeLessThan(14);
  });

  it("sucht Deckung, wenn die Stufe zu hoch für ihn ist", () => {
    const rows = [...HALL.slice(0, 2), `${".".repeat(9)}###${".".repeat(18)}`, `${".".repeat(9)}###${".".repeat(18)}`, "#".repeat(30)];
    const g = hunt([stranded("urchin", 15, 4)], rows, { x: 10, y: 1 });
    g.runUntil(() => (g.actor()?.coverSeconds ?? 0) > 0);
    expect(g.heard("strandedAnnounced")).toEqual([]);
  });
});

describe("Mehrere", () => {
  it("höchstens drei greifen zugleich an", () => {
    const g = hunt([12.5, 13, 13.5, 8.2, 7.8, 7.4].map((x, i) => floor(x, { id: `k${i}` })));
    let most = 0;
    for (let i = 0; i < 240; i++) {
      g.step();
      g.patchFighter({ health: 100 });
      const busy = (g.state().actors ?? []).filter((actor) => actor.kind === "stranded" && (actor.action.phase === "announce" || actor.action.phase === "attack"));
      most = Math.max(most, busy.length);
    }
    expect(most).toBe(3);
  });

  it("zu zweit greifen jeden von beiden bis zu drei an, nicht beide zusammen", () => {
    const around = (x: number, name: string) => [-2.3, -2.7, 2, 2.5, 3].map((gap, i) => floor(x + gap, { id: `${name}${i}` }));
    const g = hunt([...around(6, "a"), ...around(24, "b")], HALL, { x: 6, y: 3 }, ["a", "b"]);
    g.patchPlayer("b", { position: { x: 24, y: 4 } });
    const most = { a: 0, b: 0, both: 0 };
    for (let i = 0; i < 240; i++) {
      g.step();
      for (const id of ["a", "b"]) g.patchFighter({ health: 100 }, id);
      const targets = (g.state().actors ?? []).flatMap((actor) => (actor.kind === "stranded" && (actor.action.phase === "announce" || actor.action.phase === "attack") ? [actor.action.target] : []));
      const [a, b] = ["a", "b"].map((id) => targets.filter((target) => target === id).length) as [number, number];
      Object.assign(most, { a: Math.max(most.a, a), b: Math.max(most.b, b), both: Math.max(most.both, a + b) });
    }
    expect(most).toEqual({ a: 3, b: 3, both: 6 });
  });

  it("nimmt sich den Nächsten vor, und jeder Angriff trifft jeden höchstens einmal", () => {
    const g = hunt([floor(16)], HALL, { x: 13, y: 3 }, ["a", "b"]);
    g.patchPlayer("b", { position: { x: 13.2, y: 4 } });
    g.patchPlayer("a", { position: { x: 4, y: 4 } });
    g.run(0.1);
    expect(g.actor()?.action.target).toBe("b");
    g.patchPlayer("a", { position: { x: 13.2, y: 4 } });
    g.runUntil(() => g.actor()?.action.phase === "open");
    expect(g.heard("playerHurt").map(({ player }) => player).toSorted()).toEqual(["a", "b"]);
  });

  it("wer getroffen wird, merkt es sich", () => {
    const g = hunt([floor(12)]);
    const { tick } = g.state();
    g.tap();
    expect(g.actor()?.hitAtTick).toBeGreaterThanOrEqual(tick);
    expect(g.actor()?.hitAtTick).toBeLessThan(g.state().tick);
  });
});

describe("Retten", () => {
  const POOL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "############....##############", "############....##############", "#".repeat(30)];
  const pool = { surfaceY: 4, cells: [12, 13, 14, 15].flatMap((x) => [{ x, y: 4 }, { x, y: 5 }]) };

  it("wer wieder im Wasser ist, ist gerettet, bringt beide Stücke und schwimmt dort friedlich weiter", () => {
    const g = hunt([stranded("crab", 14, 5, { spawn: "bucht" })], POOL, { x: 8, y: 3 });
    g.patch({ water: { ...g.state().water, pools: [pool] } });
    g.step();
    expect(g.heard("strandedSettled")).toMatchObject([{ actor: "crab-1", outcome: "rescued" }]);
    expect(g.counts().claw).toBe(2);
    expect(g.state().progress.encounters).toMatchObject([{ spawn: "bucht", outcome: "rescued" }]);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) {
      g.step();
      const { x, y } = g.actor()!.position;
      seen.add(Math.floor(x));
      expect(y).toBeGreaterThan(4);
      expect(x).toBeGreaterThan(12.4);
      expect(x).toBeLessThan(15.6);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(g.heard("strandedSettled")).toHaveLength(1);
    expect(g.heard("strandedAnnounced")).toEqual([]);
  });

  it("von selbst geht keiner ins Wasser", () => {
    const g = hunt([stranded("crab", 19, 4)], POOL, { x: 8, y: 3 });
    g.patch({ water: { ...g.state().water, pools: [pool] } });
    g.run(6);
    expect(g.actor()!.position.x).toBeGreaterThan(16);
    expect(g.heard("strandedSettled")).toEqual([]);
  });
});

describe("Haken und Wasser", () => {
  it("im Augenblick des Treffers zuckt er nur, heran geht es in den ersten zwei Fünfteln des Zurückholens", () => {
    const g = fight([stranded("crab", 13, 4)]);
    g.step({ a: { mine: true } });
    g.runUntil(() => g.heard("strandedHit").length > 0, { a: { mine: true } });
    g.run(0.05, { a: { mine: true } });
    expect(g.actor()?.position.x).toBe(13);
    g.run(0.05 + 0.4 * 0.4 + 0.05, { a: { mine: true } });
    expect(g.actor()?.position.x).toBeCloseTo(11.7, 1);
  });

  it("einen Nassen zieht er, ohne ihm wehzutun", () => {
    const g = fight([stranded("crab", 13, 4, { wetSeconds: 10 })]);
    g.hold();
    expect(g.heard("strandedHit")).toMatchObject([{ damage: 0 }]);
    expect(g.actor()?.position.x).toBeCloseTo(11.7, 1);
  });
});
