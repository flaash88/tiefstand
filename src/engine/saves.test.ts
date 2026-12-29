import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_INPUT, type GameState } from "../contracts";
import { writeSave } from "../core/saves";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { createSaves, type SaveStorage } from "./saves";

const content = testContent(testMap(["......", "......", "......", "######"], { x: 1, y: 2 }));
const NOW = "2026-12-25T13:00:00.000Z";

function storageOf(entries: Record<string, string> = {}) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** Ein offener Reiter. Mehrere teilen sich denselben Speicher. */
function openTab(storage: SaveStorage) {
  const reload = vi.fn<() => void>();
  const saves = createSaves({ content, storage: () => storage, now: () => new Date(NOW), reload });
  const session = createSoloSession(content, { seed: 1, saved: saves.initial });
  const saved: string[] = [];
  session.events.on("gameSaved", ({ savedAt }) => saved.push(savedAt));
  saves.attach(session);
  const walk = (steps: number) => {
    for (let i = 0; i < steps; i++) session.step({ ...IDLE_INPUT, moveX: 1 });
  };
  return { saves, session, reload, saved, walk };
}

const other: GameState = { ...createSoloSession(content, { seed: 5 }).state, tick: 77 };

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("Automatisch speichern", () => {
  it("setzt nach dem Neuladen genau dort fort", () => {
    const storage = storageOf();
    const first = openTab(storage);
    first.walk(20);
    first.saves.save();
    expect(first.saved).toEqual([NOW]);
    expect(openTab(storage).session.state).toEqual(first.session.state);
  });

  it("schreibt nur, wenn sich etwas getan hat", () => {
    const { saves, walk, saved } = openTab(storageOf());
    walk(1);
    saves.save();
    saves.save();
    expect(saved).toHaveLength(1);
    walk(1);
    saves.save();
    expect(saved).toHaveLength(2);
  });

  it("schreibt nach dem Laden nicht gleich wieder", () => {
    const storage = storageOf();
    const first = openTab(storage);
    first.walk(5);
    first.saves.save();
    const second = openTab(storage);
    second.saves.save();
    expect(second.saved).toEqual([]);
  });

  it("lässt das Spiel laufen, wenn der Browser nichts speichern darf", () => {
    const denied = () => {
      throw new Error("verboten");
    };
    const { saves, session, walk, saved } = openTab({ getItem: denied, setItem: denied });
    walk(3);
    saves.save();
    saves.save();
    expect(session.state.tick).toBe(3);
    expect(saved).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });

  it("versucht es wieder, wenn das Speichern einmal misslungen ist", () => {
    const storage = storageOf();
    let full = true;
    const tab = openTab({
      ...storage,
      setItem(key, value) {
        if (full) throw new Error("voll");
        storage.setItem(key, value);
      },
    });
    tab.walk(3);
    tab.saves.save();
    full = false;
    tab.saves.save();
    expect(tab.saved).toEqual([NOW]);
  });

  it("legt einen unlesbaren Stand beiseite, statt ihn zu überschreiben", () => {
    const [key] = storageKeys();
    const storage = storageOf({ [key]: "kaputt" });
    const { saves, session, walk } = openTab(storage);
    expect(session.state.tick).toBe(0);
    walk(1);
    saves.save();
    expect([...storage.data.values()]).toContain("kaputt");
    expect(storage.data.get(key)).not.toBe("kaputt");
  });

  it("rührt einen unlesbaren Stand nicht an, solange für seine Kopie kein Platz ist, und speichert danach wieder", () => {
    const [key] = storageKeys();
    const storage = storageOf({ [key]: "kaputt" });
    let full = true;
    const { saves, walk, saved } = openTab({
      ...storage,
      // Den alten Eintrag zu ersetzen ginge, ein zweiter passt nicht mehr hinein.
      setItem(name, value) {
        if (full && !storage.data.has(name)) throw new Error("voll");
        storage.setItem(name, value);
      },
    });
    walk(1);
    saves.save();
    expect([...storage.data]).toEqual([[key, "kaputt"]]);
    expect(saved).toEqual([]);

    full = false;
    saves.save();
    expect(saved).toEqual([NOW]);
    expect([...storage.data.values()]).toContain("kaputt");
  });

  it("sagt genau einmal, dass das Speichern nicht mehr klappt, und nach einem Erfolg wieder", () => {
    const storage = storageOf();
    let full = true;
    const { saves, session, walk } = openTab({
      ...storage,
      setItem(key, value) {
        if (full) throw new Error("voll");
        storage.setItem(key, value);
      },
    });
    let failed = 0;
    session.events.on("saveFailed", () => failed++);
    const save = () => {
      walk(1);
      saves.save();
      return failed;
    };
    expect([save(), save()]).toEqual([1, 1]);
    full = false;
    expect(save()).toBe(1);
    full = true;
    expect(save()).toBe(2);
  });
});

function storageKeys(): [string] {
  const storage = storageOf();
  const { saves, walk } = openTab(storage);
  walk(1);
  saves.save();
  const [key] = storage.data.keys();
  if (key === undefined) throw new Error("Nichts gespeichert");
  return [key];
}

