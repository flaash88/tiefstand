import { describe, expect, it } from "vitest";
import { createSoloSession } from "../core/soloSession";
import { writeSave } from "../core/saves";
import { testContent, testMap } from "../core/testContent";
import { savedAtOf } from "./savefile";

const { state } = createSoloSession(testContent(testMap(["...", "...", "###"], { x: 1, y: 1 }, 3)), { seed: 1 });
const savedAtIn = (text: string) => savedAtOf(new Blob([text]));

describe("Zeitpunkt einer Spielstanddatei", () => {
  it("steht in jeder echten Sicherung", async () => {
    const savedAt = "2026-12-25T15:04:05.000Z";
    expect(await savedAtIn(writeSave(state, savedAt))).toEqual(new Date(savedAt));
  });

  it.each(["", "Einkaufsliste", "null", "[]", "{}", '{"savedAt": 5}', '{"savedAt": "gestern"}'])("fehlt in %j", async (text) => {
    expect(await savedAtIn(text)).toBeNull();
  });

  it("liest riesige Dateien gar nicht erst ein", async () => {
    const huge = { size: 2e9, text: () => Promise.reject(new Error("eingelesen")) };
    expect(await savedAtOf(huge)).toBeNull();
  });
});
