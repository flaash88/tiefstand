import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type MapObject } from "../contracts";
import { hurtPlayer } from "./fighting";
import { readSave, writeSave } from "./saves";
import type { Step } from "./step";
import { testContent, testMap } from "./testContent";
import { fight, fightContent, stranded, testCombat } from "./testCombat";
import { testGame } from "./testGame";

const ROWS = 4;
const hall = (floor: string) => fightContent([...Array.from({ length: ROWS }, () => ".".repeat(floor.length)), floor, "#".repeat(floor.length)], { x: 10, y: 3 });

describe("Ohne Kampf in den Inhalten", () => {
  it("bleibt alles, wie es war", () => {
    const g = testGame(testContent(testMap(["....", "....", "####"], { x: 1, y: 1 })));
    g.press("a", { dodge: true, mine: true });
    g.command("a", { type: "takeInHand", hand: "melee" });
    expect(g.player().fighter).toBeUndefined();
    expect(g.rejections()).toEqual(["notImplemented"]);
  });
});

describe("Ausrüsten", () => {
  it("steckt jedes Ding an seinen Platz, und was dort war, bleibt in der Tasche", () => {
    const g = fight();
    expect(g.fighter().equipment).toEqual({ melee: "hook", ranged: "harpoon", gadget: "bucket" });
    g.command("a", { type: "equip", item: "hammer" });
    expect(g.fighter().equipment.melee).toBe("hammer");
    expect(g.counts()).toMatchObject({ hook: 1, hammer: 1 });
  });

  it("nimmt nur, was man hat und was eine Waffe oder ein Hilfsmittel ist", () => {
    const g = fight();
    g.give("a", { chalk: 1 });
    for (const item of ["hammer", "chalk", "nirgends"]) g.command("a", { type: "equip", item });
    expect(g.rejections()).toEqual(["missingItems", "unknownId", "unknownId"]);
  });

  it("nimmt nichts in die Hand, wo nichts steckt", () => {
    const g = fight();
    g.patchFighter({ equipment: { melee: "hook", ranged: null, gadget: null } });
    g.command("a", { type: "takeInHand", hand: "ranged" });
    expect(g.rejections()).toEqual(["missingItems"]);
    g.command("a", { type: "takeInHand", hand: "tool" });
    expect(g.fighter().hand).toBe("tool");
  });

  it("wer ein Bauteil wählt, hat wieder Werkzeug in der Hand", () => {
    const g = fight();
    g.give("a", { ladder: 1 });
    g.command("a", { type: "selectPlaceable", item: "ladder" });
    expect(g.fighter().hand).toBe("tool");
  });
});

describe("Herstellen", () => {
  const recipes = [
    { id: "hook", station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: "hook", count: 1 } },
    { id: "hammer", station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: "hammer", count: 1 } },
    { id: "bucket", station: "harbor", needs: "forge", cost: [], result: { item: "bucket", count: 1 } },
  ] as const;
  const workshop = { ...fightContent(["....", "....", "....", "####"], { x: 1, y: 2 }, [{ id: "h", kind: "harbor", x: 0, y: 0, width: 4, height: 3 }]), recipes };

  it("steckt das Neue gleich ein, wenn sein Platz frei ist, und macht nichts doppelt", () => {
    const g = testGame(workshop);
    g.give("a", { chalk: 5 });
    for (const recipe of ["hook", "hammer", "hook"]) g.command("a", { type: "craft", recipe });
    expect(g.player().fighter?.equipment.melee).toBe("hook");
    expect(g.counts()).toEqual({ chalk: 3, hook: 1, hammer: 1 });
    expect(g.rejections()).toEqual(["alreadyDone"]);
  });

  it("braucht den Werkplatz, den das Rezept nennt", () => {
    const g = testGame(workshop);
    g.command("a", { type: "craft", recipe: "bucket" });
    expect(g.rejections()).toEqual(["wrongPlace"]);
    g.patch({ progress: { ...g.state().progress, stations: ["forge"] } });
    g.command("a", { type: "craft", recipe: "bucket" });
    expect(g.counts()).toEqual({ bucket: 1 });
  });
});

