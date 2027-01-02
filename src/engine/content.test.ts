import { describe, expect, it } from "vitest";
import { createSimulation } from "../core/simulation";
import { isKnownRecipe } from "../core/spoils";
import { loadContent } from "./content";

const content = loadContent();
const start = createSimulation(content).start({ seed: 1, players: ["a"] });

describe("Rezepte am Anfang", () => {
  it("sind nur die fünf aus dem Spielbuch", () => {
    expect(content.recipes.filter((recipe) => isKnownRecipe(content, start, recipe)).map(({ id }) => id)).toEqual(["ladder", "pickaxe", "plank-platform", "sluice-bracket", "chest"]);
  });

  it("öffnet der Nähtisch sechs auf einmal, die vier Kleidungsstücke darunter", () => {
    const atTable = content.recipes.filter(({ needs }) => needs === "sewing-table");
    expect(atTable.map(({ id }) => id)).toEqual(["air-pouch", "sea-bag", "sailcloth-cap", "sailcloth-jacket", "sailcloth-trousers", "sailcloth-boots"]);
    expect(atTable.map(({ learnedBy }) => learnedBy)).toEqual(atTable.map(() => ({ by: "station" })));
  });
});
