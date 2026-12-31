import { describe, expect, it } from "vitest";
import { loadContent } from "../engine/content";
import { catchOf } from "./catch";

const { species = [] } = loadContent();
const of = (id: string) => species.find((def) => def.id === id);

describe("Ein Stück oder beide", () => {
  it("lässt einen Platz leer, wenn mehr zu holen war, und sagt nicht, was dort läge", () => {
    expect(catchOf(of("salt-crab"), [{ item: "crab-claw", count: 1 }])).toEqual({ places: ["crab-claw", null], isWhole: false });
    expect(catchOf(of("lime-urchin"), [{ item: "shell-shard", count: 1 }])).toEqual({ places: ["shell-shard", null], isWhole: false });
  });

  it("füllt beide, auch wenn es zweimal dasselbe ist", () => {
    expect(catchOf(of("salt-crab"), [{ item: "crab-claw", count: 1 }, { item: "shell-shard", count: 1 }])).toEqual({ places: ["crab-claw", "shell-shard"], isWhole: true });
    expect(catchOf(of("spitting-star"), [{ item: "venom-sac", count: 2 }])).toEqual({ places: ["venom-sac", "venom-sac"], isWhole: true });
  });

  it("zeigt ohne Tier nur, was da ist", () => {
    expect(catchOf(undefined, [{ item: "salt", count: 1 }])).toEqual({ places: ["salt"], isWhole: false });
  });
});
