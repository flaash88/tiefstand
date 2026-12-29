import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_INPUT, type GameContent, type GameState } from "../contracts";
import type { SaveSlotId } from "../contracts/modules";
import { writeSave } from "../core/saves";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { unpack } from "./packing";
import { createSaves, latestSlot, type Saves } from "./saves";
import { createSaveStore } from "./saveStore";
import { playTestWorld } from "./testWorld";

const NOW = "2026-12-25T13:00:00.000Z";
const rows = ["......", "......", "......", "######"];
const gate = { id: "tor", kind: "sluice" as const, x: 1, y: 2, repairCost: [], lowersToY: 3 };
const content = testContent(testMap(rows, { x: 1, y: 2 }, 1, [gate]));
const other: GameState = { ...createSoloSession(content, { seed: 5 }).state, tick: 77 };

/** Ein Browser mit seinem Speicher. Mehrere Reiter teilen ihn sich. */
function browser(entries: Record<string, string> = {}) {
  const data = new Map(Object.entries(entries));
  const factory = new IDBFactory();
  const state = { isCopyFull: false, isCopyDenied: false, isDatabaseBroken: false, minute: 0 };
  /** Hält Sicherungen und Bilder kurz vor der Datenbank auf, als wäre das Packen langsam. */
  const held: { until: Promise<unknown> } = { until: Promise.resolve() };
  const guard = () => {
    if (state.isCopyDenied) throw new Error("verboten");
  };
  const storage = {
    get length() {
      guard();
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem(key: string) {
      guard();
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      guard();
      if (state.isCopyFull) throw new Error("voll");
      data.set(key, value);
    },
    removeItem(key: string) {
      guard();
      data.delete(key);
    },
  };
  const now = () => new Date(Date.parse(NOW) + state.minute * 60_000);
  const store = () => {
    const real = createSaveStore(() => factory);
    return new Proxy(real, {
      get: (target, name: keyof typeof real) => {
        if (state.isDatabaseBroken) return () => Promise.reject(new Error("kaputt"));
        if (name === "addBackup") return (...args: Parameters<typeof target.addBackup>) => held.until.then(() => target.addBackup(...args));
        if (name === "putPicture") return (...args: Parameters<typeof target.putPicture>) => held.until.then(() => target.putPicture(...args));
        return target[name];
      },
    });
  };
  return { data, state, held, storage, now, store, database: createSaveStore(() => factory) };
}
type Browser = ReturnType<typeof browser>;

/** Die Seite nach dem Öffnen, noch ohne Spiel. */
function openPage(own: Browser, withContent: GameContent = content) {
  const reload = vi.fn<(slot: SaveSlotId | null) => void>();
  const begun: Saves[] = [];
  const slots = createSaves({ content: withContent, storage: () => own.storage, store: own.store(), now: own.now, reload, begin: (saves) => begun.push(saves) });
  return { slots, reload, begun };
}

function run(saves: Saves, own: Browser) {
  const session = createSoloSession(content, { seed: 1, saved: saves.initial, secure: saves.secure });
  const saved: string[] = [];
  const failed = vi.fn<() => void>();
  const rejected: string[] = [];
  session.events.on("gameSaved", ({ savedAt }) => saved.push(savedAt));
  session.events.on("saveFailed", failed);
  session.events.on("commandRejected", ({ reason }) => rejected.push(reason));
  saves.attach(session);
  const walk = (steps: number) => {
    for (let i = 0; i < steps; i++) session.step({ ...IDLE_INPUT, moveX: 1 });
  };
  /** Legt den Hebel um und wartet, bis die Schleuse offen ist oder sich weigert. */
  const pullLever = async () => {
    own.state.minute++;
    if (!session.state.progress.repairedSluices.includes("tor")) {
      session.dispatch({ type: "repairSluice", sluice: "tor" });
      session.step(IDLE_INPUT);
    }
    const before = session.state;
    const refusals = rejected.length;
    session.dispatch({ type: "setSluiceConsent", sluice: "tor", consent: true });
    await vi.waitFor(() => {
      session.step(IDLE_INPUT);
      expect(session.state.progress.openedSluices.length + rejected.length).toBeGreaterThan(refusals);
    });
    return before;
  };
  return { session, saved, failed, rejected, walk, pullLever };
}

/** Ein offener Reiter, in dem auf einem Platz gespielt wird. */
async function openTab(own: Browser, slot: SaveSlotId = 1) {
  const page = openPage(own);
  expect(await page.slots.play(slot)).toBeNull();
  const [saves] = page.begun;
  if (!saves) throw new Error("Kein Spiel begonnen");
  return { ...page, saves, ...run(saves, own) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const summaryOf = async (own: Browser, slot: SaveSlotId) => (await openPage(own).slots.list()).find(({ id }) => id === slot)?.summary;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("Automatisch speichern", () => {
  it.each(["beide", "nur die Datenbank", "nur die schnelle Kopie"])("setzt nach dem Neuladen genau dort fort (%s)", async (works) => {
    const own = browser();
    own.state.isCopyDenied = works === "nur die Datenbank";
    own.state.isDatabaseBroken = works === "nur die schnelle Kopie";
    const first = await openTab(own);
    first.walk(20);
    first.saves.save();
    await vi.waitFor(() => expect(first.saved).toEqual([NOW]));
    await settle();
    expect((await openTab(own)).session.state).toEqual(first.session.state);
  });

  it("schreibt nur, wenn sich etwas getan hat, und nach dem Laden nicht gleich wieder", async () => {
    const own = browser();
    const { saves, walk, saved } = await openTab(own);
    walk(1);
    saves.save();
    saves.save();
    expect(saved).toHaveLength(1);
    walk(1);
    saves.save();
    expect(saved).toHaveLength(2);
    const second = await openTab(own);
    second.saves.save();
    expect(second.saved).toEqual([]);
  });

  it("holt nach, was die Datenbank nicht mehr bekam, bevor der Reiter zuging", async () => {
    const own = browser();
    const first = await openTab(own);
    first.walk(5);
    first.saves.save();
    await settle();
    own.state.isDatabaseBroken = true;
    first.walk(5);
    first.saves.save();
    await settle();
    own.state.isDatabaseBroken = false;
    expect((await openTab(own, 2)).session.state.tick).toBe(0);
    // Die Kopie von Platz 1 ist jetzt überflüssig, der Stand liegt in der Datenbank.
    expect(own.data.has("tiefstand.spielstand")).toBe(false);
    expect((await openTab(own)).session.state).toEqual(first.session.state);
  });

  it("nimmt den jüngeren Stand, auch wenn jemand die Uhr zurückgestellt hat", async () => {
    const own = browser();
    const first = await openTab(own);
    first.walk(5);
    first.saves.save();
    await settle();
    own.state.minute = -600;
    own.state.isDatabaseBroken = true;
    first.walk(5);
    first.saves.save();
    await settle();
    own.state.isDatabaseBroken = false;
    expect((await openTab(own)).session.state).toEqual(first.session.state);
  });

  it("lässt das Spiel laufen, wenn der Browser gar nichts speichern darf, und sagt es genau einmal", async () => {
    const own = browser();
    own.state.isCopyDenied = own.state.isDatabaseBroken = true;
    const { saves, session, walk, saved, failed } = await openTab(own);
    for (let i = 0; i < 2; i++) {
      walk(3);
      saves.save();
      await settle();
    }
    expect(session.state.tick).toBe(6);
    expect(saved).toEqual([]);
    expect(failed).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalled();

    own.state.isDatabaseBroken = false;
    saves.save();
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    own.state.isDatabaseBroken = true;
    walk(1);
    saves.save();
    await vi.waitFor(() => expect(failed).toHaveBeenCalledTimes(2));
  });
});

describe("Ein Stand, der sich nicht laden lässt", () => {
  const newer = JSON.stringify({ game: "tiefstand", version: 999, savedAt: NOW, state: { ...other, progress: { ...other.progress, openedSluices: ["a", "b"] } } });

  it.each([
    ["damaged", "kaputt", { savedAt: "", openedSluices: 0 }],
    ["newer", newer, { savedAt: NOW, openedSluices: 2 }],
  ])("steht am Startbildschirm, sagt warum und bleibt liegen: %s", async (problem, text, shown) => {
    const own = browser({ "tiefstand.spielstand": text });
    const { slots, begun } = openPage(own);
    expect((await slots.list())[0]?.summary).toMatchObject(shown);
    expect(await slots.play(1)).toBe(problem);
    expect(begun).toEqual([]);
    expect(own.data.get("tiefstand.spielstand")).toBe(text);
  });

  it("wird beiseitegelegt, wenn man dort neu anfängt", async () => {
    const own = browser({ "tiefstand.spielstand": "kaputt" });
    const setAside = vi.fn<typeof own.database.setAside>(async () => {});
    const begun: Saves[] = [];
    const slots = createSaves({
      content,
      storage: () => own.storage,
      store: { ...own.database, setAside },
      now: own.now,
      reload: () => {},
      begin: (saves) => begun.push(saves),
    });
    expect(await slots.play(1)).toBe("damaged");
    await slots.playNew(1);
    expect(setAside).toHaveBeenCalledOnce();
    expect(begun[0]?.initial).toBeUndefined();
    expect(own.data.get("tiefstand.spielstand")).not.toBe("kaputt");
    expect((await own.database.version(1))?.head).toBeNull();
  });

  it("bleibt unberührt, solange für seine Kopie nirgends Platz ist", async () => {
    const own = browser({ "tiefstand.spielstand": "kaputt" });
    own.state.isDatabaseBroken = own.state.isCopyFull = true;
    const page = openPage(own);
    await page.slots.playNew(1);
    const [saves] = page.begun;
    if (!saves) throw new Error("Kein Spiel begonnen");
    const { walk, saved, failed } = run(saves, own);
    walk(1);
    saves.save();
    expect([...own.data]).toEqual([["tiefstand.spielstand", "kaputt"]]);
    expect(failed).toHaveBeenCalledOnce();

    own.state.isCopyFull = false;
    saves.save();
    expect(saved).toHaveLength(1);
    expect(own.data.get("tiefstand.unlesbar")).toBe("kaputt");
  });
});

describe("Drei Plätze", () => {
  it("sind anfangs alle frei", async () => {
    const slots = await openPage(browser()).slots.list();
    expect(slots).toEqual([1, 2, 3].map((id) => ({ id, summary: null })));
    expect(latestSlot(slots)).toBeNull();
  });

  it("halten ihre Spiele getrennt und sagen, was in ihnen steckt", async () => {
    const own = browser();
    const first = await openTab(own, 1);
    first.walk(120);
    first.saves.save();
    await settle();
    own.state.minute = 5;
    const second = await openTab(own, 2);
    await second.pullLever();
    await settle();

    const slots = await openPage(own).slots.list();
    expect(slots[0]?.summary).toEqual({ savedAt: NOW, openedSluices: 0, day: 1, playSeconds: 2, picture: null });
    expect(slots[1]?.summary).toMatchObject({ openedSluices: 1 });
    expect(slots[2]?.summary).toBeNull();
    expect(latestSlot(slots)).toBe(2);
    expect((await openTab(own, 1)).session.state).toEqual(first.session.state);
    expect((await openTab(own, 2)).session.state.progress.openedSluices).toEqual(["tor"]);
  });

  it("zeigen auch, was erst in der schnellen Kopie steht", async () => {
    const own = browser();
    own.state.isDatabaseBroken = true;
    const tab = await openTab(own, 3);
    tab.walk(60);
    tab.saves.save();
    expect(await summaryOf(own, 3)).toMatchObject({ playSeconds: 1 });
  });

  it("starten auch bei einem Doppelklick nur ein Spiel", async () => {
    const { slots, begun } = openPage(browser());
    await Promise.all([slots.play(1), slots.play(1), slots.playNew(2)]);
    expect(begun).toHaveLength(1);
  });

  it("merken sich ein Bild, und ein neues Spiel beginnt ohne", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(1);
    tab.saves.save();
    await tab.saves.storePicture(new Blob(["hafen"], { type: "image/png" }));
    await settle();
    expect(await (await summaryOf(own, 1))?.picture?.text()).toBe("hafen");
    await openPage(own).slots.playNew(1);
    expect(await summaryOf(own, 1)).toBeNull();
    expect(await own.database.picture(1)).toBeNull();
  });

  it("speichern weiter, wenn für das Bild kein Platz ist", async () => {
    const own = browser();
    const tab = await openTab(own);
    own.state.isDatabaseBroken = true;
    await tab.saves.storePicture(new Blob(["hafen"]));
    tab.walk(1);
    tab.saves.save();
    expect(tab.saved).toHaveLength(1);
    expect(tab.failed).not.toHaveBeenCalled();
  });
});

describe("Löschen", () => {
  it("nimmt das Spiel samt Sicherungen mit und lässt die anderen Plätze in Ruhe", async () => {
    const own = browser();
    for (const slot of [1, 2] as const) {
      const tab = await openTab(own, slot);
      await tab.pullLever();
      await settle();
    }
    expect(await openPage(own).slots.remove(1)).toBe(true);
    expect(await summaryOf(own, 1)).toBeNull();
    const emptied = await openTab(own, 1);
    expect(emptied.session.state.tick).toBe(0);
    expect(emptied.saves.backups()).toEqual([]);
    expect((await openTab(own, 2)).saves.backups()).toHaveLength(1);
  });

  it("sagt es, wenn der Browser nicht will, und dann ist noch alles da", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    const page = openPage(own);
    await page.slots.list();
    own.state.isDatabaseBroken = true;
    expect(await page.slots.remove(1)).toBe(false);
    own.state.isDatabaseBroken = false;
    expect((await openTab(own)).session.state).toEqual(tab.session.state);
  });

  it("führt einen zweiten Reiter, in dem das Spiel noch offen war, zum Startbildschirm", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    await openPage(own).slots.remove(1);
    expect(tab.saves.catchUp()).toBe(true);
    expect(tab.reload).toHaveBeenCalledExactlyOnceWith(null);
    tab.walk(5);
    tab.saves.save();
    await settle();
    expect(await summaryOf(own, 1)).toBeNull();
  });

  it("gilt auch ohne die schnelle Kopie: Das Spiel kommt aus einem zweiten Reiter nicht zurück", async () => {
    const own = browser();
    own.state.isCopyDenied = true;
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    expect(await openPage(own).slots.remove(1)).toBe(true);
    own.state.minute++;
    tab.walk(5);
    tab.saves.save();
    await vi.waitFor(() => expect(tab.reload).toHaveBeenCalledExactlyOnceWith(null));
    expect(tab.saved).toHaveLength(1);
    expect(await summaryOf(own, 1)).toBeNull();
  });

  it("nimmt auch die Kopie mit, die der zweite Reiter gerade noch geschrieben hat", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    await openPage(own).slots.remove(1);
    own.state.minute++;
    tab.walk(5);
    tab.saves.save();
    await vi.waitFor(() => expect(tab.reload).toHaveBeenCalledExactlyOnceWith(null));
    expect(await summaryOf(own, 1)).toBeNull();
    expect((await openTab(own)).session.state.tick).toBe(0);
  });

  it("lässt den zweiten Reiter keine Schleuse mehr öffnen und keine Sicherung mehr anlegen", async () => {
    const own = browser();
    own.state.isCopyDenied = true;
    const tab = await openTab(own);
    tab.walk(1);
    tab.saves.save();
    await settle();
    await openPage(own).slots.remove(1);
    await tab.pullLever();
    expect(tab.session.state.progress.openedSluices).toEqual([]);
    expect(tab.reload).toHaveBeenCalledExactlyOnceWith(null);
    expect((await openTab(own)).saves.backups()).toEqual([]);
  });

  it.each(["leer", "schon mit einem neuen Spiel"])("lässt keine Sicherung und kein Bild mehr herein, die gerade unterwegs sind (Platz %s)", async (then) => {
    const own = browser();
    own.state.isCopyDenied = true;
    const tab = await openTab(own);
    tab.walk(1);
    tab.saves.save();
    await settle();
    let release = () => {};
    own.held.until = new Promise<void>((resolve) => {
      release = resolve;
    });
    const secured = tab.saves.secure(tab.session.state);
    const pictured = tab.saves.storePicture(new Blob(["alt"]));
    await settle();
    await openPage(own).slots.remove(1);
    if (then !== "leer") {
      own.state.minute++;
      const fresh = await openTab(own);
      fresh.walk(3);
      fresh.saves.save();
      await settle();
    }
    release();
    expect(await secured).toBe(false);
    await pictured;
    expect(tab.reload).toHaveBeenCalledExactlyOnceWith(then === "leer" ? null : 1);
    expect(await own.database.backups(1)).toEqual([]);
    expect(await own.database.picture(1)).toBeNull();
  });

  it("gilt auch für eine alte Kopie, die erst später wieder lesbar ist", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    own.state.isCopyDenied = true;
    await openPage(own).slots.remove(1);
    own.state.isCopyDenied = false;
    expect(await summaryOf(own, 1)).toBeNull();
    expect((await openTab(own)).session.state.tick).toBe(0);
  });

  it("hält niemanden davon ab, dort noch eine Datei zu laden", async () => {
    const own = browser();
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    await openPage(own).slots.remove(1);
    expect(await tab.saves.importSave(new File([writeSave(other, NOW)], "stand.json"))).toBeNull();
    expect((await openTab(own)).session.state).toEqual(other);
  });

  it("macht den Platz frei für ein neues Spiel, auch ohne die schnelle Kopie", async () => {
    const own = browser();
    own.state.isCopyDenied = true;
    const tab = await openTab(own);
    tab.walk(5);
    tab.saves.save();
    await settle();
    await openPage(own).slots.remove(1);
    const fresh = await openTab(own);
    fresh.walk(9);
    fresh.saves.save();
    await vi.waitFor(() => expect(fresh.saved).toHaveLength(1));
    await fresh.pullLever();
    await settle();
    expect(fresh.reload).not.toHaveBeenCalled();
    const again = await openTab(own);
    expect(again.session.state).toEqual(fresh.session.state);
    expect(again.saves.backups()).toHaveLength(1);
  });
});

