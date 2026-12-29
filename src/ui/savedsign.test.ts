import { describe, expect, it } from "vitest";
import { CALM_MS, isSignDue } from "./savedsign";

describe("Zeichen beim Speichern", () => {
  it("kommt beim ersten Mal und danach höchstens einmal in der Minute", () => {
    expect(isSignDue(Infinity, false)).toBe(true);
    expect(isSignDue(10_000, false)).toBe(false);
    expect(isSignDue(CALM_MS, false)).toBe(true);
  });

  it("kommt sofort, wenn gerade etwas Wichtiges geschehen ist", () => {
    expect(isSignDue(10_000, true)).toBe(true);
  });
});
