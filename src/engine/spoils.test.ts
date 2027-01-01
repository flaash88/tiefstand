import { describe, expect, it } from "vitest";
import type { BossState, GameContent } from "../contracts";
import { isKnownRecipe } from "../core/spoils";
import { testGame } from "../core/testGame";
import { loadWorld } from "./content";

const world: GameContent = loadWorld();
const arena = world.map.objects.find((object) => object.kind === "boss");
if (arena?.kind !== "boss") throw new Error("Arena fehlt");

/** Der Kampf ist vorbei. So sieht auch ein Stand aus, der vor diesen Belohnungen gespeichert wurde. */
function after(option: "slain" | "released", ids: readonly string[] = ["a"]) {
  const g = testGame(world, ids);
  g.step();
  g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] }, water: { ...g.state().water, surfaceY: 30 } });
  g.step();
  const bosses = (g.state().bosses ?? []).map((boss): BossState => ({ ...boss, mode: "settled" }));
  g.patch({ bosses, progress: { ...g.state().progress, decisions: { limeback: option } } });
  const fetch = (id: string) => {
    for (const object of world.map.objects) {
      if (object.kind !== "pickup" || !object.when?.some((condition) => condition.is === "bossSettled")) continue;
      g.patchPlayer(id, { position: { x: object.x + 0.5, y: object.y + 1 }, velocity: { x: 0, y: 0 } });
      g.step();
      if (g.focus(id).nearbyObject === object.id) g.press(id, { interact: true });
    }
  };
  return { ...g, fetch };
}

describe("Nach dem Kalkrücken, in der echten Welt", () => {
  it("liegen Stück und Probegerät bereit, für jeden eines und nur zum eigenen Ausgang", () => {
    const found = (["slain", "released"] as const).map((option) => {
      const g = after(option, ["a", "b"]);
      for (const id of ["a", "b"]) g.fetch(id);
      expect(g.counts("a")).toEqual(g.counts("b"));
      return g.counts("a");
    });
    expect(found).toEqual([{ "hull-plate": 1, "tilt-step": 1 }, { "limeback-claw": 1, "lure-stone": 1 }]);
  });

  it("sperrt vorher kein Feld, auf dem man nichts sieht", () => {
    const g = testGame(world);
    g.step();
    g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] }, water: { ...g.state().water, surfaceY: 30 } });
    const problems = world.map.objects.flatMap((object) => {
      if (object.kind !== "pickup" || !object.when?.some((condition) => condition.is === "bossSettled")) return [];
      g.patch({ actors: [] });
      g.patchPlayer("a", { position: { x: object.x - 0.5, y: object.y + 1 }, velocity: { x: 0, y: 0 }, inventory: { counts: { "plank-platform": 1 } } });
      g.command("a", { type: "selectPlaceable", item: "plank-platform" });
      g.step({ a: { aim: { x: object.x + 0.5, y: object.y + 0.5 } } });
      return [[object.id, g.focus("a").buildPreview?.problem]];
    });
    expect(problems.filter(([, problem]) => problem === "occupied")).toEqual([]);
    expect(problems).toHaveLength(4);
  });

  it("kennt man zwei neue Rezepte: das eigene Gerät und das Andenken", () => {
    const names = (["slain", "released"] as const).map((option) => world.recipes.filter((recipe) => recipe.lesson && isKnownRecipe(world, after(option).state(), recipe)).map(({ id }) => id));
    expect(names).toEqual([["tilt-step", "limeback-memento"], ["lure-stone", "limeback-memento"]]);
  });

  it("gibt Veit nach der dritten Niederlage einen Tipp, einmal und nicht früher", () => {
    const g = testGame(world);
    g.step();
    g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] }, water: { ...g.state().water, surfaceY: 30 } });
    g.step();
    const heard = () => g.heard("radioMessageReceived").filter(({ message }) => message === "veit-kalkruecken-tipp").length;
    const lose = () => {
      g.patch({ bosses: (g.state().bosses ?? []).map((boss): BossState => ({ ...boss, mode: "fighting", hunts: ["a"], lost: { fromStart: false } })) });
      g.run(10);
    };
    for (const expected of [0, 0, 1, 1]) {
      lose();
      expect(heard()).toBe(expected);
    }
    expect(g.state().bosses?.[0]?.losses).toBe(4);
  });

  it("schützt die Platte allein: Sie fängt ab, was die einfache Hand nicht hält", () => {
    const plate = world.items.find(({ id }) => id === "hull-plate");
    const blade = world.items.find(({ id }) => id === "oar-blade");
    if (plate?.kind !== "weapon" || blade?.kind !== "weapon" || plate.heavy.kind !== "strike" || blade.heavy.kind !== "strike") throw new Error("Waffe fehlt");
    // Länger sicher, dafür kaum Schaden: So bleibt das Ruderblatt die bessere Waffe.
    expect(plate.heavy.activeSeconds).toBeGreaterThan(2 * blade.heavy.activeSeconds);
    expect(plate.heavy.damage).toBeLessThan(blade.heavy.damage / 2);
  });
});