describe("Zwei offene Reiter", () => {
  it("wer zurückkommt, übernimmt den Stand, der inzwischen im anderen Reiter gespielt wurde", async () => {
    const own = browser();
    const a = await openTab(own);
    a.walk(5);
    a.saves.save();
    const b = await openTab(own);
    b.walk(50);
    b.saves.save();

    expect(b.saves.catchUp()).toBe(false);
    expect(a.saves.catchUp()).toBe(true);
    expect(a.reload).toHaveBeenCalledExactlyOnceWith(1);
    a.walk(5);
    a.saves.save();
    await settle();
    expect((await openTab(own)).session.state).toEqual(b.session.state);
  });

  it("überschreiben sich auch ohne die schnelle Kopie nicht", async () => {
    const own = browser();
    own.state.isCopyDenied = true;
    const a = await openTab(own);
    const b = await openTab(own);
    b.walk(50);
    b.saves.save();
    await settle();
    own.state.minute++;
    a.walk(5);
    a.saves.save();
    await vi.waitFor(() => expect(a.reload).toHaveBeenCalledExactlyOnceWith(1));
    expect(a.saved).toEqual([]);
    expect((await openTab(own)).session.state).toEqual(b.session.state);
  });

  it("stört das laufende Spiel nicht, wenn jemand die Seite daneben noch einmal öffnet", async () => {
    const own = browser();
    const a = await openTab(own);
    for (let i = 0; i < 5; i++) {
      a.walk(5);
      a.saves.save();
      // Der zweite Reiter findet die Kopie vor, bevor die Datenbank sie hat.
      await openPage(own).slots.list();
    }
    await openTab(own, 2);
    await settle();
    expect(a.saves.catchUp()).toBe(false);
    expect(a.reload).not.toHaveBeenCalled();
    a.walk(5);
    a.saves.save();
    await settle();
    expect(a.reload).not.toHaveBeenCalled();
    expect((await openTab(own)).session.state).toEqual(a.session.state);
  });

  it("verdrängen kein fremdes Spiel spurlos, das die Datenbank beim Start nicht zeigen konnte", async () => {
    const own = browser();
    const old = await openTab(own);
    old.walk(9);
    old.saves.save();
    await settle();
    own.data.clear();
    own.state.minute++;
    own.data.set("tiefstand.spielstand", writeSave(other, own.now().toISOString()));
    const setAside = vi.fn<typeof own.database.setAside>(async () => {});
    await createSaves({ content, storage: () => own.storage, store: { ...own.database, setAside }, now: own.now, reload: () => {}, begin: () => {} }).list();
    const [, data] = setAside.mock.calls[0] ?? [];
    expect(JSON.parse(await unpack(data ?? new ArrayBuffer())).state).toEqual(old.session.state);
    expect((await openTab(own)).session.state).toEqual(other);
  });

  it("dürfen auf verschiedenen Plätzen spielen", async () => {
    const own = browser();
    const [a, b] = [await openTab(own, 1), await openTab(own, 2)];
    for (const [tab, steps] of [[a, 5], [b, 9], [a, 5]] as const) {
      expect(tab.saves.catchUp()).toBe(false);
      tab.walk(steps);
      tab.saves.save();
    }
    await settle();
    expect((await openTab(own, 1)).session.state).toEqual(a.session.state);
    expect((await openTab(own, 2)).session.state).toEqual(b.session.state);
  });

  it("spielen weiter, wenn der Speicher nur geleert wurde", async () => {
    const own = browser();
    const { saves, reload, walk, saved } = await openTab(own);
    walk(1);
    saves.save();
    own.data.clear();
    expect(saves.catchUp()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    walk(1);
    saves.save();
    expect(saved).toHaveLength(2);
  });
});

describe("Spielstand mitnehmen", () => {
  it("lässt sich als Datei sichern und anderswo auf jedem Platz laden", async () => {
    const here = await openTab(browser());
    here.walk(40);
    const file = here.saves.exportSave();
    expect(file.name).toBe("tiefstand-2026-12-25.json");
    expect(file.type).toBe("application/json");

    const own = browser();
    const there = await openTab(own, 2);
    there.walk(3);
    there.saves.save();
    await there.saves.storePicture(new Blob(["alter Hafen"]));
    expect(await there.saves.importSave(file)).toBeNull();
    expect(there.reload).toHaveBeenCalledExactlyOnceWith(2);
    // Beim Neuladen verlässt man die Seite, und das speichert sonst.
    there.walk(1);
    there.saves.save();
    await settle();
    expect((await openTab(own, 2)).session.state).toEqual(here.session.state);
    expect((await summaryOf(own, 2))?.picture).toBeNull();
  });

  it.each([
    ["damaged", "Urlaubsfoto"],
    ["newer", JSON.stringify({ game: "tiefstand", version: 999, savedAt: NOW, state: {} })],
  ])("behält den eigenen Stand, wenn die Datei nicht passt: %s", async (problem, text) => {
    const { saves, session, reload, walk, saved } = await openTab(browser());
    walk(3);
    expect(await saves.importSave(new Blob([text]))).toBe(problem);
    expect(reload).not.toHaveBeenCalled();
    expect(session.state.tick).toBe(3);
    saves.save();
    expect(saved).toHaveLength(1);
  });

  it("liest riesige Dateien gar nicht erst", async () => {
    const huge = new Blob([" ".repeat(11_000_000)]);
    const reading = vi.spyOn(huge, "text");
    expect(await (await openTab(browser())).saves.importSave(huge)).toBe("damaged");
    expect(reading).not.toHaveBeenCalled();
  });

  it("sagt es, wenn der Browser den geladenen Stand nicht behalten kann, und spielt weiter", async () => {
    const own = browser();
    const { saves, reload, walk, saved } = await openTab(own);
    own.state.isCopyFull = own.state.isDatabaseBroken = true;
    expect(await saves.importSave(new Blob([writeSave(other, NOW)]))).toBe("notStored");
    expect(reload).not.toHaveBeenCalled();
    own.state.isCopyFull = false;
    walk(1);
    saves.save();
    expect(saved).toHaveLength(1);
  });
});

describe("Zum Startbildschirm", () => {
  it("speichert vorher", async () => {
    const own = browser();
    const tab = await openTab(own, 2);
    tab.walk(5);
    expect(await tab.saves.toStart()).toBeNull();
    expect(tab.reload).toHaveBeenCalledExactlyOnceWith(null);
    expect((await openTab(own, 2)).session.state).toEqual(tab.session.state);
  });

  it("bleibt im Spiel, wenn das Speichern nicht klappt", async () => {
    const own = browser();
    const tab = await openTab(own);
    own.state.isCopyFull = own.state.isDatabaseBroken = true;
    tab.walk(5);
    expect(await tab.saves.toStart()).toBe("notStored");
    expect(tab.reload).not.toHaveBeenCalled();
  });
});

describe("Neu anfangen", () => {
  it.each(["beide", "nur die Datenbank"])("vergisst den alten Stand, auch wenn das Verlassen der Seite sonst speichert (%s)", async (works) => {
    const own = browser();
    own.state.isCopyDenied = works === "nur die Datenbank";
    const { saves, walk, reload } = await openTab(own, 2);
    walk(5);
    saves.save();
    walk(5);
    saves.startOver();
    await vi.waitFor(() => expect(reload).toHaveBeenCalledExactlyOnceWith(2));
    saves.save();
    await settle();
    expect((await openTab(own, 2)).session.state.tick).toBe(0);
  });

  it.each(["gespeichert", "noch nie gespeichert"])("gilt auch für einen zweiten Reiter, der noch offen ist (%s)", async (before) => {
    const own = browser();
    const a = await openTab(own);
    a.walk(5);
    if (before === "gespeichert") a.saves.save();
    (await openTab(own)).saves.startOver();

    // Zurück zu A, bevor das neue Spiel zum ersten Mal gespeichert hat.
    expect(a.saves.catchUp()).toBe(true);
    a.walk(5);
    a.saves.save();
    await settle();
    const next = await openTab(own);
    expect(next.session.state.tick).toBe(0);
    expect(next.saves.catchUp()).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("geht auch, wenn der Browser alles sperrt", async () => {
    const own = browser();
    own.state.isCopyDenied = own.state.isDatabaseBroken = true;
    const { saves, reload } = await openTab(own);
    saves.startOver();
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
  });

  it("behält die Sicherungen und beginnt ein anderes Spiel, das nicht von alten Resten überschrieben wird", async () => {
    const own = browser();
    const first = await openTab(own);
    await first.pullLever();
    await settle();
    await openPage(own).slots.playNew(1);
    own.state.isCopyFull = true;
    const next = await openTab(own);
    expect(next.saves.backups()).toHaveLength(1);
    next.walk(3);
    next.saves.save();
    await vi.waitFor(() => expect(next.saved).toHaveLength(1));
    // Der Vermerk vom Neuanfang steht noch da, ist aber älter als das neue Spiel.
    expect((await openTab(own)).session.state).toEqual(next.session.state);
  });
});

describe("Bevor das Meer sank", () => {
  it("sichert den Stand unmittelbar vor dem Öffnen", async () => {
    const own = browser();
    const { saves, session, pullLever } = await openTab(own, 2);
    expect(saves.backups()).toEqual([]);
    const before = await pullLever();
    expect(session.state.progress.openedSluices).toEqual(["tor"]);
    const [backup] = saves.backups();
    expect(saves.backups()).toEqual([{ id: expect.any(String), savedAt: "2026-12-25T13:01:00.000Z", stage: 1, day: 1 }]);
    await settle();
    const later = await openTab(own, 2);
    expect(later.saves.backups()).toEqual(saves.backups());
    expect(await later.saves.loadBackup(backup?.id ?? "")).toBeNull();
    expect(later.reload).toHaveBeenCalledExactlyOnceWith(2);
    expect((await openTab(own, 2)).session.state).toEqual(before);
  });

  it("öffnet ohne gelungene Sicherung nicht, spielt weiter und speichert weiter", async () => {
    const own = browser();
    const tab = await openTab(own);
    own.state.isDatabaseBroken = true;
    await tab.pullLever();
    expect(tab.rejected).toEqual(["notStored"]);
    expect(tab.session.state.progress.openedSluices).toEqual([]);
    expect(tab.saves.backups()).toEqual([]);
    tab.saves.save();
    expect(tab.saved).toHaveLength(1);

    own.state.isDatabaseBroken = false;
    await tab.pullLever();
    expect(tab.session.state.progress.openedSluices).toEqual(["tor"]);
    expect(tab.saves.backups()).toHaveLength(1);
  });

  it("speichert gleich nach dem Öffnen", async () => {
    const own = browser();
    const { saved, pullLever } = await openTab(own);
    await pullLever();
    expect(saved).toHaveLength(1);
    expect((await openTab(own)).session.state.progress.openedSluices).toEqual(["tor"]);
  });

  it("wartet, bis der letzte Stand gespeichert ist, und hält ihn nicht für einen fremden", async () => {
    const own = browser();
    const { saves, session, walk, reload } = await openTab(own);
    walk(1);
    saves.save();
    walk(1);
    const secured = saves.secure(session.state);
    saves.save();
    expect(await secured).toBe(true);
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect((await openTab(own)).session.state).toEqual(session.state);
  });

  it("überschreibt nie eine ältere, auch wenn dieselbe Schleuse noch einmal geöffnet oder neu angefangen wird", async () => {
    const own = browser();
    const first = await openTab(own);
    const before = await first.pullLever();
    await settle();
    const [oldest] = first.saves.backups();
    await first.saves.loadBackup(oldest?.id ?? "");
    const second = await openTab(own);
    await second.pullLever();
    second.saves.startOver();
    const third = await openTab(own);
    await third.pullLever();
    expect(third.saves.backups()).toHaveLength(3);
    expect(new Set(third.saves.backups().map(({ id }) => id)).size).toBe(3);
    // Neueste zuerst.
    expect(third.saves.backups()[2]).toEqual(oldest);
    await settle();
    await third.saves.loadBackup(oldest?.id ?? "");
    expect((await openTab(own)).session.state).toEqual(before);
  });

  it("gehören nur ihrem Platz", async () => {
    const own = browser();
    const first = await openTab(own, 1);
    await first.pullLever();
    await settle();
    const second = await openTab(own, 2);
    expect(second.saves.backups()).toEqual([]);
    expect(await second.saves.loadBackup(first.saves.backups()[0]?.id ?? "")).toBe("damaged");
    expect(second.reload).not.toHaveBeenCalled();
  });
});

describe("Umzug aus der Zeit mit einem Spielstand", () => {
  const backup = (tick: number, savedAt: string) => writeSave({ ...other, tick }, savedAt);
  const old = {
    "tiefstand.spielstand": writeSave(other, "2026-12-20T10:00:00.000Z"),
    "tiefstand.sicherung.1": backup(10, "2026-12-18T10:00:00.000Z"),
    "tiefstand.sicherung.2": "kaputt",
    "tiefstand.sicherung.10": backup(30, "2026-12-19T12:00:00.000Z"),
    "tiefstand.sicherung.3": backup(20, "2026-12-19T10:00:00.000Z"),
    "fremde.seite": "bleibt",
  };

  it("macht aus dem alten Stand samt Sicherungen Platz 1", async () => {
    const own = browser(old);
    const slots = await openPage(own).slots.list();
    expect(slots.map(({ summary }) => summary?.savedAt)).toEqual(["2026-12-20T10:00:00.000Z", undefined, undefined]);
    const { saves, session, reload } = await openTab(own);
    expect(session.state).toEqual(other);
    expect(saves.backups().map(({ savedAt }) => savedAt.slice(8, 13))).toEqual(["19T12", "19T10", "18T10"]);
    expect(await saves.loadBackup(saves.backups()[2]?.id ?? "")).toBeNull();
    expect(reload).toHaveBeenCalledOnce();
    expect((await openTab(own)).session.state.tick).toBe(10);
  });

  it("räumt erst auf, was angekommen ist, und lässt Unlesbares und Fremdes liegen", async () => {
    const own = browser(old);
    own.state.isDatabaseBroken = true;
    await openPage(own).slots.list();
    expect(Object.fromEntries(own.data)).toEqual(old);
    own.state.isDatabaseBroken = false;
    await openPage(own).slots.list();
    expect([...own.data.keys()].toSorted()).toEqual(["fremde.seite", "tiefstand.sicherung.2", "tiefstand.spielstand"]);
    expect(own.data.get("tiefstand.sicherung.2")).toBe("kaputt");
  });

  it("verdoppelt nichts, auch wenn zwei Reiter zugleich umziehen", async () => {
    const own = browser(old);
    await Promise.all([openPage(own).slots.list(), openPage(own).slots.list()]);
    own.data.set("tiefstand.sicherung.1", old["tiefstand.sicherung.1"]);
    expect((await openTab(own)).saves.backups()).toHaveLength(3);
  });

  it("behält zwei verschiedene Sicherungen, auch wenn beide denselben Zeitpunkt tragen", async () => {
    const savedAt = "2026-12-18T10:00:00.000Z";
    const own = browser({ "tiefstand.sicherung.1": backup(10, savedAt), "tiefstand.sicherung.2": backup(20, savedAt) });
    const backups = (await openTab(own)).saves.backups();
    const states = await Promise.all(backups.map(async ({ id }) => JSON.parse(await unpack((await own.database.backup(id)) ?? new ArrayBuffer())).state));
    expect(states.map(({ tick }) => tick)).toEqual([20, 10]);
  });

  it("versteht den Vermerk, mit dem eine frühere Fassung neu angefangen hat", async () => {
    const own = browser({ "tiefstand.spielstand": "" });
    expect(await summaryOf(own, 1)).toBeNull();
    expect((await openTab(own)).session.state.tick).toBe(0);
  });
});

describe("Auf der Testkarte", () => {
  /** Öffnet die Seite. Der schnelle Speicher ist dabei jedes Mal leer, die Datenbank bleibt. */
  async function openTestWorld(own: Browser, resumed: SaveSlotId | null) {
    own.data.clear();
    const page = openPage(own);
    await playTestWorld(page.slots, resumed);
    const [saves] = page.begun;
    if (!saves) throw new Error("Kein Spiel begonnen");
    return { ...page, saves, ...run(saves, own) };
  }

  it("führt die Rückkehr zur Sicherung an den Abend davor", async () => {
    const own = browser();
    const first = await openTestWorld(own, null);
    first.walk(20);
    const before = await first.pullLever();
    const [backup] = first.saves.backups();
    if (!backup) throw new Error("Die Sicherung fehlt");
    expect(await first.saves.loadBackup(backup.id)).toBeNull();
    expect(first.reload).toHaveBeenCalledExactlyOnceWith(1);

    const second = await openTestWorld(own, 1);
    expect(second.session.state.tick).toBe(before.tick);
    expect(second.session.state.progress.openedSluices).toEqual([]);
    expect(second.saves.backups()).toEqual([backup]);
  });

  it("beginnt sonst neu und bietet keine Sicherung von früher an", async () => {
    const own = browser();
    const first = await openTestWorld(own, null);
    first.walk(20);
    await first.pullLever();
    expect(first.saves.backups()).toHaveLength(1);
    await settle();

    const second = await openTestWorld(own, null);
    expect(second.saves.initial).toBeUndefined();
    expect(second.saves.backups()).toEqual([]);
    await second.pullLever();
    expect(second.saves.backups()).toHaveLength(1);
  });

  it("lässt sich auch spielen, wenn die Datenbank nicht will", async () => {
    const own = browser();
    own.state.isDatabaseBroken = true;
    for (const resumed of [null, 1] as const) expect((await openTestWorld(own, resumed)).saves.initial).toBeUndefined();
  });
});
