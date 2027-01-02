import { describe, expect, it } from "vitest";
import type { FighterAction, PlayerState } from "../../contracts";
import { fight, fightContent } from "../../core/testCombat";
import { bagOf } from "../../core/testForge";
import { figureOf, frameOf, guiseOf, likelyGuises, ropesOf, watchHarpoon, type Facts } from "./figureAction";

const content = fightContent(["....", "####"], { x: 1, y: 0 });
const calm: Facts = { hurtSeconds: 0, sinceCatch: Infinity, isHarpoonOut: false };
const of = (action: FighterAction | null, facts: Partial<Facts> = {}, change: Partial<PlayerState> = {}) => {
  const g = fight();
  const player = { ...g.player("a"), ...change };
  return figureOf(content, { ...player, fighter: { ...g.fighter(), action } }, { ...calm, ...facts });
};
const attack = (change: Partial<Extract<FighterAction, { kind: "attack" }>> = {}) =>
  ({ kind: "attack", weapon: "hook", phase: "windup", heavy: false, aim: { x: 1, y: 0 }, struck: [], elapsedSeconds: 0, ...change }) as const;

describe("Was die Figur gerade tut", () => {
  it("hält ihre Waffe, außer im Wasser und solange die Harpune fliegt", () => {
    expect(of(null)).toEqual({ holds: "hook", act: null });
    expect(of(null, {}, { pose: "swim" }).holds).toBeUndefined();
    const g = fight();
    g.command("a", { type: "takeInHand", hand: "ranged" });
    g.step();
    expect(figureOf(content, g.player("a"), calm).holds).toBe("harpoon");
    expect(figureOf(content, g.player("a"), { ...calm, isHarpoonOut: true }).holds).toBeUndefined();
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.step();
    expect(figureOf(content, g.player("a"), calm).holds).toBeUndefined();
  });

  it("hält beim Arbeiten, was sie gewählt hat, sonst ihre Spitzhacke, und im Hieb nichts davon", () => {
    const g = fight();
    g.command("a", { type: "takeInHand", hand: "tool" });
    const holding = (change: Partial<PlayerState>, facts: Partial<Facts> = {}) => figureOf(content, { ...g.player("a"), ...change }, { ...calm, ...facts });
    const inventory = bagOf({ item: "ladder", count: 2 }, { item: "pickaxe", count: 1, piece: { upgrades: 1 } });
    expect(holding({ inventory })).toEqual({ holds: "pickaxe", piece: { upgrades: 1 }, act: null });
    expect(holding({ inventory, selectedPlaceable: "ladder" })).toEqual({ holds: "ladder", act: null });
    expect(holding({ inventory, selectedPlaceable: "ladder" }, { swings: true })).toEqual({ act: null });
    expect(holding({ inventory, pose: "swim" })).toEqual({ act: null });
    expect(holding({ inventory: bagOf({ item: "ladder", count: 1 }) })).toEqual({ act: null });
  });

  it("zeigt den Beschlag an dem Stück, das sie führt, auch mitten im Schlag", () => {
    const g = fight();
    const inventory = bagOf({ item: "hook", count: 1, piece: { upgrades: 1, isFine: true } }, { item: "harpoon", count: 1 });
    const player = { ...g.player("a"), inventory };
    const look = (change: Partial<PlayerState>) => guiseOf(figureOf(content, { ...player, ...change }, calm), { breathless: false, backward: false, pose: "idle" });
    expect(look({})).toEqual({ holds: "hook", piece: { upgrades: 1, isFine: true } });
    expect(look({ fighter: { ...g.fighter(), action: attack() } })).toMatchObject({ action: { kind: "attack" }, piece: { upgrades: 1 } });
    expect(look({ fighter: { ...g.fighter(), hand: "ranged" } })).toEqual({ holds: "harpoon" });
    const hooks = likelyGuises(content, player).filter(({ guise }) => guise.holds === "hook");
    expect(hooks.length > 0 && hooks.every(({ guise }) => guise.piece?.upgrades === 1)).toBe(true);
  });

  it("holt über die Dauer des schweren Schlags aus, der leichte bricht darin früher ab", () => {
    expect(of(attack({ elapsedSeconds: 0.1 })).act).toEqual({ look: { kind: "attack", weapon: "hook", heavy: false, phase: "windup", aim: "level" }, share: 0.25 });
    expect(of(attack({ phase: "strike", elapsedSeconds: 0.05 })).act?.share).toBeCloseTo(0.5);
    expect(of(attack({ phase: "recover", heavy: true, elapsedSeconds: 0.1 })).act?.share).toBeCloseTo(0.25);
  });

  it("zielt grob nach oben, geradeaus oder nach unten, links wie rechts", () => {
    const aims = [[0, -1], [0.6, -0.8], [0.95, -0.3], [-1, 0], [-0.95, 0.3], [-0.6, 0.8]] as const;
    expect(aims.map(([x, y]) => { const look = of(attack({ aim: { x, y } })).act?.look; return look?.kind === "attack" && look.aim; })).toEqual(["up", "up", "level", "level", "level", "down"]);
  });

  it("gießt, füllt, isst und weicht über die Zeiten aus den Inhalten aus", () => {
    expect(of({ kind: "pour", gadget: "bucket", phase: "recover", aim: { x: 1, y: 0 }, elapsedSeconds: 0.1 }).act).toMatchObject({ look: { kind: "pour", phase: "recover" }, share: 0.5 });
    expect(of({ kind: "fill", gadget: "bucket", elapsedSeconds: 0.25 }).act).toMatchObject({ look: { kind: "fill" }, share: 0.5 });
    expect(of({ kind: "eat", food: "soup", elapsedSeconds: 0.6 }).act).toMatchObject({ look: { kind: "eat" }, share: 0.5 });
    expect(of({ kind: "dodge", direction: "left", elapsedSeconds: 0.15 }).act).toMatchObject({ look: { kind: "dodge" }, share: 0.5 });
  });

  it("behält beim Essen auf der Leiter die Waffe auf dem Rücken, sonst steckt sie weg", () => {
    const eating = of({ kind: "eat", food: "soup", elapsedSeconds: 0.6 }, {}, { pose: "climb" });
    const plain = { breathless: false, backward: false };
    expect(guiseOf(eating, { ...plain, pose: "climb" })).toEqual({ action: { kind: "eat", food: "soup" }, holds: "hook" });
    expect(guiseOf(eating, { ...plain, pose: "idle" })).toEqual({ action: { kind: "eat", food: "soup" } });
    expect(guiseOf({ act: eating.act }, { ...plain, pose: "climb" })).toEqual({ action: { kind: "eat", food: "soup" } });
  });

  it("zeigt das Bossstück an der Waffe, zu der es gehört, und nur dort", () => {
    const withClaw = { ...content, items: [...content.items, { id: "claw", kind: "tool", fits: { weapon: "hook", throwFactor: 2 } } as const] };
    const g = fight();
    const look = (player: PlayerState) => guiseOf(figureOf(withClaw, player, calm), { breathless: false, backward: false, pose: "idle" });
    expect(look(g.player("a"))).toEqual({ holds: "hook" });
    const owner = { ...g.player("a"), inventory: { counts: { ...g.counts("a"), claw: 1 } } };
    expect(look(owner)).toEqual({ holds: "hook", fitted: "claw" });
    expect(look({ ...owner, fighter: { ...g.fighter(), action: attack({}) } })).toMatchObject({ action: { kind: "attack" }, fitted: "claw" });
    expect(look({ ...owner, fighter: { ...g.fighter(), hand: "ranged" } })).toEqual({ holds: "harpoon" });
    expect(likelyGuises(withClaw, owner).filter(({ guise }) => guise.holds === "hook").every(({ guise }) => guise.fitted === "claw")).toBe(true);
  });

  it("hält den Schild auch beim Zielen nach oben vor sich und reißt ihn nur im leichten Stoß hoch", () => {
    const plate = { ...content.items.find(({ id }) => id === "hook")!, id: "hull-plate" } as (typeof content.items)[number];
    const withPlate = { ...content, items: [...content.items, plate] };
    const g = fight();
    const owner = { ...g.player("a"), fighter: { ...g.fighter(), equipment: { ...g.fighter().equipment, melee: "hull-plate" } } };
    const aimOf = (change: Parameters<typeof attack>[0]) => {
      const look = figureOf(withPlate, { ...owner, fighter: { ...owner.fighter, action: attack({ weapon: "hull-plate", aim: { x: 0, y: -1 }, ...change }) } }, calm).act?.look;
      return look?.kind === "attack" ? look.aim : null;
    };
    expect([aimOf({ heavy: true, phase: "strike" }), aimOf({ phase: "windup" }), aimOf({ phase: "strike" })]).toEqual(["level", "level", "up"]);
  });

  it("geht beim Schieben mit dem Weg, auch nach links vorwärts", () => {
    const share = (x: number, facing: "left" | "right") => of(null, { ...calm, pushes: true }, { position: { x, y: 5 }, facing, pose: "run" }).act;
    expect(share(4.5, "right")).toEqual({ look: { kind: "push", moving: true }, share: 0.25 });
    expect(share(3.5, "left")).toEqual({ look: { kind: "push", moving: true }, share: 0.25 });
    // Die Waffe kommt dabei auf den Rücken und verschwindet nicht.
    expect(guiseOf(of(null, { ...calm, pushes: true }, { pose: "run" }), { breathless: false, backward: false, pose: "run" })).toEqual({ action: { kind: "push", moving: true }, holds: "hook" });
  });

  it("kniet kurz, wenn sie etwas hinstellt, im Laufen kürzer und nie mitten in einem Schlag", () => {
    const placed = (age: number) => ({ ...calm, placed: { gadget: "klemme", age } });
    expect(of(null, placed(0.17)).act).toMatchObject({ look: { kind: "place", gadget: "klemme" }, share: 0.5 });
    expect(of(null, placed(0.17), { pose: "run" }).act).toBeNull();
    expect(of(null, placed(1)).act).toBeNull();
    expect(of(attack(), placed(0.1)).act?.look.kind).toBe("attack");
  });

  it("an der Leine zählen die Felder, hängend die Zeit, und sie sieht, ob vor ihr eine Wand ist", () => {
    const rope = { gadget: "klemme", at: { x: 4, y: 2 }, to: { x: 3.5, y: 9 } };
    const hanging = { ...fight().player("a"), pose: "climb", rope, position: { x: 3.5, y: 5 }, velocity: { x: 0, y: 4 } } as const;
    const world = { isSolid: (x: number, y: number) => x === 4 && y >= 2 && y < 6 };
    expect(ropesOf({ tick: 0 }, world, hanging)).toEqual({ moving: true, wall: true, share: 0.5 });
    expect(ropesOf({ tick: 60 }, world, { ...hanging, velocity: { x: 0, y: 0 }, position: { x: 3.5, y: 7.4 } })).toEqual({ moving: false, wall: false, share: 0.5 });
    expect(ropesOf({ tick: 0 }, world, { ...hanging, rope: null })).toBeNull();
    const act = of(null, { ...calm, ropes: { moving: true, wall: true, share: 0.5 } }, { pose: "climb" });
    expect(guiseOf(act, { breathless: false, backward: false, pose: "climb" })).toEqual({ action: { kind: "rope", moving: true, wall: true }, holds: "hook" });
  });

  it("zuckt bei einem Treffer, aber nicht mitten im eigenen Schlag", () => {
    expect(of(null, { hurtSeconds: 0.09 }).act).toMatchObject({ look: { kind: "hurt" }, share: 0.5 });
    expect(of(attack({ elapsedSeconds: 0.1 }), { hurtSeconds: 0.09 }).act?.look.kind).toBe("hurt");
    expect(of(attack({ phase: "strike" }), { hurtSeconds: 0.09 }).act?.look.kind).toBe("attack");
    expect(of(null, { hurtSeconds: 0.09 }, { pose: "swim" }).act).toBeNull();
  });

  it("läuft nach dem Wurf weiter, während die Harpune noch unterwegs ist, und zuckt dann auch bei einem Treffer", () => {
    const thrown = (elapsedSeconds: number) => attack({ weapon: "harpoon", phase: "strike", elapsedSeconds });
    const out = { isHarpoonOut: true };
    // Der Wurf selbst ist in jeder Haltung zu sehen, danach nur noch im Stehen.
    for (const pose of ["run", "jump", "fall", "idle"] as const) expect(of(thrown(0.1), out, { pose }).act?.look).toMatchObject({ kind: "attack", phase: "strike" });
    for (const pose of ["run", "jump", "fall"] as const) expect(of(thrown(0.3), out, { pose }).act).toBeNull();
    expect(of(thrown(0.3), out, { pose: "idle" }).act?.share).toBeGreaterThan(1);
    expect(of(thrown(0.1), { ...out, hurtSeconds: 0.09 }).act?.look.kind).toBe("attack");
    expect(of(thrown(0.3), { ...out, hurtSeconds: 0.09 }).act?.look.kind).toBe("hurt");
  });

  it("merkt schon im selben Bild, dass die Harpune zurück ist", () => {
    const g = fight();
    g.command("a", { type: "takeInHand", hand: "ranged" });
    g.step({ a: { mine: true, aim: { x: 20, y: 2 } } });
    g.runUntil(() => (g.state().projectiles ?? []).length > 0);
    const flying = watchHarpoon(g.state(), "a", { isHarpoonOut: false, sinceCatch: Infinity });
    expect(flying).toEqual({ isHarpoonOut: true, sinceCatch: Infinity });
    expect(watchHarpoon(g.state(), "b", { isHarpoonOut: false, sinceCatch: Infinity }).isHarpoonOut).toBe(false);
    g.runUntil(() => (g.state().projectiles ?? []).length === 0);
    const back = watchHarpoon(g.state(), "a", flying);
    expect(back).toEqual({ isHarpoonOut: false, sinceCatch: 0 });
    expect(figureOf(content, g.player("a"), { hurtSeconds: 0, ...back }).act?.look).toMatchObject({ phase: "recover" });
    expect(watchHarpoon(g.state(), "a", { isHarpoonOut: false, sinceCatch: 0.1 })).toEqual({ isHarpoonOut: false, sinceCatch: 0.1 });
  });

  it("fängt die Harpune auf, aber alles Neue geht vor", () => {
    const g = fight();
    g.command("a", { type: "takeInHand", hand: "ranged" });
    g.step();
    const player = g.player("a");
    const caught = { ...calm, sinceCatch: 0.05 };
    expect(figureOf(content, player, caught).act?.look).toMatchObject({ kind: "attack", weapon: "harpoon", phase: "recover" });
    expect(figureOf(content, player, { ...caught, sinceCatch: 0.2 }).act).toBeNull();
    const again = { ...player, fighter: { ...g.fighter(), action: attack({ weapon: "harpoon" }) } };
    expect(figureOf(content, again, caught).act?.look).toMatchObject({ phase: "windup" });
  });
});

