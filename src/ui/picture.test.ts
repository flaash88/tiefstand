import { describe, expect, it } from "vitest";
import { art } from "../art";
import { testGame } from "../core/testGame";
import { loadContent } from "../engine/content";
import { rightClick } from "./fight";
import { createPictures, sightBeside } from "./picture";

const { objects } = loadContent().map;
const isOnPicture = createPictures(art);
const needle = objects.find(({ id }) => id === "peilnadel");
const lever = objects.find(({ id }) => id === "pegelhaus-hebel");
const salt = objects.find(({ id }) => id === "salzfenster");
if (!needle || !lever || !salt) throw new Error("Auf der Karte fehlt etwas");

describe("Auf ein Ding zeigen", () => {
  it("trifft die Peilnadel an der Wand, obwohl ihr Feld darunter liegt", () => {
    expect(isOnPicture(needle, { x: needle.x + 0.2, y: needle.y - 0.8 })).toBe(true);
  });

  it("trifft weder die Wand daneben noch Stellen außerhalb des Bilds", () => {
    for (const [dx, dy] of [[0.95, -0.8], [0.2, 0.9], [0.2, -5], [-9, 0]] as const) {
      expect(isOnPicture(needle, { x: needle.x + dx, y: needle.y + dy })).toBe(false);
    }
  });

  it("trifft den Hebel auch am Griff, der ins Nachbarfeld ragt", () => {
    expect(isOnPicture(lever, { x: lever.x + 1.05, y: lever.y - 0.7 })).toBe(true);
    expect(isOnPicture(lever, { x: lever.x + 1.5, y: lever.y - 0.7 })).toBe(false);
  });

  it("trifft auch, was die Kulisse über seinem Feld malt", () => {
    expect(isOnPicture(salt, { x: salt.x + 0.5, y: salt.y - 0.6 })).toBe(true);
    expect(isOnPicture(salt, { x: salt.x + 2, y: salt.y - 0.6 })).toBe(false);
  });
});

describe("Rechtsklick am Kielbogen, daneben liegt Treibholz", () => {
  const content = loadContent();
  function standing(aim: { x: number; y: number }, change: object = {}) {
    const game = testGame(content);
    game.patchPlayer("a", { position: { x: 5.5, y: 35 }, velocity: { x: 0, y: 0 }, pose: "idle", ...change });
    game.step({ a: { aim } });
    const player = game.state().players[0];
    if (!player) throw new Error("Niemand da");
    const sight = sightBeside({ content, state: game.state(), world: game.world() }, player, game.focus(), isOnPicture);
    return { game, player, sight };
  }

  it.each([[5.5, 33.5], [4.7, 34.5], [6.5, 33.5]])("sieht ihn an, auch neben seinem Feld: %d, %d", (x, y) => {
    const { game, player, sight } = standing({ x, y });
    // E nähme das Treibholz. Darum zielt der Klick auf das Feld des Kielbogens.
    expect([game.focus().nearbyObject, sight?.id]).toEqual(["treibholz-kielbogen", "kielbogen"]);
    expect(rightClick(player, game.focus(), () => sight !== null)).toBe("interact");
    if (!sight) return;
    game.press("a", { aim: { x: sight.x + 0.5, y: sight.y + 0.5 }, interact: true });
    expect(game.heard("objectUsed").map(({ object }) => object)).toEqual(["kielbogen"]);
    expect(game.state().progress.collectedPickups).not.toContain("treibholz-kielbogen");
  });

  it("lässt dem Treibholz den Vortritt, wenn man darauf zeigt", () => {
    expect(standing({ x: 6.5, y: 34.5 }).sight).toBeNull();
  });

  it("lässt auch dem den Vortritt, was jemand davor hingestellt hat", () => {
    const { game, player } = standing({ x: 4.7, y: 34.5 });
    const state = { ...game.state(), placed: [{ id: "1", kind: "restPlace", item: "rest-place", x: 4, y: 34, isUpgraded: false } as const] };
    expect(sightBeside({ content, state, world: game.world() }, player, game.focus(), isOnPicture)).toBeNull();
  });

  it("gilt weder daneben noch von weit weg", () => {
    expect(standing({ x: 8.5, y: 33.5 }).sight).toBeNull();
    expect(standing({ x: 5.5, y: 33.5 }, { position: { x: 20, y: 34 } }).sight).toBeNull();
  });
});
