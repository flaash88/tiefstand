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
    expect(await store.putGame(1, { head: head("a"), data: data("eins") }, null)).toBe(true);
    expect(await store.putGame(1, { head: head("b"), data: data("zwei") }, "a")).toBe(true);
    // Ein zweiter Reiter hat genau diesen Stand schon von der schnellen Kopie übernommen.
    expect(await store.putGame(1, { head: head("b"), data: data("zwei") }, "a")).toBe(true);
    expect(await store.putGame(1, { head: head("c"), data: data("fremd") }, "a")).toBe(false);
    const game = await store.game(1);
    expect([game?.head.savedAt, textOf(game?.data)]).toEqual(["b", "zwei"]);
    expect(await store.game(2)).toBeNull();
  });

  it("wartet nur einmal auf eine Datenbank, die nicht antwortet", async () => {
    vi.useFakeTimers();
    const openSilently = vi.fn<() => EventTarget>(() => new EventTarget());
    const store = createSaveStore(() => ({ open: openSilently }) as unknown as IDBFactory);
    const answer = vi.fn<(error: unknown) => void>();
    store.head(1).catch(answer);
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
    await expect(store.head(1)).rejects.toThrow("verboten");
    isDenied = false;
    expect(await store.head(1)).toBeNull();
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
    expect(await store.head(1)).toBeNull();
    expect(await store.putGame(1, { head: head("b"), data: data("neu") }, "a")).toBe(true);
  });
});
