import { describe, expect, it } from "vitest";
import type { FighterState, GameContent, PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { biteWait, boostView, candleView, createAlarm, createDoubleTap, foodFor, gadgetView, isHolding, leftView, nextGrip, rightClick, rightView, toHold, usesGadget, whyNotEat } from "./fight";
import { ownPlayer } from "./views";

const strike = { kind: "strike", windupSeconds: 0.1, damage: 10, reach: 3, knockback: 2, activeSeconds: 0.1, recoverSeconds: 0.2 } as const;
const shot = { kind: "shot", windupSeconds: 0.2, damage: 18, reach: 10, knockback: 2, speed: 20, cycleSeconds: 1.4 } as const;
const content: GameContent = testContent(testMap(["....", "####"], { x: 1, y: 1 }, 1), {
  items: [
    { id: "holz", kind: "material" },
    { id: "faust", kind: "tool", airBonusSeconds: 5 },
    { id: "hacke", kind: "tool", miningPower: 1 },
    { id: "leiter", kind: "placeable", places: "ladder" },
    { id: "haken", kind: "weapon", slot: "melee", light: strike, heavy: { ...strike, windupSeconds: 0.4 } },
    { id: "harpune", kind: "weapon", slot: "ranged", light: shot, heavy: { ...shot, windupSeconds: 0.6 } },
    { id: "eimer", kind: "gadget", use: { kind: "pour", charges: 2, windupSeconds: 0.2, recoverSeconds: 0.2, fillSeconds: 0.5, reach: 3, width: 3 } },
    { id: "keks", kind: "food", heals: 10, eatSeconds: 1 },
    { id: "brot", kind: "food", heals: 30, eatSeconds: 1 },
    { id: "suppe", kind: "food", heals: 25, eatSeconds: 1, boost: { seconds: 60, airBonusSeconds: 10 } },
  ],
  recipes: [{ id: "leiter", station: "anywhere", cost: [{ item: "holz", count: 1 }], result: { item: "leiter", count: 1 } }],
});
const base = ownPlayer(createSoloSession(content, { seed: 1 }));
const FIGHTER: FighterState = {
  health: 100, maxHealth: 100, equipment: { melee: "haken", ranged: "harpune", gadget: "eimer" }, hand: "tool", charges: {}, action: null,
  graceSeconds: 0, dodgeCooldownSeconds: 0, eatCooldownSeconds: 0, healing: null, boost: null, difficulty: "normal",
};
const player = (fighter: Partial<FighterState> | null = {}, change: Partial<PlayerState> = {}): PlayerState => ({ ...base, ...change, ...(fighter ? { fighter: { ...FIGHTER, ...fighter } } : {}) });
const carrying = (counts: Record<string, number>, fighter: Partial<FighterState> = {}) => player(fighter, { inventory: { counts } });

describe("Kerze", () => {
  it("fehlt ohne Kampf und ist nur zu sehen, wenn man sie braucht", () => {
    expect(candleView(player(null), true)).toBeNull();
    expect(candleView(player(), false)?.visible).toBe(false);
    expect(candleView(player(), true)?.visible).toBe(true);
    expect(candleView(player({ health: 99 }), false)?.visible).toBe(true);
  });

  it("wird unter einem Viertel klein und geht bei einer Ohnmacht aus", () => {
    expect(candleView(player({ health: 25 }), false)).toMatchObject({ isLow: false, isOut: false });
    expect(candleView(player({ health: 24 }), false)).toMatchObject({ isLow: true, isOut: false });
    expect(candleView(player({ health: 0 }), false)).toMatchObject({ isLow: false, isOut: true });
  });

  it("zeigt nie mehr kommende Heilung, als Platz hat", () => {
    expect(candleView(player({ health: 95, healing: { amount: 12, secondsLeft: 3 } }), false)?.coming).toBe(5);
  });
});

describe("Hilfsmittel und Essen", () => {
  it("zeigt, wie voll der Eimer ist und ob er bereit ist", () => {
    expect(gadgetView(content, player(), "eimer")).toEqual({ total: 2, full: 0, isReady: false });
    expect(gadgetView(content, player({ charges: { eimer: 1 } }), "eimer")).toEqual({ total: 2, full: 1, isReady: true });
    expect(gadgetView(content, player({ charges: { eimer: 2 }, action: { kind: "pour", gadget: "eimer", phase: "windup", elapsedSeconds: 0, aim: { x: 1, y: 0 } } as never }), "eimer")).toMatchObject({ full: 2, isReady: false });
    expect(gadgetView(content, player(), "haken")).toBeNull();
    expect(gadgetView(content, player(null), "eimer")).toBeNull();
  });

  it("füllt sich sichtbar", () => {
    const filling = (elapsedSeconds: number) => gadgetView(content, player({ action: { kind: "fill", gadget: "eimer", elapsedSeconds } }), "eimer");
    expect(filling(0.1)).toEqual({ total: 2, full: 0, isReady: false });
    expect(filling(0.3)).toEqual({ total: 2, full: 1, isReady: false });
  });

  it("sagt, was wirkt und wie lange die Pause noch dauert", () => {
    expect(boostView(content, player())).toBeNull();
    expect(boostView(content, player({ boost: { food: "suppe", secondsLeft: 15 } }))).toEqual({ food: "suppe", secondsLeft: 15, seconds: 60 });
    expect(boostView(content, player({ boost: { food: "keks", secondsLeft: 15 } }))).toBeNull();
    const eating = { eating: { cooldownSeconds: 12 } };
    const hungry = { ...content, tuning: { ...content.tuning, combat: eating } } as unknown as GameContent;
    expect(biteWait(hungry, player({ eatCooldownSeconds: 6 }))).toBe(0.5);
    expect(biteWait(hungry, player())).toBe(0);
  });
});

describe("Maustasten", () => {
  const still = { projectiles: [] };
  it("links baut mit dem Werkzeug ab, sonst schlägt oder wirft es", () => {
    expect(leftView(content, still, carrying({ faust: 1 }))).toMatchObject({ does: "mine", item: null });
    expect(leftView(content, still, carrying({ faust: 1, hacke: 1 }))).toMatchObject({ does: "mine", item: "hacke" });
    expect(leftView(content, still, player({ hand: "melee" }))).toMatchObject({ does: "strike", item: "haken", isBusy: false });
    expect(leftView(content, still, player({ hand: "ranged" }))).toMatchObject({ does: "shoot", item: "harpune" });
  });

  it("füllt sich beim Ausholen, bis der Schlag schwer wird", () => {
    const attack = { kind: "attack", weapon: "haken", heavy: false, aim: { x: 1, y: 0 }, struck: [] } as const;
    const during = (phase: "windup" | "recover", elapsedSeconds: number) => leftView(content, still, player({ hand: "melee", action: { ...attack, phase, elapsedSeconds } }));
    expect(during("windup", 0.2)).toMatchObject({ windup: 0.5, isBusy: false });
    expect(during("windup", 3).windup).toBe(1);
    expect(during("recover", 0.2)).toMatchObject({ windup: 0, isBusy: true });
  });

  it("wartet, solange die eigene Harpune unterwegs ist", () => {
    const flying = { id: "1", kind: "harpoon", position: { x: 0, y: 0 }, velocity: { x: 1, y: 0 }, flown: 1, player: base.id, weapon: "harpune", heavy: false, isReturning: false, caught: null } as const;
    expect(leftView(content, { projectiles: [flying] }, player({ hand: "ranged" })).isBusy).toBe(true);
    expect(leftView(content, { projectiles: [{ ...flying, player: "schwester" }] }, player({ hand: "ranged" })).isBusy).toBe(false);
  });

  it("rechts gehört mit einer Waffe dem Hilfsmittel, sonst dem Ding oder dem Bauteil", () => {
    expect(rightView(content, player({ hand: "melee", charges: { eimer: 2 } }), true)).toEqual({ does: "pour", item: "eimer", count: 2, total: 2, isBusy: false });
    expect(rightView(content, player({ hand: "melee" }), true)).toMatchObject({ does: "fill", count: 0, total: 2 });
    expect(rightView(content, player(), true).does).toBe("interact");
    expect(rightView(content, player({}, { selectedPlaceable: "leiter", inventory: { counts: { leiter: 3 } } }), false)).toMatchObject({ does: "build", item: "leiter", count: 3 });
    expect(rightView(content, player(), false).does).toBe("none");
  });

  it("tut rechts nichts Falsches, wenn eine Waffe da ist, aber kein Hilfsmittel", () => {
    const bare = { hand: "melee", equipment: { ...FIGHTER.equipment, gadget: null } } as const;
    expect(usesGadget(player(bare).fighter)).toBe(false);
    expect(rightView(content, player(bare, { selectedPlaceable: "leiter" }), false).does).toBe("none");
    expect(rightView(content, player(bare), true).does).toBe("interact");
  });
});

describe("Auswählen", () => {
  it("geht mit dem Mausrad im Kreis durch Werkzeug, Waffen und vorhandene Bauteile", () => {
    const hotbar = { places: [null, "keks", "leiter", "haken", null, null], isArranged: true };
    let now = player({}, { inventory: { counts: { leiter: 2, keks: 1 } }, hotbar, selectedPlaceable: null });
    const seen: string[] = [];
    for (let turn = 0; turn < 4; turn++) {
      const next = nextGrip(content, now, 1);
      if (!next) throw new Error("nichts zu wählen");
      seen.push(`${next.hand} ${next.placeable}`);
      now = player({ hand: next.hand }, { inventory: now.inventory, hotbar, selectedPlaceable: next.placeable });
    }
    expect(seen).toEqual(["melee null", "ranged null", "tool leiter", "tool null"]);
    expect(nextGrip(content, player(), -1)).toEqual({ hand: "ranged", placeable: null });
  });

  it("lässt auf der Leiste auch Truhe und Werkbank nicht aus", () => {
    const withChest = { ...content, items: [...content.items, { id: "truhe", kind: "fixture", sets: "storage" }] } as unknown as GameContent;
    const now = player({ hand: "ranged" }, { inventory: { counts: { truhe: 1 } }, hotbar: { places: [null, "truhe"], isArranged: true }, selectedPlaceable: null });
    expect(nextGrip(withChest, now, 1)).toEqual({ hand: "tool", placeable: "truhe" });
  });

  it("findet zurück, wenn das gewählte Bauteil gerade aus ist, und bietet ohne alles nichts an", () => {
    expect(nextGrip(content, player({}, { selectedPlaceable: "leiter" }), 1)).toEqual({ hand: "melee", placeable: null });
    expect(nextGrip(content, player({ equipment: { melee: null, ranged: null, gadget: null } }), 1)).toBeNull();
  });

  it("nimmt für ein Bauteil zuerst wieder das Werkzeug, und merkt es sich neben einer Waffe", () => {
    const armed = player({ hand: "melee" }, { selectedPlaceable: "leiter" });
    expect(isHolding(armed, "leiter")).toBe(false);
    expect(toHold(armed, { hand: "tool", placeable: "leiter" })).toEqual([{ type: "takeInHand", hand: "tool" }]);
    expect(toHold(player({}, { selectedPlaceable: "leiter" }), { hand: "melee", placeable: null })).toEqual([{ type: "takeInHand", hand: "melee" }]);
    expect(toHold(player(null), { hand: "tool", placeable: "leiter" })).toEqual([{ type: "selectPlaceable", item: "leiter" }]);
  });
});

describe("Essen", () => {
  const all = { keks: 1, brot: 1, suppe: 1 };
  it("nimmt das Kleinste, das reicht, sonst das Größte", () => {
    expect(foodFor(content, carrying(all, { health: 92 }))).toBe("keks");
    expect(foodFor(content, carrying(all, { health: 72 }))).toBe("brot");
    expect(foodFor(content, carrying(all, { health: 5 }))).toBe("brot");
  });

  it("rechnet mit, was noch kommt, und überschreibt keine laufende Wirkung", () => {
    expect(foodFor(content, carrying(all, { health: 72, healing: { amount: 20, secondsLeft: 3 } }))).toBe("keks");
    const boost = { food: "suppe", secondsLeft: 40 };
    expect(foodFor(content, carrying(all, { health: 76, boost }))).toBe("brot");
    expect(foodFor(content, carrying({ suppe: 1 }, { health: 76, boost }))).toBe("suppe");
  });

  it("isst satt nur, was noch eine Wirkung bringt", () => {
    expect(foodFor(content, carrying(all))).toBe("suppe");
    expect(foodFor(content, carrying({ brot: 1 }))).toBe("notHungry");
    expect(foodFor(content, carrying(all, { boost: { food: "suppe", secondsLeft: 40 } }))).toBe("notHungry");
  });

  it("lässt sich auch einzeln wählen, aber nicht vergeuden", () => {
    expect(whyNotEat(content, carrying(all, { health: 90 }), "brot")).toBeNull();
    expect(whyNotEat(content, carrying(all), "brot")).toBe("notHungry");
    expect(whyNotEat(content, carrying(all), "suppe")).toBeNull();
    expect(whyNotEat(content, carrying(all, { boost: { food: "suppe", secondsLeft: 40 } }), "suppe")).toBe("notHungry");
    expect(whyNotEat(content, carrying({}, { health: 10 }), "brot")).toBe("nothingToEat");
    expect(whyNotEat(content, carrying(all, { health: 10, eatCooldownSeconds: 1 }), "brot")).toBe("stillChewing");
  });

  it("sagt, warum es nicht geht", () => {
    expect(foodFor(content, carrying({}, { health: 10 }))).toBe("nothingToEat");
    expect(foodFor(content, carrying(all, { health: 10, eatCooldownSeconds: 1 }))).toBe("stillChewing");
  });
});

describe("Kampfruhe und Ausweichen", () => {
  it("hält nach dem letzten Gegner noch kurz an", () => {
    const alarm = createAlarm();
    expect(alarm(false, 10)).toBe(false);
    expect(alarm(true, 11)).toBe(true);
    expect(alarm(false, 13.4)).toBe(true);
    expect(alarm(false, 13.6)).toBe(false);
  });

  it("endet, wenn ein älterer Stand geladen wird", () => {
    const alarm = createAlarm();
    alarm(true, 100);
    expect(alarm(false, 5)).toBe(false);
  });

  it("zählt zweimal kurz in dieselbe Richtung, und drei Drucke nur einmal", () => {
    let now = 0;
    const tap = createDoubleTap(() => now);
    const at = (time: number, way: "left" | "right") => {
      now = time;
      return tap(way);
    };
    expect([at(0, "left"), at(150, "left"), at(300, "left")]).toEqual([false, true, false]);
    expect([at(1000, "left"), at(1100, "right"), at(1500, "right")]).toEqual([false, false, false]);
  });
});

describe("Rechtsklick", () => {
  const at = { x: 3, y: 2 };
  const nothing = { targetTile: null, buildPreview: null, aimedObject: null, nearbyTile: null, nearbyStorage: null };
  const plank = (problem: "tooFar" | "occupied" | null) => ({ ...nothing, targetTile: problem === null ? at : null, buildPreview: { at, item: "plank-platform", problem } });
  const onPicture = () => true;

  it("baut mit einem Bauteil in der Hand, auch wenn das Bild eines Dings darüber ragt", () => {
    expect(rightClick({}, plank(null), onPicture)).toBe("build");
  });

  it("sagt dort, wo die Vorschau rot ist, den Grund, statt ein Gespräch zu beginnen", () => {
    expect(rightClick({}, plank("tooFar"), onPicture)).toBe("build");
  });

  it("benutzt, wenn man genau auf das Ding zeigt, denn dort ist kein Platz", () => {
    expect(rightClick({}, { ...plank("occupied"), aimedObject: "chessboard" }, onPicture)).toBe("interact");
    expect(rightClick({}, { ...plank("occupied"), nearbyStorage: { id: "1", isAimed: true } }, onPicture)).toBe("interact");
    expect(rightClick({}, { ...plank("occupied"), nearbyStation: { id: "1", isAimed: true } }, onPicture)).toBe("interact");
  });

  it("benutzt ohne Bauteil wie bisher, was unter der Maus liegt oder darüber ragt", () => {
    expect(rightClick({}, nothing, onPicture)).toBe("interact");
    expect(rightClick({}, nothing, () => false)).toBe("build");
    expect(rightClick({}, { ...nothing, targetTile: at }, onPicture)).toBe("build");
  });
});
