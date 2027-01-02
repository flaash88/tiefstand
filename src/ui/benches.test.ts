import { describe, expect, it } from "vitest";
import type { ItemDef, RecipeDef } from "../contracts";
import { benchesFor, benchFor, benchLack, growing, levelIn } from "./benches";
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

describe("Was hier wächst", () => {
  const home = { station: "workbench", level: 2, placed: null };
  const at = (standing?: { readonly placed: string; readonly level: number }) => ({ ...houseBenches(true), reach: [{ ...home, ...(standing && { standing }) }] });

  it("ist am Rastplatz die Bank, die dort steht, auch wenn beim Craften die von daheim zählt", () => {
    const camp = at({ placed: "hier", level: 1 });
    expect(growing(camp, "workbench")).toEqual({ placed: "hier", level: 1 });
    expect(levelIn(camp, "workbench")).toBe(2);
    expect(growing(at(), "workbench")).toMatchObject({ placed: null, level: 2 });
    expect(growing(at(), "forge")).toBeUndefined();
  });
  it("merkt, wenn die Bank daneben ausgebaut oder abgebaut wurde", () => {
    const game = { content: { items: [], stations: [] }, state: { placed: [], progress: { stations: [] } } } as unknown as Parameters<typeof benchesFor>[0];
    const levels = [1, 2, undefined].map((level) => {
      const stations = at(level === undefined ? undefined : { placed: "hier", level }).reach;
      return growing(benchesFor(game, { inHarbor: false, stations }), "workbench")?.placed;
    });
    expect(levels).toEqual(["hier", "hier", null]);
  });
});

describe("Der Weg zu einem Rezept", () => {
  it("steht in einem Wort am Schattenriss", () => {
    expect(wayOf(recipe({ learnedBy: { by: "station" }, level: 2 }))).toBe("Werkbank ausbauen");
    expect(wayOf(recipe({ learnedBy: { by: "station" }, needs: "forge" }))).toBe("Esse hinstellen");
    // Den Nähtisch trägt man nicht herum.
    const fixed = [{ id: "sewing-table", cost: [] }];
    expect(wayOf(recipe({ learnedBy: { by: "station" }, needs: "sewing-table" }), fixed)).toBe("Nähtisch aufbauen");
    expect(wayOf(recipe({}))).toBe("neuer Stoff");
  });
});
