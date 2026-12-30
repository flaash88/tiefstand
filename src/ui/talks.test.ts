import { describe, expect, it } from "vitest";
import type { DialogDef } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import type { Memories } from "./memory";
import { talksOf, withHeard } from "./talks";

const dialogs: readonly DialogDef[] = [
  {
    id: "tuer",
    nodes: [
      { id: "hallo", speaker: "nachbar", lines: ["Ja?"], next: "frage" },
      { id: "frage", speaker: "nachbar", lines: ["Was willst du wissen?"], choices: [{ id: "wetter", text: "Das Wetter?", next: "nass" }, { id: "gehen", text: "Nichts." }] },
      { id: "nass", speaker: "nachbar", lines: ["Nass."], next: "frage" },
    ],
  },
  {
    id: "brett",
    nodes: [
      { id: "zug", speaker: null, lines: ["Du bist am Zug."], choices: [{ id: "bauer", text: "Bauer", effects: [{ do: "decide", decision: "zug", option: "bauer" }], next: "steht" }, { id: "nein", text: "Später" }] },
      { id: "steht", speaker: null, lines: ["Er steht."] },
    ],
  },
  {
    id: "seite",
    nodes: [
      { id: "wer", speaker: null, lines: ["Sie ist tot."], choices: [{ id: "a", text: "Ja.", next: "war" }, { id: "b", text: "Nein.", next: "war" }] },
      { id: "war", speaker: "nachbar", lines: ["Ach so."] },
    ],
  },
];
const base = testContent(testMap(["....", "####"], { x: 1, y: 1 }, 1));
const content = { ...base, texts: { ...base.texts, voices: [{ id: "nachbar", unknownName: "Stimme", name: "Nachbar" }], dialogs } };
const { state } = createSoloSession(content, { seed: 1 });
const after = (endedDialogs: readonly string[], heard: Memories["talks"] = {}, change = {}) => talksOf({ content, state: { ...state, progress: { ...state.progress, endedDialogs, ...change } } }, heard);
const textsOf = (talks: ReturnType<typeof talksOf>) => talks.map(({ lines }) => lines.map(({ text }) => text));

describe("Gespräche nachlesen", () => {
  it("schreibt mit, was gesagt und geantwortet wurde, und zeigt jede Stelle nur einmal", () => {
    let talks: Memories["talks"] = {};
    for (const step of [[1, "hallo"], [2, "frage"], [3, "frage", "wetter"], [4, "nass"], [5, "frage"], [6, "frage", "gehen"]] as const) talks = withHeard(talks, "tuer", step);
    expect(talks["tuer"]).toEqual([[1, "hallo"], [3, "frage", "wetter"], [4, "nass"], [6, "frage", "gehen"]]);
    expect(textsOf(after(["tuer"], talks))).toEqual([["Ja?", "Was willst du wissen?", "Das Wetter?", "Nass.", "Nichts."]]);
    const again = withHeard(withHeard(talks, "tuer", [7, "frage"]), "tuer", [8, "frage", "wetter"]);
    expect(again["tuer"]?.at(-1)).toEqual([8, "frage", "wetter"]);
    expect(textsOf(after(["tuer"], again))).toEqual(textsOf(after(["tuer"], talks)));
  });

  it("zeigt nur Beendetes, das Neueste zuerst", () => {
    const heard = { tuer: [[1, "hallo"]], brett: [[2, "zug", "nein"]] } as const;
    const ids = (talks: Memories["talks"]) => after(["tuer", "seite", "brett"], talks).map(({ id }) => id);
    expect(after([], heard)).toEqual([]);
    expect(ids(heard)).toEqual(["brett", "tuer", "seite"]);
    // Noch einmal an der Tür, ohne dass dort etwas Neues fällt.
    expect(ids(withHeard(heard, "tuer", [9, "hallo"]))).toEqual(["tuer", "brett", "seite"]);
  });

  it("zeigt ohne Mitschrift nur, was sicher gesagt wurde", () => {
    expect(textsOf(after(["tuer"]))).toEqual([["Ja?", "Was willst du wissen?"]]);
    expect(textsOf(after(["brett"], {}, { decisions: { zug: "bauer" } }))).toEqual([["Du bist am Zug.", "Bauer", "Er steht."]]);
    expect(textsOf(after(["seite"]))).toEqual([["Sie ist tot.", "Ach so."]]);
  });

  it("übergeht Gespräche und Stellen, die es nicht mehr gibt", () => {
    expect(after(["weg", "tuer"], { tuer: [[1, "fort"]] })).toEqual([]);
  });
});
