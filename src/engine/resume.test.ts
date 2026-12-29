import { describe, expect, it } from "vitest";
import { createResume } from "./resume";

function memory(entries: Record<string, string> = {}) {
  const data = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("Nach dem Neuladen gleich weiterspielen", () => {
  it("merkt sich den Platz genau einmal", () => {
    const storage = memory();
    createResume(() => storage).remember(2);
    const next = createResume(() => storage);
    expect([next.take(), next.take()]).toEqual([2, null]);
  });

  it("vergisst ihn auf dem Weg zum Startbildschirm", () => {
    const storage = memory();
    const resume = createResume(() => storage);
    resume.remember(3);
    resume.remember(null);
    expect(resume.take()).toBeNull();
  });

  it("fällt nicht auf Unsinn herein und kommt ohne Speicher aus", () => {
    expect(createResume(() => memory({ "tiefstand.weiter": "7" })).take()).toBeNull();
    const denied = createResume(() => {
      throw new Error("verboten");
    });
    denied.remember(1);
    expect(denied.take()).toBeNull();
  });
});
