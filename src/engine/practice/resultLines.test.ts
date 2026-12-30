import { describe, expect, it } from "vitest";
import type { BoutResult } from "./boutLog";
import { resultLines, resultToShow } from "./resultLines";

const result: BoutResult = {
  bout: "crab-hook",
  isWon: true,
  seconds: 6.04,
  landed: 6,
  missed: 2,
  crustedDamage: 8,
  bareDamage: 18,
  hits: 1,
  damage: 12,
  rescued: 0,
  used: [{ item: "boat-hook", count: 8, heavy: 1 }],
  before: 7.5,
};

describe("Ergebnis im Übungsraum", () => {
  it("nennt Zeit, Treffer, Fehlschläge und den Schaden mit und ohne Kruste getrennt", () => {
    expect(resultLines(result, () => "Bootshaken")).toEqual([
      "Geschafft, 6,0 s, davor 7,5 s",
      "Treffer: 6, Fehlschläge: 2",
      "Schaden mit Kruste: 8, ohne Kruste: 18",
      "Treffer kassiert: 1 (−12)",
      "Benutzt: Bootshaken 8× (1 schwer)",
    ]);
  });

  it("verschwindet beim Wechsel der Lage, bleibt aber beim Neubeginn derselben stehen", () => {
    expect(resultToShow(null, result, "crab-hook")).toBe(result);
    expect(resultToShow(result, null, "crab-hook")).toBe(result);
    expect(resultToShow(result, null, "star")).toBeNull();
    // Der Wechsel ist schon gewählt, gemessen wird noch die alte Lage.
    expect(resultToShow(result, result, "star")).toBeNull();
  });
});
