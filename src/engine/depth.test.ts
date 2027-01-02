import { describe, expect, it } from "vitest";
import { DEPTH, isVeiled } from "./depth";

describe("Schleier aus Nacht und Nebel", () => {
  it("liegt über Figuren und Teilchen, aber nie über dem, was Gefahr anzeigt", () => {
    for (const depth of [DEPTH.scenery, DEPTH.figures, DEPTH.figures + 0.2, DEPTH.particles, DEPTH.sceneryInFront]) expect(isVeiled(depth)).toBe(true);
    for (const depth of [DEPTH.danger, DEPTH.danger + 0.1, DEPTH.target]) expect(isVeiled(depth)).toBe(false);
    // Vor der letzten vorderen Ebene, aber hinter dem Zielrahmen.
    expect(DEPTH.danger).toBeGreaterThanOrEqual(DEPTH.layersInFront + 1);
    expect(DEPTH.danger + 0.1).toBeLessThan(DEPTH.target);
  });

  it("hat das Dunkel der Höhlen zwischen dem Wasser und den vorderen Ebenen", () => {
    expect(DEPTH.shade).toBeGreaterThan(DEPTH.surface);
    expect(DEPTH.shade).toBeLessThan(DEPTH.layersInFront);
  });

  it("stellt, was an der Rückwand hängt, hinter Werkplätze und Truhen, aber vor die Kulissen", () => {
    expect(DEPTH.backdrop).toBeGreaterThan(DEPTH.sceneryBehindTerrain + 0.99);
    expect(DEPTH.backdrop).toBeLessThan(DEPTH.objectsBehindTerrain);
  });
});
