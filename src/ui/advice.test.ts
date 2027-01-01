import { describe, expect, it } from "vitest";
import { visibleChoices } from "../core/dialogs";
import { testGame } from "../core/testGame";
import { loadWorld } from "../engine/content";
import { adviceLine } from "./waking";

const world = loadWorld();
const veit = world.map.objects.find(({ id }) => id === "fundort-veit");
const gate = world.map.objects.find(({ kind }) => kind === "sluice");
if (!veit || gate?.kind !== "sluice") throw new Error("Veit oder die Schleuse fehlt");
const { x, y } = veit;
const sluice = gate;

type Game = ReturnType<typeof testGame>;

function visit(game: Game) {
  game.patchPlayer("a", { position: { x: x + 0.5, y: y + 1 }, velocity: { x: 0, y: 0 }, pose: "idle" });
  game.press("a", { interact: true });
  return game.state().dialogs[0]?.dialog;
}

/** Die Schleuse ist offen, Veit gefunden, und am Boss ist man so oft gescheitert. */
function beaten(losses: number, section: number): Game {
  const game = testGame(world);
  game.give("a", Object.fromEntries(sluice.repairCost.map(({ item, count }) => [item, count])));
  game.patchPlayer("a", { position: { x: sluice.x + 0.5, y: sluice.y + 1 } });
  game.command("a", { type: "repairSluice", sluice: sluice.id });
  game.command("a", { type: "setSluiceConsent", sluice: sluice.id, consent: true });
  game.run(world.tuning.water.loweringSeconds + 0.1);
  const { progress, bosses } = game.state();
  expect(bosses).toHaveLength(1);
  game.patch({
    dialogs: [],
    progress: { ...progress, endedDialogs: [...progress.endedDialogs, "veit-gefunden", "veit-handschuh"] },
    bosses: bosses?.map((boss) => ({ ...boss, losses, section })),
  });
  return game;
}

describe("Rat nach drei Niederlagen", () => {
  it("kommt erst beim dritten Mal und hört mit der Entscheidung auf", () => {
    expect(visit(beaten(2, 0))).toBe("veit-besuch");
    const game = beaten(3, 0);
    game.patch({ progress: { ...game.state().progress, decisions: { limeback: "slain" } } });
    expect(visit(game)).toBe("veit-besuch");
  });

  it.each([
    [0, ["schlag", "gehen"]],
    [1, ["rollt", "schlag", "gehen"]],
    [2, ["schnell", "rollt", "schlag", "gehen"]],
  ])("spricht nur von dem, was man schon gesehen hat, das vom letzten Versuch zuerst: Abschnitt %i", (section, expected) => {
    const game = beaten(3, section);
    expect(visit(game)).toBe("veit-kalkruecken");
    game.command("a", { type: "advanceDialog", dialog: "veit-kalkruecken", node: "grosser" });
    const question = game.state().dialogs[0];
    if (!question) throw new Error("Veit fragt nicht nach");
    expect(visibleChoices(world, game.state(), question).map(({ id }) => id)).toEqual(expected);
    // Jede Antwort führt zurück zur Frage, bis man geht.
    for (const choice of expected) {
      game.command("a", { type: "chooseInDialog", dialog: "veit-kalkruecken", node: "frage", choice });
      if (choice !== "gehen") game.command("a", { type: "advanceDialog", dialog: "veit-kalkruecken", node: choice });
    }
    expect(game.rejections()).toEqual([]);
    expect(game.state().dialogs).toEqual([]);
  });

  it("meldet sich beim Aufwachen aus der dritten Niederlage", () => {
    const game = beaten(2, 0);
    const before = game.state().bosses;
    const boss = before?.[0];
    if (!boss) throw new Error("Der Boss fehlt");
    game.patchPlayer("a", { position: boss.position, velocity: { x: 0, y: 0 } });
    game.runUntil(() => game.state().bosses?.[0]?.mode === "fighting");
    game.patchPlayer("a", { blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 1 } });
    game.runUntil(() => game.heard("playerWokeUp").length > 0);
    expect(adviceLine(before, game.state().bosses)).toBeDefined();
  });
});
