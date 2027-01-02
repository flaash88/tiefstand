import { describe, expect, it } from "vitest";
import texts from "../../content/texte/oberflaeche.json";
import { queued, whereKept } from "./learned";

const learned = (by: "station" | "material", ...recipes: string[]) => ({ player: "a", by, recipes });

describe("Hinweis beim Lernen", () => {
  it("fasst zusammen, was auf demselben Weg kam", () => {
    expect(queued([learned("station", "x")], learned("station", "y", "x"))).toEqual([learned("station", "x", "y")]);
  });
  it("hält Wege auseinander und zeigt sie nacheinander", () => {
    expect(queued([learned("station", "x")], learned("material", "y"))).toEqual([learned("station", "x"), learned("material", "y")]);
  });
  it("verliert nichts, wenn es mehr als sechs sind", () => {
    const many = Array.from({ length: 8 }, (_, index) => `r${index}`);
    const notes = queued([], learned("station", ...many));
    expect(notes.map(({ recipes }) => recipes.length)).toEqual([6, 2]);
    expect(notes.flatMap(({ recipes }) => recipes)).toEqual(many);
  });
});

describe("Hinweis nach dem Laden", () => {
  it("sagt, ob es in einer Truhe steht, in mehreren oder am Boden liegt", () => {
    const where = (storages: readonly string[], drops: readonly string[]) => whereKept({ storages, drops });
    const { chest, chests, both, ground } = texts.kept;
    expect([where(["a"], []), where(["a", "b"], []), where(["a"], ["d"]), where([], ["d"])]).toEqual([chest, chests, both, ground]);
  });
});
