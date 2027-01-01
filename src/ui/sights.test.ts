import { describe, expect, it } from "vitest";
import { testGame } from "../core/testGame";
import { loadContent } from "../engine/content";

const reef = loadContent();
const sluice = "riffschleuse";

function start(isDry: boolean) {
  const game = testGame(reef);
  const { water } = game.state();
  // Was daneben liegt, ist schon aufgehoben. Sonst ginge es vor.
  const progress = { ...game.state().progress, collectedPickups: reef.map.objects.flatMap(({ id, kind }) => (kind === "pickup" ? [id] : [])) };
  game.patch({ progress });
  const gate = reef.map.objects.find(({ id }) => id === sluice);
  if (gate?.kind !== "sluice") throw new Error("Die Schleuse im Riff fehlt.");
  if (isDry) game.patch({ progress: { ...progress, openedSluices: [sluice] }, water: { ...water, surfaceY: gate.lowersToY } });
  return game;
}

type Game = ReturnType<typeof start>;

/** Stellt die Figur daneben, sieht es an, liest zu Ende und liefert, was zuerst da steht. */
function look(game: Game, id: string, choice?: string): string {
  const object = reef.map.objects.find((each) => each.id === id);
  if (!object) throw new Error(`Fehlt auf der Karte: ${id}`);
  game.patchPlayer("a", { position: { x: object.x + 0.5, y: object.y + 1 }, velocity: { x: 0, y: 0 }, pose: "idle" });
  expect(game.focus().nearbyObject).toBe(id);
  game.press("a", { interact: true });
  const nodes = reef.texts.dialogs.find((each) => each.id === game.state().dialogs[0]?.dialog)?.nodes ?? [];
  for (let talk = game.state().dialogs[0]; talk; talk = game.state().dialogs[0]) {
    const { dialog, node } = talk;
    const choices = nodes.find((each) => each.id === node)?.choices;
    const picked = choices?.find((each) => each.id === choice) ?? choices?.at(-1);
    game.command("a", picked ? { type: "chooseInDialog", dialog, node, choice: picked.id } : { type: "advanceDialog", dialog, node });
    expect(game.rejections()).toEqual([]);
  }
  return nodes[0]?.lines.join(" ") ?? "";
}

describe("Die freien Orte im Riff", () => {
  it.each(["kielbogen", "lotnische", "salzfenster"])("%s: nass und trocken steht etwas anderes da, kurz und jedes Mal", (id) => {
    const [wet, dry] = [start(false), start(true)].map((game) => {
      const text = look(game, id);
      expect(look(game, id)).toBe(text);
      return text;
    });
    for (const text of [wet, dry]) {
      expect(text?.length).toBeGreaterThan(10);
      expect(text?.length).toBeLessThanOrEqual(70);
    }
    expect(dry).not.toBe(wet);
  });
});

describe("Der Herr Direktor merkt sich das", () => {
  function moveIn(choice: string) {
    const game = start(false);
    look(game, "direktor-riffbecken", choice);
    const { progress } = game.state();
    game.patch({ progress: { ...progress, quests: [{ quest: "herr-direktor", status: "done", step: null }] } });
    return [look(game, "direktor-im-hafen"), look(game, "direktor-im-hafen")];
  }

  it("und sagt es einmal, danach ist Sprechstunde wie immer", () => {
    const [first, second] = moveIn("beleidigen");
    expect(first).toContain("nicht auf der Liste");
    expect(second).toBe("Der Herr Direktor hält Sprechstunde.");
  });

  it("auch, wenn die Bemerkung erst im Hafen fällt", () => {
    const game = start(false);
    const { progress } = game.state();
    game.patch({ progress: { ...progress, quests: [{ quest: "herr-direktor", status: "done", step: null }] } });
    look(game, "direktor-im-hafen", "beleidigen");
    expect(look(game, "direktor-im-hafen")).toContain("nicht auf der Liste");
  });

  it("wer gegrüßt hat, hört nichts davon", () => {
    expect(moveIn("gruessen")).toEqual(["Der Herr Direktor hält Sprechstunde.", "Der Herr Direktor hält Sprechstunde."]);
  });
});