describe("Gestrandete in der Karte", () => {
  it("lassen sich nicht benutzen und halten kein Feld besetzt", () => {
    const spot: MapObject = { id: "bucht", kind: "stranded", species: "crab", x: 2, y: 2 };
    const g = testGame(fightContent(["....", "....", "....", "kkkk"], { x: 1, y: 2 }, [spot]));
    g.step({ a: { aim: { x: 2.5, y: 3.5 } } });
    expect(g.focus()).toMatchObject({ nearbyObject: null, targetTile: { x: 2, y: 3 } });
  });
});

describe("Laden", () => {
  it("wirft weg, was es nicht mehr gibt, und begrenzt das Leben", () => {
    const g = fight([stranded("crab", 14, 4), { ...stranded("crab", 15, 4), id: "alt", species: "riesenkrake" }]);
    const shot = { id: "s", kind: "harpoon", player: "solo", weapon: "harpoon", heavy: false, position: { x: 1, y: 1 }, velocity: { x: 0, y: 0 }, flown: 0, isReturning: false, caught: null } as const;
    const solo = {
      ...g.player(),
      id: "solo",
      fighter: { ...g.fighter(), health: 900, equipment: { melee: "löffel", ranged: "harpoon", gadget: "bucket" }, hand: "melee", charges: { bucket: 9, löffel: 2 }, boost: { food: "torte", secondsLeft: 5 }, action: { kind: "eat", food: "torte", elapsedSeconds: 0 } },
    } as const;
    const state = { ...g.state(), players: [solo], projectiles: [shot, { ...shot, id: "t", weapon: "löffel" }] };
    const loaded = readSave(writeSave(state, ""), fightContent(["..............................", "..............................", "..............................", "..............................", "##############################"], { x: 10, y: 3 }));
    expect("state" in loaded && loaded.state.players[0]?.fighter).toMatchObject({
      health: 100,
      equipment: { melee: null, ranged: "harpoon", gadget: "bucket" },
      hand: "tool",
      charges: { bucket: 2 },
      boost: null,
      action: null,
    });
    expect("state" in loaded && loaded.state.projectiles?.map(({ id }) => id)).toEqual(["s"]);
    expect("state" in loaded && loaded.state.actors?.map(({ id }) => id)).toEqual(["crab-1"]);
  });
});

describe("Mit einer Waffe in der Hand", () => {
  const rock = ["..............", "..............", ".k............", ".k............", "##############"];
  it("baut man nichts ab und setzt nichts, und es gibt kein Zielfeld", () => {
    const g = fight([], fightContent(rock, { x: 2, y: 3 }));
    const aim = { x: 1.5, y: 3.5 };
    g.run(1, { a: { mine: true, aim } });
    expect(g.heard("tileMined")).toEqual([]);
    expect(g.focus().targetTile).toBeNull();
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.step({ a: { aim } });
    expect(g.focus().targetTile).toEqual({ x: 1, y: 3 });
    g.run(0.6, { a: { mine: true, aim } });
    expect(g.heard("tileMined")).toHaveLength(1);
  });
});

