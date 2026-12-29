import { describe, expect, it } from "vitest";
import type { FighterAction, PlayerState } from "../../contracts";
import { fight, fightContent } from "../../core/testCombat";
import { figureOf, frameOf, likelyGuises } from "./figureAction";

const content = fightContent(["....", "####"], { x: 1, y: 0 });
const calm = { hurtSeconds: 0, sinceCatch: Infinity, isHarpoonOut: false };
const of = (action: FighterAction | null, facts: Partial<typeof calm> = {}, change: Partial<PlayerState> = {}) => {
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

  it("zuckt bei einem Treffer, aber nicht mitten im eigenen Schlag", () => {
    expect(of(null, { hurtSeconds: 0.09 }).act).toMatchObject({ look: { kind: "hurt" }, share: 0.5 });
    expect(of(attack({ elapsedSeconds: 0.1 }), { hurtSeconds: 0.09 }).act?.look.kind).toBe("hurt");
    expect(of(attack({ phase: "strike" }), { hurtSeconds: 0.09 }).act?.look.kind).toBe("attack");
    expect(of(null, { hurtSeconds: 0.09 }, { pose: "swim" }).act).toBeNull();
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
});
