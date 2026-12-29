import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type GameState } from "../contracts";
import { createSoloSession, type GameSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { dialogView } from "./views";

const content = loadContent();
const objectOf = (id: string) => {
  const found = content.map.objects.find((object) => object.id === id);
  if (!found) throw new Error(`Objekt ${id} fehlt`);
  return found;
};

/** Mit den echten Inhalten: Steht am Ding und benutzt es. */
function beside(id: string, progress: Partial<GameState["progress"]> = {}, minuteOfDay?: number) {
  const { x, y } = objectOf(id);
  const { state } = createSoloSession(content, { seed: 1 });
  const isOpen = progress.openedSluices?.includes("riffschleuse");
  const saved: GameState = {
    ...state,
    clock: { ...state.clock, minuteOfDay: minuteOfDay ?? state.clock.minuteOfDay },
    water: isOpen ? { ...state.water, surfaceY: 31 } : state.water,
    progress: { ...state.progress, ...progress },
    players: state.players.map((player) => ({ ...player, position: { x: x + 0.5, y: y + 1 } })),
  };
  const game = createSoloSession(content, { seed: 1, saved });
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) game.step(IDLE_INPUT);
  };
  run(0.3);
  const use = () => {
    game.step({ ...IDLE_INPUT, interact: true });
    game.step(IDLE_INPUT);
  };
  return { game, run, use };
}

/** Blättert weiter und nimmt bei jeder Frage die Antwort, die `pick` nennt, sonst die letzte. Liefert alles, was zu lesen war. */
function readAll(game: GameSession, pick: (ids: readonly string[]) => string | undefined = () => undefined): string {
  const read: string[] = [];
  for (let i = 0; i < 40; i++) {
    const view = dialogView(game);
    if (!view) return read.join("\n");
    read.push(...view.lines);
    const { dialog, node } = view.running;
    const ids = view.choices.map(({ id }) => id);
    const choice = pick(ids) ?? ids.at(-1);
    game.dispatch(choice === undefined ? { type: "advanceDialog", dialog, node } : { type: "chooseInDialog", dialog, node, choice });
    game.step(IDLE_INPUT);
  }
  throw new Error("Das Gespräch endet nicht");
}

const heard = ({ state }: GameSession) => state.progress.receivedMessages.flatMap((id) => content.texts.messages.find((message) => message.id === id)?.lines ?? []).join("\n");

describe("Warum man das Meer senkt", () => {
  it("erfährt man am Funkgerät beim ersten Mal: Eddas Seite, dann ein Hilferuf", () => {
    const { game, run, use } = beside("funkgeraet");
    use();
    expect(readAll(game)).toMatch(/Zuerst das Riff.*Luft wird schlechter/);
    run(5);
    expect(heard(game)).toMatch(/fest.*hilf/i);
    use();
    expect(dialogView(game)).toBeNull();
  });

  it("Eddas Seite liegt auch dann noch da, wenn man zuerst die Schleuse geöffnet hat", () => {
    const { game, use } = beside("funkgeraet", { repairedSluices: ["riffschleuse"], openedSluices: ["riffschleuse"] });
    use();
    expect(readAll(game)).toMatch(/Zuerst das Riff/);
  });

  it("steht auch in der Aufgabe", () => {
    expect(content.texts.quests["riffschleuse-reparieren"]?.steps.reparieren).toMatch(/fest.*Meer/);
  });

  it("um 19 Uhr riecht es wieder nach etwas, aber nur, wenn man die Stimme schon kennt", () => {
    for (const known of [[], ["veit-erster-ruf"]]) {
      const { game, run } = beside("funkgeraet", { receivedMessages: known }, 18 * 60 + 58);
      run(20);
      expect(game.state.progress.receivedMessages.includes("veit-riecht-etwas")).toBe(known.length > 0);
    }
  });
});

describe("Der Geruch um 19 Uhr nach dem Öffnen", () => {
  const smells = (receivedMessages: readonly string[]) => {
    const { game, run } = beside("funkgeraet", { receivedMessages, repairedSluices: ["riffschleuse"], openedSluices: ["riffschleuse"] }, 18 * 60 + 58);
    run(25);
    return game.state.progress.receivedMessages;
  };

  it("lässt der ersten geänderten Sendung den Abend und kommt am nächsten", () => {
    const first = smells(["veit-erster-ruf"]);
    expect(first).toContain("pegeldienst-stufe-vier-erstmals");
    expect(first).not.toContain("veit-riecht-etwas");
    expect(smells(first)).toContain("veit-riecht-etwas");
  });
});

describe("Die nächste Seite", () => {
  const open = { repairedSluices: ["riffschleuse"], openedSluices: ["riffschleuse"] };
  const PAGE = /Dann der Garten\. Rosa/;

  it("bekommt jeder, auch wer beim ersten Treffen gleich weiterwill", () => {
    const { game, use } = beside("fundort-veit", open);
    use();
    expect(readAll(game, (ids) => ids.find((id: string) => id === "gehen"))).toMatch(PAGE);
    expect(game.state.progress.endedDialogs).toEqual(expect.arrayContaining(["veit-gefunden", "veit-handschuh"]));
  });

  it("bekommt auch, wer das erste Gespräch in einem alten Spielstand schon geführt hat", () => {
    const { game, use } = beside("fundort-veit", { ...open, foundVoices: ["veit"], endedDialogs: ["veit-gefunden"] });
    use();
    expect(readAll(game)).toMatch(PAGE);
    use();
    expect(readAll(game)).not.toMatch(PAGE);
  });

  it("geht nicht verloren, wenn das erste Gespräch mittendrin abgebrochen ist", () => {
    const { game, use } = beside("fundort-veit", { ...open, foundVoices: ["veit"], endedDialogs: [] });
    use();
    expect(readAll(game)).toMatch(PAGE);
  });

  it("jede Frage an Veit führt zu den Fragen zurück", () => {
    const { game, use } = beside("fundort-veit", { ...open, receivedMessages: ["pegeldienst-stufe-fuenf"] });
    use();
    const asked = new Set<string>();
    readAll(game, (ids) => {
      const next = ids.find((id) => !asked.has(id));
      if (next) asked.add(next);
      return next;
    });
    expect([...asked]).toEqual(expect.arrayContaining(["verletzt", "lange", "dosen", "pegeldienst", "gehen"]));
  });
});
