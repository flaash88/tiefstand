import { describe, expect, it } from "vitest";
import type { FighterState, GameContent, ItemId, PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { clear, itemAt, placeOf, put, settled, shift, takes, wear } from "./places";
import { ownPlayer } from "./views";

const strike = { kind: "strike", windupSeconds: 0.1, damage: 10, reach: 3, knockback: 2, activeSeconds: 0.1, recoverSeconds: 0.2 } as const;
const shot = { kind: "shot", windupSeconds: 0.2, damage: 18, reach: 10, knockback: 2, speed: 20, cycleSeconds: 1.4 } as const;
const content: GameContent = testContent(testMap(["....", "####"], { x: 1, y: 1 }, 1), {
  items: [
    { id: "holz", kind: "material" },
    { id: "hacke", kind: "tool", miningPower: 1 },
    { id: "lunge", kind: "tool", airBonusSeconds: 5 },
    { id: "leiter", kind: "placeable", places: "ladder" },
    { id: "steg", kind: "placeable", places: "ladder" },
    { id: "haken", kind: "weapon", slot: "melee", light: strike, heavy: strike },
    { id: "hammer", kind: "weapon", slot: "melee", light: strike, heavy: strike },
    { id: "harpune", kind: "weapon", slot: "ranged", light: shot, heavy: shot },
    { id: "suppe", kind: "food", heals: 25, eatSeconds: 1 },
  ],
  recipes: [],
});
const base = ownPlayer(createSoloSession(content, { seed: 1 }));
const FIGHTER: FighterState = {
  health: 100, maxHealth: 100, equipment: { melee: "haken", ranged: null, gadget: null }, hand: "tool", charges: {}, action: null,
  graceSeconds: 0, dodgeCooldownSeconds: 0, eatCooldownSeconds: 0, healing: null, boost: null, difficulty: "normal",
};
const ALL = { holz: 3, hacke: 1, lunge: 1, leiter: 4, steg: 2, haken: 1, hammer: 1, suppe: 1 };
/** `places`: Was auf 4 bis 9 liegt. */
const player = (places: readonly (ItemId | null)[] = [], counts: Record<string, number> = ALL, isArranged = false): PlayerState => ({
  ...base,
  inventory: { counts },
  fighter: FIGHTER,
  hotbar: { places: Array.from({ length: 6 }, (_, index) => places[index] ?? null), isArranged },
});
const laid = (...places: (ItemId | null)[]) => ({ type: "arrangeHotbar", hotbar: { places: Array.from({ length: 6 }, (_, index) => places[index] ?? null), isArranged: true } });

describe("Was auf einen Platz passt", () => {
  const where = (item: ItemId, from = player()) => Array.from({ length: 9 }, (_, place) => place).filter((place) => takes(content, from, item, place)).map((place) => place + 1);
  it("Platz 1 bis 3 sind fest, 4 bis 9 nehmen alles, was man in die Hand nehmen, bauen oder essen kann", () => {
    expect(where("hacke")).toEqual([1]);
    expect(where("hammer")).toEqual([2, 4, 5, 6, 7, 8, 9]);
    expect(where("leiter")).toEqual([4, 5, 6, 7, 8, 9]);
    expect(where("suppe")).toEqual([4, 5, 6, 7, 8, 9]);
    expect([where("holz"), where("lunge"), where("gibtsnicht")]).toEqual([[], [], []]);
  });
  it("tragen kann man nur, was man hat, hinlegen schon vorher", () => {
    expect(where("harpune")).toEqual([4, 5, 6, 7, 8, 9]);
    expect(where("harpune", player([], { harpune: 1 }))).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });
});

describe("Schnellleiste ordnen", () => {
  it("legt ein Ding hin und verdrängt, was dort lag", () => {
    expect(put(content, player(), "leiter", 4)).toEqual([laid(null, "leiter")]);
    expect(put(content, player(["steg"]), "leiter", 3)).toEqual([laid("leiter")]);
  });
  it("tauscht, wenn es schon auf einem anderen Platz lag", () => {
    expect(put(content, player(["leiter", null, "steg"]), "leiter", 5)).toEqual([laid("steg", null, "leiter")]);
    expect(shift(content, player(["leiter", "steg"]), 4, 3)).toEqual([laid("steg", "leiter")]);
    expect(shift(content, player(["leiter"]), 3, 8)).toEqual([laid(null, null, null, null, null, "leiter")]);
  });
  it("tut nichts, wenn es dort nicht hingehört oder schon liegt", () => {
    for (const [item, place] of [["holz", 4], ["leiter", 0], ["leiter", 2], ["leiter", 3], ["haken", 1], ["hacke", 0]] as const) expect(put(content, player(["leiter"]), item, place)).toEqual([]);
    expect(shift(content, player(["leiter"]), 3, 3)).toEqual([]);
    expect(shift(content, player(["leiter"]), 3, 1)).toEqual([]);
    expect(shift(content, player(["leiter"]), 7, 4)).toEqual([]);
  });
  it("trägt eine Waffe, die man auf Platz 2 legt, und die alte nimmt ihren Platz", () => {
    expect(put(content, player(), "hammer", 1)).toEqual([{ type: "equip", item: "hammer" }]);
    const swapped = [{ type: "equip", item: "hammer" }, laid(null, "haken")];
    expect(shift(content, player([null, "hammer"]), 4, 1)).toEqual(swapped);
    expect(shift(content, player([null, "hammer"]), 1, 4)).toEqual(swapped);
  });
  it("legt dabei keine Waffe auf zwei eigene Plätze", () => {
    expect(put(content, player(["haken", "hammer"]), "hammer", 1)).toEqual([{ type: "equip", item: "hammer" }, laid("haken")]);
  });
  it("zieht eine getragene Waffe auf ein Bauteil, und das Bauteil weicht auf einen freien Platz aus", () => {
    expect(shift(content, player(["leiter", "steg"]), 1, 3)).toEqual([laid("haken", "steg", "leiter")]);
    expect(shift(content, player(["leiter", "steg", "suppe", "hammer", "harpune", "x"]), 1, 3)).toEqual([]);
    expect(shift(content, player(["leiter", "haken"]), 1, 3)).toEqual([laid("haken", "leiter")]);
  });
  it("leert nur eigene Plätze", () => {
    expect(clear(player(["leiter", "steg"]), 3)).toEqual([laid(null, "steg")]);
    expect([clear(player(), 5), clear(player(), 0), clear(player(), 1)]).toEqual([[], [], []]);
  });
  it("weiß, wo etwas liegt, Getragenes zuerst", () => {
    const now = player(["haken", "leiter"]);
    expect(["hacke", "haken", "leiter", "steg"].map((item) => placeOf(content, now, item))).toEqual([0, 1, 4, null]);
    expect(itemAt(content, { ...now, inventory: { counts: {} } }, 0)).toBeNull();
  });
});

describe("Andere Waffe in die Hand", () => {
  const equip = (item: ItemId) => ({ type: "equip", item });
  it("legt die alte auf den ersten freien Platz, und alle Zahlen bleiben", () => {
    expect(wear(player(["hammer", "leiter"], ALL, true), "hammer", "melee")).toEqual([equip("hammer"), laid("hammer", "leiter", "haken")]);
    expect(wear(player(["hammer"]), "hammer", "melee")[1]).toMatchObject({ hotbar: { isArranged: false } });
  });
  it("tauscht bei voller Leiste, damit man zurückwechseln kann", () => {
    const full = ["hammer", "leiter", "steg", "suppe", "x", "y"];
    expect(wear(player(full, ALL, true), "hammer", "melee")).toEqual([equip("hammer"), laid("haken", ...full.slice(1))]);
    expect(wear(player(["z", ...full.slice(1)], ALL, true), "hammer", "melee")).toEqual([equip("hammer")]);
  });
  it("ändert nichts an den Plätzen, wenn beide schon einen haben oder man noch keine trägt", () => {
    expect(wear(player(["hammer", "haken"]), "hammer", "melee")).toEqual([equip("hammer")]);
    expect(wear(player(["harpune"]), "harpune", "ranged")).toEqual([equip("harpune")]);
  });
});

describe("Neues legt sich selbst hin", () => {
  it("in den ersten freien Platz, ohne etwas zu verrücken", () => {
    expect(settled(content, player([null, "suppe"], { leiter: 1, steg: 1, suppe: 1, holz: 4 }))).toEqual({ isArranged: false, places: ["leiter", "suppe", "steg", null, null, null] });
  });
  it("auch in einem alten Stand ohne Leiste, und die getragene Waffe steht nicht doppelt da", () => {
    const { hotbar: _, ...old } = player();
    expect(settled(content, old)?.places).toEqual(["leiter", "steg", "hammer", "suppe", null, null]);
  });
  it("behält den Platz, wenn gerade keines mehr da ist", () => {
    expect(settled(content, player(["leiter"], { steg: 1 }))?.places).toEqual(["leiter", "steg", null, null, null, null]);
  });
  it("nicht mehr, sobald man selbst geordnet hat, und nicht, wenn nichts zu tun ist", () => {
    expect(settled(content, player([], ALL, true))).toBeNull();
    expect(settled(content, player([], { holz: 9, hacke: 1 }))).toBeNull();
    expect(settled(content, player(["suppe", "steg", "a", "b", "c", "d"], { leiter: 1 }))).toBeNull();
  });
});
