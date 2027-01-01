import { describe, expect, it } from "vitest";
import type { ItemDef, RecipeDef } from "../contracts";
import { benchFor, benchLack, levelIn } from "./benches";
import { wayOf } from "./benchPane";
import { houseBenches } from "./testBenches";

const recipe = (more: Partial<RecipeDef>): RecipeDef => ({ id: "x", station: "harbor", cost: [], result: { item: "x", count: 1 }, ...more });
const forge: ItemDef = { id: "forge", kind: "fixture", sets: "station", bench: { station: "forge", width: 3, upgrades: [] } };
const content = { items: [forge] };

describe("Woran es am Werkplatz liegt", () => {
  const away = { ...houseBenches(true), standing: new Map([["forge", 1]]) };
  const near = { ...away, reach: [{ station: "forge", level: 1, placed: "esse" }] };

  it("kennt den Ort eines Rezepts", () => {
    expect([recipe({ station: "anywhere" }), recipe({}), recipe({ needs: "forge" })].map(benchFor)).toEqual([null, "workbench", "forge"]);
  });
  it("sagt, ob er zu weit weg steht oder erst wachsen muss", () => {
    expect(benchLack(content, recipe({ needs: "forge" }), away)).toBe("benchAway");
    expect(benchLack(content, recipe({ needs: "forge" }), near)).toBeNull();
    expect(benchLack(content, recipe({ needs: "forge", level: 2 }), near)).toBe("levelMissing");
    expect(levelIn(near, "forge")).toBe(1);
    expect(levelIn(away, "forge")).toBe(0);
  });
});

describe("Der Weg zu einem Rezept", () => {
  it("steht in einem Wort am Schattenriss", () => {
    expect(wayOf(recipe({ learnedBy: { by: "station" }, level: 2 }))).toBe("Werkbank ausbauen");
    expect(wayOf(recipe({ learnedBy: { by: "station" }, needs: "forge" }))).toBe("Esse hinstellen");
    expect(wayOf(recipe({}))).toBe("neuer Stoff");
  });
});
