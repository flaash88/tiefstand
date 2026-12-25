import { describe, expect, it } from "vitest";
import type { WorldView } from "../contracts";
import { listen } from "./surroundings";

/** `#` Fels, `~` Wasser, sonst Luft. */
function worldOf(...rows: readonly string[]): WorldView {
  const width = rows[0]?.length ?? 0;
  const at = (x: number, y: number) => rows[y]?.[x];
  return {
    mapId: "test",
    width,
    height: rows.length,
    tileAt: (x, y) => (at(x, y) === "#" ? "rock" : null),
    isSolid: (x, y) => (at(x, y) ?? "#") === "#",
    isWet: (x, y) => at(x, y) === "~",
  };
}
const coast = worldOf(
  "                    ",
  "                    ",
  "                    ",
  "############~~~~~~~~",
  "############~~~~~~~~",
  "####################",
);

describe("Umgebung", () => {
  it("am Ufer: Wellen von der Seite, auf der das Wasser liegt, und freier Wind", () => {
    const heard = listen(coast, { x: 9.5, y: 2.2 }, 3);
    expect(heard.isSubmerged).toBe(false);
    expect(heard.waves).toBeGreaterThan(0.5);
    expect(heard.wavesSide).toBeGreaterThan(0.2);
    expect(heard.wind).toBeGreaterThan(0.3);
    expect(heard.enclosed).toBe(0);
  });

  it("weiter weg sind die Wellen leiser", () => {
    expect(listen(coast, { x: 1.5, y: 2.2 }, 3).waves).toBeLessThan(listen(coast, { x: 9.5, y: 2.2 }, 3).waves);
  });

  it("unter Wasser gibt es weder Wind noch Hall", () => {
    expect(listen(coast, { x: 15.5, y: 4.5 }, 3)).toMatchObject({ isSubmerged: true, wind: 0, enclosed: 0 });
  });

  it("in der Höhle bleibt vom Wind ein Luftzug, und es hallt", () => {
    const cave = worldOf("##########", "##########", "#        #", "#        #", "##########");
    const heard = listen(cave, { x: 4.5, y: 3.2 }, 20);
    expect(heard).toMatchObject({ waves: 0, wavesSide: 0, enclosed: 1 });
    expect(heard.wind).toBeGreaterThan(0);
    expect(heard.wind).toBeLessThan(0.3);
  });

  it("je tiefer das Meer unter einem liegt, desto stärker der Wind", () => {
    const high = worldOf("     ", "     ", "     ", "#####");
    expect(listen(high, { x: 2.5, y: 2.2 }, 31).wind).toBeGreaterThan(listen(high, { x: 2.5, y: 2.2 }, 5).wind);
    expect(listen(high, { x: 2.5, y: 2.2 }, 500).wind).toBeLessThanOrEqual(1);
  });
});