describe("Zwei offene Reiter", () => {
  it("wer zurückkommt, übernimmt den Stand, der inzwischen im anderen Reiter gespielt wurde", () => {
    const storage = storageOf();
    const a = openTab(storage);
    a.walk(5);
    a.saves.save();
    const b = openTab(storage);
    b.walk(50);
    b.saves.save();

    expect(b.saves.catchUp()).toBe(false);
    expect(a.saves.catchUp()).toBe(true);
    expect(a.reload).toHaveBeenCalledTimes(1);
    a.walk(5);
    a.saves.save();
    expect(openTab(storage).session.state).toEqual(b.session.state);
  });

  it("spielt weiter, wenn der Speicher nur geleert wurde", () => {
    const storage = storageOf();
    const { saves, reload, walk, saved } = openTab(storage);
    walk(1);
    saves.save();
    storage.data.clear();
    expect(saves.catchUp()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    walk(1);
    saves.save();
    expect(saved).toHaveLength(2);
  });
});

describe("Spielstand mitnehmen", () => {
  it("lässt sich als Datei sichern und anderswo laden", async () => {
    const here = openTab(storageOf());
    here.walk(40);
    const file = here.saves.exportSave();
    expect(file.name).toBe("tiefstand-2026-12-25.json");
    expect(file.type).toBe("application/json");

    const storage = storageOf();
    const there = openTab(storage);
    there.walk(3);
    expect(await there.saves.importSave(file)).toBeNull();
    expect(there.reload).toHaveBeenCalledTimes(1);
    // Beim Neuladen verlässt man die Seite, und das speichert sonst.
    there.saves.save();
    expect(openTab(storage).session.state).toEqual(here.session.state);
  });

  it.each([
    ["damaged", "Urlaubsfoto"],
    ["newer", JSON.stringify({ game: "tiefstand", version: 999, savedAt: NOW, state: {} })],
  ])("behält den eigenen Stand, wenn die Datei nicht passt: %s", async (problem, text) => {
    const { saves, session, reload, walk, saved } = openTab(storageOf());
    walk(3);
    expect(await saves.importSave(new Blob([text]))).toBe(problem);
    expect(reload).not.toHaveBeenCalled();
    expect(session.state.tick).toBe(3);
    saves.save();
    expect(saved).toHaveLength(1);
  });

  it("liest riesige Dateien gar nicht erst", async () => {
    const huge = new Blob([" ".repeat(11_000_000)]);
    const read = vi.spyOn(huge, "text");
    expect(await openTab(storageOf()).saves.importSave(huge)).toBe("damaged");
    expect(read).not.toHaveBeenCalled();
  });

  it("sagt es, wenn der Browser den geladenen Stand nicht behalten kann", async () => {
    const storage = storageOf();
    const { saves, reload } = openTab({
      ...storage,
      setItem() {
        throw new Error("voll");
      },
    });
    expect(await saves.importSave(new Blob([writeSave(other, NOW)]))).toBe("notStored");
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("Neu anfangen", () => {
  it("vergisst den alten Stand, auch wenn das Verlassen der Seite sonst speichert", () => {
    const storage = storageOf();
    const { saves, walk, reload } = openTab(storage);
    walk(5);
    saves.save();
    walk(5);
    saves.startOver();
    expect(reload).toHaveBeenCalledTimes(1);
    saves.save();
    expect(openTab(storage).session.state.tick).toBe(0);
  });

  it.each(["gespeichert", "noch nie gespeichert"])("gilt auch für einen zweiten Reiter, der noch offen ist (%s)", (before) => {
    const storage = storageOf();
    const a = openTab(storage);
    a.walk(5);
    if (before === "gespeichert") a.saves.save();
    openTab(storage).saves.startOver();

    // Zurück zu A, bevor das neue Spiel zum ersten Mal gespeichert hat.
    expect(a.saves.catchUp()).toBe(true);
    a.walk(5);
    a.saves.save();
    const next = openTab(storage);
    expect(next.session.state.tick).toBe(0);
    expect(next.saves.catchUp()).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("geht auch, wenn der Browser den Speicher sperrt", () => {
    const denied = () => {
      throw new Error("verboten");
    };
    const { saves, reload } = openTab({ getItem: denied, setItem: denied });
    saves.startOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("Bevor das Meer sank", () => {
  const gate = { id: "tor", kind: "sluice" as const, x: 1, y: 2, repairCost: [], lowersToY: 3 };
  const withGate = testContent(testMap(["......", "......", "......", "######"], { x: 1, y: 2 }, 1, [gate]));

  function openHarbor(storage: SaveStorage) {
    const reload = vi.fn<() => void>();
    let minute = 0;
    const now = () => new Date(Date.UTC(2026, 11, 25, 13, minute++));
    const saves = createSaves({ content: withGate, storage: () => storage, now, reload });
    const session = createSoloSession(withGate, { seed: 1, saved: saves.initial });
    const failed = vi.fn<() => void>();
    session.events.on("saveFailed", failed);
    const saved = vi.fn<() => void>();
    session.events.on("gameSaved", saved);
    saves.attach(session);
    const openGate = () => {
      session.dispatch({ type: "repairSluice", sluice: "tor" });
      session.step(IDLE_INPUT);
      const before = session.state;
      session.dispatch({ type: "setSluiceConsent", sluice: "tor", consent: true });
      session.step(IDLE_INPUT);
      expect(session.state.progress.openedSluices).toEqual(["tor"]);
      return before;
    };
    return { saves, session, reload, failed, saved, openGate };
  }

  it("sichert den Stand unmittelbar vor dem Öffnen", async () => {
    const storage = storageOf();
    const { saves, openGate } = openHarbor(storage);
    expect(saves.backups()).toEqual([]);
    const before = openGate();
    const [backup] = saves.backups();
    expect(saves.backups()).toEqual([{ id: expect.any(String), savedAt: "2026-12-25T13:00:00.000Z", stage: 1, day: 1 }]);
    expect(await saves.loadBackup(backup?.id ?? "")).toBeNull();
    expect(openHarbor(storage).session.state).toEqual(before);
  });

  it("lädt nach der Rückkehr die Seite neu und überschreibt die Sicherung nicht mehr mit dem alten Spiel", async () => {
    const { saves, session, reload, openGate } = openHarbor(storageOf());
    openGate();
    await saves.loadBackup(saves.backups()[0]?.id ?? "");
    expect(reload).toHaveBeenCalledOnce();
    const [stored] = saves.backups();
    session.step(IDLE_INPUT);
    saves.save();
    expect(saves.backups()).toEqual([stored]);
  });

  it("überschreibt nie eine ältere, auch wenn dieselbe Schleuse noch einmal geöffnet oder neu angefangen wird", async () => {
    const storage = storageOf();
    const first = openHarbor(storage);
    first.openGate();
    const [oldest] = [...storage.data.values()];
    await first.saves.loadBackup(first.saves.backups()[0]?.id ?? "");
    const second = openHarbor(storage);
    second.session.step(IDLE_INPUT);
    second.session.dispatch({ type: "setSluiceConsent", sluice: "tor", consent: true });
    second.session.step(IDLE_INPUT);
    second.saves.startOver();
    const third = openHarbor(storage);
    third.openGate();
    expect(third.saves.backups()).toHaveLength(3);
    expect([...storage.data.values()]).toContain(oldest);
    expect(new Set(third.saves.backups().map(({ id }) => id)).size).toBe(3);
    // Neueste zuerst.
    expect(third.saves.backups()[2]).toEqual(first.saves.backups()[2]);
  });

  it("holt eine Sicherung nach, für die gerade kein Platz war, und meldet es", async () => {
    const storage = storageOf();
    let isFull = true;
    const tab = openHarbor({
      ...storage,
      setItem(key, value) {
        if (isFull) throw new Error("voll");
        storage.setItem(key, value);
      },
    });
    const before = tab.openGate();
    expect(tab.failed).toHaveBeenCalledOnce();
    expect(tab.saves.backups()).toEqual([]);
    isFull = false;
    for (let i = 0; i < 30; i++) tab.session.step(IDLE_INPUT);
    tab.saves.save();
    await tab.saves.loadBackup(tab.saves.backups()[0]?.id ?? "");
    expect(openHarbor(storage).session.state).toEqual(before);
  });

  it("lässt die Schleuse nach dem Neuladen zu, solange für die Sicherung kein Platz ist", () => {
    const storage = storageOf();
    let isFull = true;
    const tab = openHarbor({
      ...storage,
      setItem(key, value) {
        if (isFull && key.includes("sicherung")) throw new Error("voll");
        storage.setItem(key, value);
      },
    });
    const before = tab.openGate();
    for (let i = 0; i < 30; i++) tab.session.step(IDLE_INPUT);
    tab.saves.save();
    expect(tab.failed).toHaveBeenCalledOnce();
    expect(tab.saved).not.toHaveBeenCalled();
    // Genau der Stand vor dem Öffnen, nicht der vom letzten Speichern.
    expect(openHarbor(storage).session.state).toEqual(before);

    // Der eigene Eintrag darf nicht wie der eines anderen Reiters aussehen.
    expect(tab.saves.catchUp()).toBe(false);
    isFull = false;
    tab.saves.save();
    expect(tab.saved).toHaveBeenCalledOnce();
    expect(tab.saves.backups()).toHaveLength(1);
    expect(openHarbor(storage).session.state).toEqual(tab.session.state);
  });

  it("zeigt Verdorbenes nicht an und lässt es liegen", async () => {
    const storage = storageOf();
    openHarbor(storage).openGate();
    const [key] = [...storage.data.keys()].filter((name) => name.includes("sicherung"));
    storage.data.set(key ?? "", "kaputt");
    const tab = openHarbor(storage);
    expect(tab.saves.backups()).toEqual([]);
    expect(await tab.saves.loadBackup(key ?? "")).toBe("damaged");
    expect(await tab.saves.loadBackup("gibt es nicht")).toBe("damaged");
    expect(tab.reload).not.toHaveBeenCalled();
    expect(storage.data.get(key ?? "")).toBe("kaputt");
  });
});