describe("Ausweichen", () => {
  it("ist ein Satz über drei Felder in 0,3 Sekunden", () => {
    const g = fight();
    const from = g.player().position.x;
    g.step({ a: { dodge: true, moveX: 1 } });
    g.run(0.3 - STEP_SECONDS);
    expect(g.player().position.x - from).toBeCloseTo(3, 1);
    g.run(0.1);
    expect(g.player().position.x - from).toBeCloseTo(3, 1);
    expect(g.heard("playerDodged")).toHaveLength(1);
  });

  it("geht ohne Richtung nach hinten, und die Figur schaut weiter nach vorn", () => {
    const g = fight();
    const from = g.player().position.x;
    g.press("a", { dodge: true });
    g.run(0.4);
    expect(g.player().position.x - from).toBeCloseTo(-3, 1);
    expect(g.player().facing).toBe("right");
  });

  it("braucht danach 0,8 Sekunden Pause, merkt sich aber einen etwas zu frühen Druck", () => {
    const g = fight();
    g.press("a", { dodge: true });
    g.run(0.6);
    g.press("a", { dodge: true });
    g.run(0.4);
    expect(g.heard("playerDodged")).toHaveLength(1);
    g.press("a", { dodge: true });
    g.run(0.2);
    expect(g.heard("playerDodged")).toHaveLength(2);
  });

  it("endet an Wänden und fällt nicht von Kanten", () => {
    const wall = fight([], fightContent([...Array.from({ length: 4 }, () => "............#..."), "################"], { x: 10, y: 3 }));
    wall.step({ a: { dodge: true, moveX: 1 } });
    wall.run(0.4);
    expect(wall.player().position.x).toBeCloseTo(12 - 0.4);
    const edge = fight([], hall("############......"));
    edge.step({ a: { dodge: true, moveX: 1 } });
    edge.run(0.4, { a: { moveX: 0 } });
    expect(edge.player().position.y).toBe(4);
    expect(edge.player().position.x).toBeGreaterThan(11.5);
  });

  it("geht weder im Sprung noch auf der Leiter noch im Wasser", () => {
    const g = fight();
    g.step({ a: { jump: true } });
    g.run(0.1);
    g.press("a", { dodge: true });
    expect(g.fighter().action).toBeNull();
    const wet = fight([], fightContent(Array.from({ length: 6 }, () => ".".repeat(12)).concat("############"), { x: 5, y: 4 }, [], 0));
    wet.press("a", { dodge: true });
    // Auch am Grund stehend nicht.
    wet.run(3, { a: { moveY: 1 } });
    expect(wet.player().pose).toBe("idle");
    wet.press("a", { dodge: true });
    expect(wet.heard("playerDodged")).toEqual([]);
  });

  it("bricht das Ausholen ab, aber nicht das Nachschwingen", () => {
    const g = fight();
    g.run(0.05, { a: { mine: true } });
    g.step({ a: { mine: true, dodge: true } });
    expect(g.fighter().action?.kind).toBe("dodge");
    g.run(2);
    g.step({ a: { mine: true } });
    const isRecovering = () => {
      const { action } = g.fighter();
      return action?.kind === "attack" && action.phase === "recover";
    };
    g.runUntil(isRecovering);
    g.step({ a: { dodge: true } });
    expect(g.fighter().action?.kind).toBe("attack");
  });
});

describe("Zuschlagen", () => {
  it("kurz gedrückt schlägt leicht, gehalten schwer, und es trifft erst nach dem Ausholen", () => {
    const g = fight();
    g.step({ a: { mine: true } });
    g.run(0.05);
    expect(g.heard("attackSwung")).toEqual([]);
    g.run(0.1);
    expect(g.heard("attackSwung")).toEqual([{ player: "a", weapon: "hook", heavy: false }]);
    g.run(1);
    g.run(0.45, { a: { mine: true } });
    expect(g.heard("attackSwung")[1]).toEqual({ player: "a", weapon: "hook", heavy: true });
    expect(g.heard("attackWoundUp")).toHaveLength(2);
    g.run(1);
    expect(g.heard("attackMissed")).toHaveLength(2);
  });

  it("wer losgelassen hat, bekommt den leichten, auch wenn er noch einmal drückt", () => {
    const g = fight();
    g.command("a", { type: "equip", item: "hammer" });
    g.press("a", { mine: true });
    g.run(0.8, { a: { mine: true } });
    expect(g.heard("attackSwung")[0]?.heavy).toBe(false);
  });

  it("nimmt einen Druck im Nachschwingen mit, gehalten wiederholt sich aber nichts", () => {
    const g = fight();
    g.press("a", { mine: true });
    g.run(0.3);
    g.press("a", { mine: true });
    g.run(0.5);
    expect(g.heard("attackSwung")).toHaveLength(2);
    g.run(3, { a: { mine: true } });
    expect(g.heard("attackSwung")).toHaveLength(3);
  });

  it("wechselt jederzeit die Waffe, das Nachschwingen bleibt", () => {
    const g = fight();
    g.press("a", { mine: true });
    g.command("a", { type: "takeInHand", hand: "ranged" });
    expect(g.fighter()).toMatchObject({ hand: "ranged", action: null });
    g.command("a", { type: "takeInHand", hand: "melee" });
    g.press("a", { mine: true });
    g.runUntil(() => g.heard("attackSwung").length === 1);
    g.command("a", { type: "takeInHand", hand: "ranged" });
    expect(g.fighter().action?.kind).toBe("attack");
  });

  it("dreht die Figur zum Ziel", () => {
    const g = fight();
    g.press("a", { mine: true, aim: { x: 2, y: 2 } });
    g.run(0.15, { a: { aim: { x: 2, y: 2 } } });
    expect(g.player().facing).toBe("left");
  });
});

