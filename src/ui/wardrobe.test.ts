import { describe, expect, it } from "vitest";
import { houseBenches } from "./testBenches";
import type { GameContent, PlayerState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { drawSelfAt } from "../art/self";
import { createSoloSession } from "../core/soloSession";
import { loadWorld } from "../engine/content";
import { finds } from "./recipes";
import { itemName, ownPlayer } from "./views";
import { fittedOn, fittingsFor, gearOf, hasVeiled, LEFT, RIGHT, WEAR_SLOTS, type WearSlot } from "./wardrobe";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const carrying = (counts: Record<string, number>, worn?: PlayerState["worn"]): PlayerState => ({ ...start, inventory: { counts }, ...(worn && { worn }) });
const at = (slot: WearSlot, player: PlayerState, known: GameContent = content) => fittingsFor(known, slot, player, player, houseBenches(true, ["sewing-table"])).map((fit) => [fit.kind, fit.item]);

describe("Plätze um die Figur", () => {
  it("sind sechs, drei links und drei rechts, jeder mit Namen und Satz", () => {
    expect([LEFT.length, RIGHT.length, new Set(WEAR_SLOTS).size]).toEqual([3, 3, 6]);
    expect(WEAR_SLOTS.filter((slot) => !texts.carried.wear[slot].name || !texts.carried.wear[slot].empty)).toEqual([]);
  });
  it("nennt zuerst, was man trägt, dann die Tasche, dann was sich craften lässt", () => {
    const second: GameContent = { ...content, items: [...content.items, { id: "südwester", kind: "clothing", slot: "head", protectionPercent: 3, effect: {} }, { id: "helm", kind: "clothing", slot: "head", protectionPercent: 9, effect: {} }], recipes: [{ id: "helm", station: "harbor", cost: [{ item: "salt", count: 1 }], result: { item: "helm", count: 1 } }, ...content.recipes] };
    expect(at("head", carrying({ "sailcloth-cap": 1, südwester: 1 }, { head: "südwester" }), second)).toEqual([["worn", "südwester"], ["carried", "sailcloth-cap"], ["recipe", "helm"]]);
  });
  it("sagt beim Craftbaren, was fehlt", () => {
    const [cap] = fittingsFor(content, "head", carrying({ sailcloth: 1 }), carrying({ sailcloth: 1 }), houseBenches(true, ["sewing-table"]));
    expect(cap).toMatchObject({ kind: "recipe", item: "sailcloth-cap", status: "missingItems", missing: [{ item: "algae-fiber" }] });
  });
  it("lässt Abgelegtes in der Tasche liegen", () => {
    expect(at("chest", carrying({ "sailcloth-jacket": 1 }, { chest: null }))).toEqual([["carried", "sailcloth-jacket"]]);
  });
  it("zählt Flossen zu den Füßen und die Lufttasche zur Luft, die Gürtellaterne zum Licht", () => {
    const fins: GameContent = { ...content, items: [...content.items, { id: "flossen", kind: "clothing", slot: "fins", protectionPercent: 0, effect: { swimSpeedFactor: 1.2 } }] };
    expect(at("feet", carrying({ "sailcloth-boots": 1, flossen: 1 }, { feet: "sailcloth-boots", fins: "flossen" }), fins)).toEqual([["worn", "sailcloth-boots"], ["worn", "flossen"]]);
    expect(at("air", carrying({ "air-pouch": 1 }, { air: "air-pouch" }))).toEqual([["worn", "air-pouch"]]);
    expect(at("light", carrying({}))).toEqual([["recipe", "belt-lantern"]]);
  });
  it("weiß, wo noch etwas im Dunkeln liegt", () => {
    const veiled = content.recipes.filter(({ id }) => id === "sailcloth-boots");
    expect(WEAR_SLOTS.filter((slot) => hasVeiled(content, slot, veiled))).toEqual(["feet"]);
  });
  it("zeigt die gewählte Waffe in der Hand und die andere auf dem Rücken", () => {
    const { fighter } = start;
    if (!fighter) throw new Error("Ohne Kampfwerte trägt sie keine Waffe.");
    const armed = (hand: "tool" | "melee"): PlayerState => ({ ...start, fighter: { ...fighter, hand, equipment: { ...fighter.equipment, melee: "boat-hook", ranged: "harpoon", gadget: "bucket" } } });
    expect(gearOf(armed("melee"), true)).toEqual({ hand: "boat-hook", back: ["harpoon"], belt: "bucket", pouch: true, pieces: {} });
    expect(gearOf(armed("tool"), false)).toEqual({ hand: null, back: ["boat-hook", "harpoon"], belt: "bucket", pouch: false, pieces: {} });
  });
  it("zeigt an ihr den Beschlag vom besten Stück in der Tasche", () => {
    const { fighter } = start;
    if (!fighter) throw new Error("Ohne Kampfwerte trägt sie keine Waffe.");
    const slots = [{ item: "boat-hook", count: 1 }, { item: "boat-hook", count: 1, piece: { upgrades: 1, isFine: true } }];
    const player: PlayerState = { ...start, inventory: { counts: { "boat-hook": 2 }, slots }, fighter: { ...fighter, hand: "melee", equipment: { ...fighter.equipment, melee: "boat-hook" } } };
    expect(gearOf(player, false).pieces).toEqual({ "boat-hook": { upgrades: 1, isFine: true } });
  });
});

describe("Was an der Waffe sitzt", () => {
  const { fighter } = start;
  const part = content.items.find((item) => item.kind === "tool" && item.fits);
  if (!fighter || part?.kind !== "tool" || !part.fits) throw new Error("Im Inhalt fehlt etwas");
  const { id, fits } = part;
  const armed = (melee: string, hand: "tool" | "melee", count = 1): PlayerState => ({ ...start, inventory: { counts: { [id]: count } }, fighter: { ...fighter, hand, equipment: { ...fighter.equipment, melee } } });
  const seen = (player: PlayerState) => fittedOn(content, player, gearOf(player, false));

  it("sieht man in der Hand und auf dem Rücken, aber nur an der passenden Waffe und nur, wenn man es hat", () => {
    expect([seen(armed(fits.weapon, "melee")), seen(armed(fits.weapon, "tool"))]).toEqual([id, id]);
    expect([seen(armed("boat-hook", "melee")), seen(armed(fits.weapon, "melee", 0))]).toEqual([undefined, undefined]);
  });

  it("ändert das Bild in der Tasche", () => {
    for (const hand of ["melee", "tool"] as const) {
      const player = armed(fits.weapon, hand);
      const draw = (fitted?: string) => drawSelfAt({ slot: 0, local: true, ...(fitted && { fitted }) }, gearOf(player, false), 0).data;
      expect(draw(seen(player))).not.toEqual(draw());
    }
  });
});

describe("Namen mit weichem Trennstrich", () => {
  it("findet man wie geschrieben", () => {
    expect([finds("segeltuchjacke", itemName(content, "sailcloth-jacket")), finds("tuchstiefel", itemName(content, "sailcloth-boots"))]).toEqual([true, true]);
  });
});
