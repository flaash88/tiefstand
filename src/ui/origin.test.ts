import { describe, expect, it } from "vitest";
import type { GameContent, PlayerState, RecipeDef } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { loadWorld } from "../engine/content";
import { isWithinReach, originsOf, spotOf, spotText, stageText, unveil, whereText } from "./origin";
import { ownPlayer } from "./views";

const content = loadWorld();
const session = createSoloSession(content, { seed: 1 });
const { surfaceY } = session.state.water;
const start = ownPlayer(session);
const carrying = (counts: Record<string, number>): PlayerState => ({ ...start, inventory: { counts } });
const at = (x: number, y: number): PlayerState => ({ ...start, position: { x, y } });
const recipe = (id: string, ...cost: readonly string[]): RecipeDef => ({ id, station: "anywhere", cost: cost.map((item) => ({ item, count: 1 })), result: { item: id, count: 1 } });

describe("Woher ein Stoff kommt", () => {
  const origins = originsOf(content, surfaceY);

  it("kennt die Stoffe aus dem Riff mit ihrer Stufe", () => {
    expect(origins.get("pickaxe")?.stage).toBe(1);
    expect(origins.get("limestone")).toEqual({ stage: 1, when: "always" });
    expect(origins.get("algae-fiber")).toEqual({ stage: 1, when: "wet" });
  });

  it("sagt nichts zu Beute und Selbstgemachtem", () => {
    expect(origins.get("crab-claw")).toBeUndefined();
    expect(origins.get("air-pouch")).toBeUndefined();
  });

  it("nimmt die früheste Stufe", () => {
    const [first] = content.map.sections ?? [];
    if (!first) throw new Error("Die Karte hat keine Abschnitte.");
    const twice = { ...content, map: { ...content.map, sections: [{ ...first, stage: 4 }, first] } } as GameContent;
    expect(originsOf(twice, surfaceY).get("limestone")?.stage).toBe(1);
  });
});

describe("Wann man daran kommt", () => {
  it("nass, sobald die Stufe offen ist, trocken erst eine Schleuse später", () => {
    expect([0, 1, 2].map((sluices) => isWithinReach({ stage: 2, when: "wet" }, sluices))).toEqual([false, true, true]);
    expect([0, 1, 2].map((sluices) => isWithinReach({ stage: 2, when: "dry" }, sluices))).toEqual([false, false, true]);
  });
});

describe("Was noch im Dunkeln bleibt", () => {
  const more = { ...content, recipes: [...content.recipes, recipe("harpoon-2", "limestone", "crab-claw"), recipe("ladder-2", "ladder")] };
  const veiledFor = (counts: Record<string, number> = {}, owned: readonly string[] = []) => unveil(more, owned, carrying(counts), 0, surfaceY).veiled.map(({ id }) => id);

  it("verbirgt, wofür man einen Stoff weder kennt noch finden kann", () => expect(veiledFor()).toContain("harpoon-2"));
  it("zeigt es, sobald man den Stoff einmal hatte", () => {
    expect(veiledFor({ "crab-claw": 1 })).not.toContain("harpoon-2");
    expect(veiledFor({}, ["crab-claw"])).not.toContain("harpoon-2");
  });
  it("zeigt von Anfang an, was sich aus Stoffen dieser Stufe machen lässt", () => {
    for (const id of ["ladder", "boat-hook", "air-pouch"]) expect(veiledFor()).not.toContain(id);
    expect(veiledFor()).not.toContain("ladder-2");
  });
  it("teilt jedes Rezept genau einer Seite zu", () => {
    const { content: shown, veiled } = unveil(more, [], carrying({}), 0, surfaceY);
    expect([...shown.recipes, ...veiled].map(({ id }) => id).toSorted()).toEqual(more.recipes.map(({ id }) => id).toSorted());
  });
  it("lässt die Inhalte unberührt, wenn nichts zu verbergen ist", () => {
    const plain = testContent(testMap(["....", "####"], { x: 1, y: 0 }, 1), { recipes: [] });
    expect(unveil(plain, [], carrying({}), 0, 0).content).toBe(plain);
  });
});

describe("Wo man etwas zuletzt gefunden hat", () => {
  const height = content.tuning.player.height;
  const known = { found: { limestone: [40, 20 - height / 2] } } as const;

  it("nennt Schritte und Seite", () => {
    expect(spotText(session, known, "limestone", at(28, 20))).toBe("12 Schritte rechts");
    expect(spotText(session, known, "limestone", at(45, 20))).toBe("5 Schritte links");
    expect(spotText(session, known, "limestone", at(40, 20))).toBe(texts.where.here);
  });
  it("schweigt ohne Fund und nennt dann die Stufe", () => {
    expect(spotText(session, { found: {} }, "limestone", start)).toBeNull();
    expect(whereText(session, { found: {} }, true, "algae-fiber", start)).toBe(stageText(session, "algae-fiber"));
    expect(whereText(session, { found: {} }, false, "algae-fiber", start)).toBe(`${texts.where.unknown} ${stageText(session, "algae-fiber")}`);
    expect(whereText(session, { found: {} }, true, "crab-claw", start)).toBe("");
  });
  it("merkt sich die Fundstelle, bei Geschenken nichts", () => {
    expect(spotOf({ source: "mined", at: { x: 3.123, y: 7 } }, start, height)).toEqual([3.1, 7]);
    expect(spotOf({ source: "loot" }, at(10, 5), 2)).toEqual([10, 4]);
    expect(spotOf({ source: "gift", at: { x: 1, y: 1 } }, start, height)).toBeNull();
  });
});