describe("Leben", () => {
  const harbor: MapObject = { id: "hafen", kind: "harbor", x: 0, y: 0, width: 4, height: 4 };
  const room = fightContent(["..............", "..............", "..............", "..............", "##############"], { x: 1, y: 3 }, [harbor]);
  const hit = (g: ReturnType<typeof fight>, damage: number, id = "a") => {
    const step: Step = { content: room, worldOf: () => g.world(), events: [], state: g.state() };
    const hurt = hurtPlayer(step, id, { by: "crab", attacker: "crab-1", damage, from: { x: 5, y: 3 }, knockback: 0 });
    g.patch(step.state);
    return { hurt, events: step.events };
  };

  it("heilt von selbst nur im Hafen", () => {
    const g = fight([], room);
    g.patchFighter({ health: 50 });
    g.run(1);
    expect(g.fighter().health).toBeCloseTo(60, 0);
    g.patchPlayer("a", { position: { x: 8, y: 4 } });
    g.run(0.1);
    const { health } = g.fighter();
    g.run(2);
    expect(g.fighter().health).toBe(health);
  });

  it("sinkt je nach Schwierigkeit, und danach ist man 0,6 Sekunden sicher", () => {
    const g = fight([], room);
    g.patchPlayer("a", { position: { x: 8, y: 4 } });
    expect(hit(g, 12)).toMatchObject({ hurt: "hurt", events: [{ name: "playerHurt", payload: { damage: 12, health: 88 } }] });
    expect(hit(g, 12).hurt).toBe("missed");
    g.run(0.62);
    g.command("a", { type: "setDifficulty", difficulty: "harsh" });
    hit(g, 12);
    expect(g.fighter().health).toBe(70);
  });

  it("wer ausweicht, wird nicht getroffen", () => {
    const g = fight([], room);
    g.step({ a: { dodge: true, moveX: 1 } });
    g.run(0.2);
    expect(hit(g, 12).hurt).toBe("missed");
  });

  it("sinkt im Hafen nicht", () => {
    const g = fight([], room);
    expect(hit(g, 12)).toEqual({ hurt: "missed", events: [] });
    expect(g.fighter().health).toBe(100);
  });

  it("meldet wenig Leben einmal", () => {
    const g = fight([], room);
    g.patchPlayer("a", { position: { x: 8, y: 4 } });
    g.patchFighter({ health: 30 });
    expect(hit(g, 6).events.map(({ name }) => name)).toEqual(["playerHurt", "healthLow"]);
    g.patchFighter({ graceSeconds: 0 });
    expect(hit(g, 6).events.map(({ name }) => name)).toEqual(["playerHurt"]);
  });

  it("ist es zu Ende, wird es dunkel, das Bündel bleibt liegen, und man wacht heil im Hafen auf", () => {
    const g = fight([], room);
    g.patchPlayer("a", { position: { x: 8, y: 4 }, gathered: { counts: { chalk: 2 } }, airSeconds: 10 });
    g.give("a", { chalk: 5 });
    g.patchFighter({ health: 5 });
    expect(hit(g, 12).events.at(-1)).toEqual({ name: "playerBlackedOut", payload: { player: "a", cause: "health" } });
    expect(g.player().blackout).toMatchObject({ cause: "health" });
    g.run(1.1);
    expect(g.heard("playerWokeUp")).toEqual([{ player: "a", cause: "health" }]);
    expect(g.heard("airDepleted")).toEqual([]);
    expect(g.player().position.x).toBeLessThan(4);
    expect(g.fighter()).toMatchObject({ health: 100, action: null });
    expect(g.counts()).toEqual({ chalk: 3 });
  });

  it("was liegen bleibt, richtet sich nach der Schwierigkeit", () => {
    const after = (difficulty: "gentle" | "harsh") => {
      const g = fight([], room);
      g.command("a", { type: "setDifficulty", difficulty });
      g.patchPlayer("a", { position: { x: 8, y: 4 }, gathered: { counts: { chalk: 2 } } });
      g.give("a", { chalk: 5, hook: 1 });
      g.patchFighter({ health: 1 });
      hit(g, 12);
      g.run(1.1);
      return g.counts();
    };
    expect(after("gentle")).toEqual({ chalk: 5, hook: 1 });
    expect(after("harsh")).toEqual({ hook: 1 });
  });
});

