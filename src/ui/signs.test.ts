import { describe, expect, it } from "vitest";
import { loadWorld } from "../engine/content";
import { drawWorkplace } from "./signs";

describe("Zeichen der Werkplätze", () => {
  it("gibt jedem ein eigenes, der Umriss bleibt für Unbekanntes", () => {
    const { items, stations = [] } = loadWorld();
    const places = [...stations.map(({ id }) => id), ...items.flatMap((item) => (item.kind === "fixture" && item.bench ? [item.bench.station] : []))];
    const unknown = drawWorkplace("gibt es nicht").data.join();
    expect(places.length).toBeGreaterThan(2);
    for (const id of places) expect([id, drawWorkplace(id).data.join() === unknown]).toEqual([id, false]);
  });
});
