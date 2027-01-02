import { describe, expect, it } from "vitest";
import type { GameContent, GameState } from "../contracts";
import { spawnPoint } from "../core/objects";
import { readSave, writeSave } from "../core/saves";
import { createSimulation } from "../core/simulation";
import { loadWorld } from "./content";

const content: GameContent = loadWorld();

/** Alles, was die Figur, die Truhen und der Boden zusammen halten. */
function everything({ players, placed = [], drops = [] }: GameState): Record<string, number> {
  const sums: Record<string, number> = {};
  const add = (item: string, count: number) => (sums[item] = (sums[item] ?? 0) + count);
  for (const { inventory } of players) for (const [item, count] of Object.entries(inventory.counts)) add(item, count);
  for (const thing of placed) if (thing.kind === "storage") for (const [item, count] of Object.entries(thing.inventory.counts)) add(item, count);
  for (const { stack } of drops) add(stack.item, stack.count);
  return sums;
}

describe("Ein Stand von vor den Fächern, in der echten Welt", () => {
  const start = createSimulation(content).start({ seed: 1, players: ["solo"] });
  /** Jedes Ding einmal, von allem, was sich stapelt, so viel. */
  const reload = (amount: number, wood = amount) => {
    const counts = Object.fromEntries(content.items.filter(i => i.kind !== "bag").map(({ id, kind }) => [id, kind === "material" || kind === "placeable" ? amount : 1]));
    counts.driftwood = wood;
    const loaded = readSave(writeSave({ ...start, players: start.players.map((player) => ({ ...player, inventory: { counts } })) }, ""), content);
    if ("problem" in loaded) throw new Error(loaded.problem);
    return { counts, state: loaded.state };
  };
  // Ein Seesack ist die Tasche selbst, kein Stapel in ihrem Inhalt.
  const { state } = reload(60);

  it("legt bei vollem Hafen nur den Rest an den Start und behält ihn beim Laden", () => {
    const drops = state.drops ?? [];
    const chests = state.placed?.filter(t => t.kind === "storage") ?? [];
    expect(chests.length).toBeGreaterThan(1);
    for (const chest of chests) expect(chest.inventory.slots?.filter(Boolean)).toHaveLength(24);
    expect(drops.length).toBeGreaterThan(0);
    for (const drop of drops) expect(drop.position).toEqual(spawnPoint(content.map));
    expect(readSave(writeSave(state, ""), content)).toMatchObject({ state: { drops } });
  });

  it.each([1, 60, 130, 999])("lädt mit %i von allem, ohne dass etwas fehlt", (amount) => {
    const result = reload(amount);
    expect(everything(result.state)).toEqual(result.counts);
  });

  it("stellt alles Überzählige in Truhen in den Hafen, und nichts liegt herum", () => {
    const { state: smaller } = reload(5, 60);
    const harbor = content.map.objects.find((object) => object.kind === "harbor");
    const chests = (smaller.placed ?? []).filter(({ kind }) => kind === "storage");
    expect(smaller.drops ?? []).toEqual([]);
    expect(chests.length).toBeGreaterThan(1);
    expect(chests.every(({ x, y }) => harbor?.kind === "harbor" && x >= harbor.x && x < harbor.x + harbor.width && y >= harbor.y && y < harbor.y + harbor.height)).toBe(true);
  });

  it("stellt die erste Truhe nicht ins Bett und nicht vor die Werkbank", () => {
    const [chest] = (reload(25).state.placed ?? []).filter(({ kind }) => kind === "storage");
    const beds = content.map.objects.filter(({ kind, id }) => kind === "bed" || id === "schachbrett");
    expect(beds.map(({ x }) => Math.abs(x - (chest?.x ?? x))).every((gap) => gap > 1)).toBe(true);
  });

  it("lässt beim zweiten Laden alles, wie es ist", () => {
    expect(readSave(writeSave(state, ""), content)).toMatchObject({ state: { players: state.players, placed: state.placed } });
  });
});