describe("Schwierigkeit", () => {
  it("lässt sich auch umstellen, während es dunkel ist, und gibt gemütlich die Hälfte mehr Luft", () => {
    const g = fight();
    g.patchPlayer("a", { blackout: { cause: "air", elapsedSeconds: 0, durationSeconds: 1 } });
    g.command("a", { type: "setDifficulty", difficulty: "gentle" });
    expect(g.fighter().difficulty).toBe("gentle");
    g.run(1.5);
    expect(g.player().maxAirSeconds).toBe(45);
    expect(g.heard("difficultyChanged")).toEqual([{ player: "a", difficulty: "gentle" }]);
  });
});

describe("Essen", () => {
  it("heilt die Hälfte sofort und den Rest nach und nach, wirkt fünf Minuten und braucht danach Pause", () => {
    const g = fight();
    g.patchFighter({ health: 40 });
    g.command("a", { type: "eat", item: "soup" });
    g.run(1.1);
    expect(g.fighter().health).toBe(40);
    g.run(0.15);
    expect(g.fighter().health).toBeCloseTo(55, 0);
    expect(g.counts().soup).toBe(1);
    g.run(6.1);
    expect(g.fighter().health).toBe(70);
    expect(g.player().maxAirSeconds).toBe(40);
    g.command("a", { type: "eat", item: "soup" });
    expect(g.rejections()).toEqual(["notReady"]);
    g.run(6);
    g.command("a", { type: "eat", item: "soup" });
    expect(g.fighter().action?.kind).toBe("eat");
  });

  it("wer dabei ausweicht, behält das Essen", () => {
    const g = fight();
    g.command("a", { type: "eat", item: "soup" });
    g.run(0.5);
    g.press("a", { dodge: true });
    g.run(2);
    expect(g.counts().soup).toBe(2);
    expect(g.heard("foodEaten")).toEqual([]);
  });

  it("geht nur mit Essbarem, das man hat", () => {
    const g = fight();
    g.give("a", { hook: 1 });
    g.command("a", { type: "eat", item: "soup" });
    g.command("a", { type: "eat", item: "hook" });
    expect(g.rejections()).toEqual(["missingItems", "unknownId"]);
  });

  it("klettert dabei auch langsamer, hinauf und hinunter, und hält sich weiter fest", () => {
    const rows = [...Array.from({ length: 12 }, () => ".....H....."), "###########"];
    for (const moveY of [1, -1]) {
      const climb = (isEating: boolean) => {
        const g = fight([], fightContent(rows, { x: 5, y: 6 }));
        g.patchPlayer("a", { position: { x: 5.5, y: 7 }, pose: "climb" });
        if (isEating) g.command("a", { type: "eat", item: "soup" });
        const from = g.player().position.y;
        g.run(0.5, { a: { moveY } });
        expect(g.player().pose).toBe("climb");
        return Math.abs(g.player().position.y - from);
      };
      expect(climb(false)).toBeGreaterThan(1);
      expect(climb(true) / climb(false)).toBeCloseTo(testCombat.eating.speedFactor, 1);
    }
  });
});

describe("Zu zweit", () => {
  it("kämpft jeder für sich", () => {
    const g = fight([], fightContent(["....................", "....................", "....................", "....................", "####################"], { x: 10, y: 3 }), ["a", "b"]);
    g.step({ a: { mine: true }, b: { dodge: true } });
    expect([g.fighter("a").action?.kind, g.fighter("b").action?.kind]).toEqual(["attack", "dodge"]);
  });

  it("jeder bekommt Beute", () => {
    const g = fight([stranded("star", 12, 4, { health: 1 })], undefined, ["a", "b"]);
    g.tap();
    expect(g.actor()).toBeUndefined();
    expect([g.counts("a").claw, g.counts("b").claw]).toEqual([1, 1]);
  });
});
