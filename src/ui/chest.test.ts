import { describe, expect, it } from "vitest";
import { houseBenches } from "./testBenches";
import { IDLE_INPUT, type GameState, type ItemDef, type MapObject, type StorageState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testItems, testMap } from "../core/testContent";
import { isAtHand, usesOf } from "./carried";
import { createHands } from "./hands";
import { settled } from "./places";
import { crafterOf, miningRefusal, ownPlayer, recipeView } from "./views";

const chestItem: ItemDef = { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.4 };
const harbor: MapObject = { id: "h", kind: "harbor", x: 0, y: 0, width: 5, height: 3 };
const content = testContent(testMap(["........", "........", "........", "########"], { x: 2, y: 2 }, 100, [harbor]), { items: [...testItems, chestItem] });
const chest = (counts: Record<string, number>): StorageState => ({ id: "t", kind: "storage", item: "chest", x: 3, y: 2, inventory: { counts } });

function session(counts: Record<string, number>, placed: readonly StorageState[] = []) {
  const start = createSoloSession(content, { seed: 1 }).state;
  const saved: GameState = { ...start, placed, players: start.players.map((player) => ({ ...player, inventory: { counts } })) };
  return createSoloSession(content, { seed: 1, saved });
}

describe("Truhe in der Oberfläche", () => {
  it("legt sich auf die Schnellleiste und lässt sich in die Hand nehmen, wie jedes Bauteil", () => {
    const game = session({ chest: 1 });
    expect(settled(content, ownPlayer(game))?.places[0]).toBe("chest");
    expect(createHands(game).use("chest")).toBeNull();
    game.step(IDLE_INPUT);
    expect(ownPlayer(game).selectedPlaceable).toBe("chest");
  });

  it("macht ein Rezept im Hafen bezahlbar, ohne dass die Tasche etwas davon zeigt", () => {
    const game = session({ chalk: 1 }, [chest({ chalk: 1 })]);
    const [ladder] = content.recipes;
    if (!ladder) throw new Error("Rezept fehlt");
    expect(recipeView(content, ladder, ownPlayer(game), houseBenches(true)).status).toBe("missingItems");
    expect(recipeView(content, ladder, crafterOf(game), houseBenches(true))).toMatchObject({ status: "ready", cost: [{ need: 2, have: 2 }] });
    expect(ownPlayer(game).inventory.counts).toEqual({ chalk: 1 });
  });

  it("zählt auch unter „Brauchst du für“ mit, was im Hafen in der Truhe liegt", () => {
    const game = session({ chalk: 1 }, [chest({ chalk: 1 })]);
    const isReady = (player: typeof crafterOf) => usesOf({ ...content, recipes: content.recipes.slice(0, 1) }, "chalk", player(game), houseBenches(true)).some(isAtHand);
    expect([isReady(ownPlayer), isReady(crafterOf)]).toEqual([false, true]);
  });

  it("liefert denselben Vorrat, solange sich nichts ändert", () => {
    const game = session({ chalk: 1 }, [chest({ chalk: 1 })]);
    expect(crafterOf(game).inventory).toBe(crafterOf(game).inventory);
    const before = crafterOf(game).inventory;
    game.dispatch({ type: "takeItem", storage: "t", item: "chalk", count: 1 });
    game.step(IDLE_INPUT);
    expect(crafterOf(game).inventory).not.toBe(before);
  });

  it("sagt, warum eine volle nicht abgebaut wird", () => {
    const refusalFor = (counts: Record<string, number>, away = 0) => {
      const game = session({ pickaxe: 1 }, [{ ...chest(counts), x: 3 + away }]);
      game.step({ ...IDLE_INPUT, mine: true, aim: { x: 3.5 + away, y: 2.5 } });
      return miningRefusal(game, game.focusOf(game.localPlayer), ownPlayer(game));
    };
    expect(refusalFor({ chalk: 1 })).toBe("chestFull");
    // Aus der Ferne sieht man nicht hinein, auch nicht in eine leere.
    expect([refusalFor({ chalk: 1 }, 5), refusalFor({}, 5)]).toEqual(["tooFar", "tooFar"]);
    expect(refusalFor({})).toBeNull();
  });
});