describe("Abfangen", () => {
  const recover = attack({ weapon: "oar", phase: "recover", heavy: true, elapsedSeconds: 0.1 });

  it("reißt das Blatt nur dann hoch, wenn sie wirklich etwas abgefangen hat", () => {
    expect(of(recover, { hasCaught: true }).act?.look).toMatchObject({ phase: "recover", caught: true });
    expect(of(recover).act?.look).not.toHaveProperty("caught");
    expect(of({ ...recover, phase: "strike" }, { hasCaught: true }).act?.look).not.toHaveProperty("caught");
    expect(of({ ...recover, heavy: false }, { hasCaught: true }).act?.look).not.toHaveProperty("caught");
  });

  it("malt den Gegenschlag vor, aber nur für eine Waffe, die abfangen kann", () => {
    const g = fight();
    const paintedWith = (melee: string) => {
      const player = g.player("a");
      const fighter = g.fighter();
      const guises = likelyGuises(content, { ...player, fighter: { ...fighter, equipment: { ...fighter.equipment, melee } } });
      return guises.filter(({ guise: { action } }) => action?.kind === "attack" && action.caught).length;
    };
    expect(paintedWith("oar")).toBeGreaterThan(0);
    expect(paintedWith("hook")).toBe(0);
  });
});

describe("Welches Bild gerade dran ist", () => {
  it("verteilt sie gleichmäßig und bleibt auf dem letzten stehen", () => {
    expect([0, 0.24, 0.25, 0.99, 1, 7].map((share) => frameOf(share, 4))).toEqual([0, 0, 1, 3, 3, 3]);
  });
});

