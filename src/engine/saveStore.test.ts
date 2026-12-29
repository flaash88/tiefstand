import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSaveStore, type SaveHead } from "./saveStore";

const head = (savedAt: string): SaveHead => ({ savedAt, openedSluices: 0, day: 1, playSeconds: 3 });
const data = (text: string) => new TextEncoder().encode(text).buffer;
const textOf = (buffer: ArrayBuffer | null | undefined) => buffer && new TextDecoder().decode(buffer);

describe("Datenbank der Spielstände", () => {
  afterEach(() => vi.useRealTimers());

  it("ersetzt nur den Stand, den der Aufrufer kennt", async () => {
    const store = createSaveStore(() => new IDBFactory());
    expect(await store.putGame(1, { head: head("a"), data: data("eins") }, null)).toBeNull();
    expect(await store.putGame(1, { head: head("b"), data: data("zwei") }, "a")).toBeNull();
    // Ein zweiter Reiter hat genau diesen Stand schon von der schnellen Kopie übernommen.
    expect(await store.putGame(1, { head: head("b"), data: data("zwei") }, "a")).toBeNull();
    expect(await store.putGame(1, { head: head("c"), data: data("fremd") }, "a")).toEqual({ savedAt: "b", head: head("b") });
    const game = await store.game(1);
    expect([game?.head.savedAt, textOf(game?.data)]).toEqual(["b", "zwei"]);
    expect(await store.game(2)).toBeNull();
  });

  it("merkt sich, dass ein Platz geleert wurde, und nimmt dort nur an, wer das weiß", async () => {
    const store = createSaveStore(() => new IDBFactory());
    for (const empty of [store.clearGame, store.remove]) {
      const base = (await store.version(1))?.savedAt ?? null;
      expect(await store.putGame(1, { head: head("a"), data: data("alt") }, base)).toBeNull();
      await empty(1, "leer");
      expect(await store.game(1)).toBeNull();
      expect(await store.putGame(1, { head: head("b"), data: data("zurück") }, "a")).toEqual({ savedAt: "leer", head: null });
      expect(await store.putGame(1, { head: head("c"), data: data("neu") }, "leer")).toBeNull();
    }
  });

  it("legt dieselbe Sicherung nur einmal an, zwei verschiedene vom selben Zeitpunkt aber beide", async () => {
    const store = createSaveStore(() => new IDBFactory());
    const add = (text: string) => store.addBackup(1, { savedAt: "a", day: 1, stage: 1 }, data(text)).then(({ backup }) => backup);
    const [one, two] = [await add("eins"), await add("zwei")];
    expect(await add("eins")).toEqual(one);
    expect((await store.backups(1)).map(({ id }) => id)).toEqual([one?.id, two?.id]);
  });

  it("leert keinen Platz, auf dem inzwischen etwas Neueres liegt", async () => {
    const store = createSaveStore(() => new IDBFactory());
    await store.putGame(1, { head: head("b"), data: data("neu") }, null);
    await store.clearGame(1, "a");
    expect(textOf((await store.game(1))?.data)).toBe("neu");
  });

  it("wartet nur einmal auf eine Datenbank, die nicht antwortet", async () => {
    vi.useFakeTimers();
    const openSilently = vi.fn<() => EventTarget>(() => new EventTarget());
    const store = createSaveStore(() => ({ open: openSilently }) as unknown as IDBFactory);
    const answer = vi.fn<(error: unknown) => void>();
    store.version(1).catch(answer);
    await vi.advanceTimersByTimeAsync(4000);
    expect(answer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(answer).toHaveBeenCalledOnce();
    await expect(store.game(1)).rejects.toThrow("antwortet nicht");
    expect(openSilently).toHaveBeenCalledOnce();
  });

  it("versucht es nach einem Fehler beim Öffnen wieder", async () => {
    const real = new IDBFactory();
    let isDenied = true;
    const store = createSaveStore(() => {
      if (isDenied) throw new Error("verboten");
      return real;
    });
    await expect(store.version(1)).rejects.toThrow("verboten");
    isDenied = false;
    expect(await store.version(1)).toBeNull();
  });

  it("öffnet neu, wenn eine andere Fassung des Spiels die Datenbank umbauen will", async () => {
    const real = new IDBFactory();
    const store = createSaveStore(() => real);
    await store.putGame(1, { head: head("a"), data: data("eins") }, null);
    // Bliebe die Verbindung offen, käme das Löschen nie durch.
    await new Promise((resolve, reject) => {
      const request = real.deleteDatabase("tiefstand");
      request.addEventListener("success", resolve);
      request.addEventListener("error", reject);
    });
    expect(await store.version(1)).toBeNull();
    expect(await store.putGame(1, { head: head("b"), data: data("neu") }, "a")).toBeNull();
  });
});
