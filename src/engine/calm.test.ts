import { expect, it } from "vitest";
import { createCalm } from "./calm";
import { createMemoryStorage } from "./testWorld";

it("ohne eigene Wahl gilt die Einstellung des Betriebssystems, auch wenn sie sich ändert", () => {
  const system = { matches: false };
  const calm = createCalm(createMemoryStorage, system);
  expect(calm.isCalm).toBe(false);
  system.matches = true;
  expect(calm.isCalm).toBe(true);
});

it("die eigene Wahl geht vor, und das Gerät merkt sie sich", () => {
  const storage = createMemoryStorage();
  for (const [matches, choice] of [[false, true], [true, false]] as const) {
    createCalm(() => storage, { matches }).setCalm(choice);
    expect(createCalm(() => storage, { matches }).isCalm).toBe(choice);
  }
});

it("ohne Speicher gilt sie bis zum Neuladen", () => {
  const calm = createCalm(() => {
    throw new Error("gesperrt");
  }, { matches: false });
  calm.setCalm(true);
  expect(calm.isCalm).toBe(true);
});
