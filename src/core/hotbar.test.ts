import { describe, expect, it } from "vitest";
import type { HotbarState } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const start = () => testGame(testContent(testMap(["....", "####"], { x: 1, y: 0 }, 100, [])), ["a", "b"]);
const bar = (places: HotbarState["places"], isArranged = true) => ({ type: "arrangeHotbar", hotbar: { places, isArranged } }) as const;

describe("Schnellleiste", () => {
  it("merkt sich die Ordnung, für jeden seine eigene", () => {
    const g = start();
    g.command("a", bar(["ladder", null, "block", null, null, "hatch"]));
    expect(g.player("a").hotbar).toEqual({ places: ["ladder", null, "block", null, null, "hatch"], isArranged: true });
    expect(g.player("b").hotbar).toBeUndefined();
  });

  it.each([
    ["zu wenige Plätze", ["ladder"]],
    ["zu viele Plätze", [null, null, null, null, null, null, "ladder"]],
    ["Doppeltes", ["ladder", "ladder", null, null, null, null]],
    ["Unbekanntes", ["wolke", null, null, null, null, null]],
    ["Material", ["chalk", null, null, null, null, null]],
    ["Werkzeug", ["pickaxe", null, null, null, null, null]],
  ])("lehnt ab: %s", (_, places) => {
    const g = start();
    g.command("a", bar(["block", null, null, null, null, null]));
    g.command("a", bar(places));
    expect(g.player("a").hotbar?.places[0]).toBe("block");
    expect(g.heard("commandRejected")).toMatchObject([{ player: "a", reason: "unknownId" }]);
  });
});