describe("Vorher malen", () => {
  it("kennt jede Haltung der Ausrüstung genau einmal", () => {
    const g = fight();
    const keys = likelyGuises(content, g.player("a")).map((guise) => JSON.stringify(guise));
    expect(new Set(keys).size).toBe(keys.length);
    for (const weapon of ["hook", "harpoon"]) expect(keys.some((key) => key.includes(weapon) && key.includes("windup"))).toBe(true);
    expect(keys.some((key) => key.includes("hammer"))).toBe(false);
    const { fighter: _, ...peaceful } = g.player("a");
    expect(likelyGuises(content, peaceful)).toEqual([]);
  });

  it("malt auch vor, was sie zum Arbeiten in der Hand hat, und die Tasche am Rücken", () => {
    const player = { ...fight().player("a"), inventory: bagOf({ item: "ladder", count: 1 }, { item: "pickaxe", count: 1 }) };
    const thingsOf = (change: Partial<PlayerState>) => new Set(likelyGuises(content, { ...player, ...change }).map(({ guise }) => guise.holds));
    expect(thingsOf({}).has("pickaxe")).toBe(true);
    expect(thingsOf({ selectedPlaceable: "ladder" }).has("ladder")).toBe(true);
    const packed = likelyGuises(content, player, { bag: "sack" });
    expect(packed.every(({ guise }) => guise.bag === "sack")).toBe(true);
    expect(packed.some(({ pose }) => pose === "swim")).toBe(true);
    expect(packed.some(({ guise }) => guise.soaked)).toBe(true);
  });

  it("trägt überall die Kleidung, schwimmt darin und kommt nass heraus", () => {
    const player = fight().player("a");
    const wears = { chest: "jacket" };
    const bare = likelyGuises(content, player);
    const dressed = likelyGuises(content, player, { wears });
    expect(bare.some(({ guise }) => guise.wears || guise.soaked)).toBe(false);
    expect(dressed.every(({ guise }) => guise.wears === wears)).toBe(true);
    expect(new Set(dressed.filter(({ pose }) => pose === "swim").map(({ guise }) => guise.gaze)).size).toBe(9);
    expect(new Set(dressed.filter(({ guise }) => guise.soaked).map(({ pose }) => pose))).toEqual(new Set(["idle", "run", "jump", "fall", "climb"]));
    expect(new Set(dressed.map((guise) => JSON.stringify(guise))).size).toBe(dressed.length);
  });
});
