import type { SaveBackup, SaveSlotId, SaveSummary } from "../contracts/modules";

const NAME = "tiefstand";
const VERSION = 1;
/** Manche Browser antworten nie. Dann läuft das Spiel ohne Datenbank weiter, statt ewig zu warten. */
const PATIENCE_MS = 5000;

/** Kopf eines Stands. Er liegt neben den Daten, damit eine Liste nicht jeden Stand entpacken muss. */
export type SaveHead = Omit<SaveSummary, "picture">;

interface BackupRecord extends Omit<SaveBackup, "id"> {
  readonly slot: SaveSlotId;
}

export interface StoredGame {
  readonly head: SaveHead;
  readonly data: ArrayBuffer;
}

/**
 * Die Datenbank des Browsers. Jede Methode ist ganz oder gar nicht geschehen und wirft, wenn sie misslingt. Alle Daten sind
 * mit `pack` gepackt.
 */
export interface SaveStore {
  head(slot: SaveSlotId): Promise<SaveHead | null>;
  picture(slot: SaveSlotId): Promise<Blob | null>;
  game(slot: SaveSlotId): Promise<StoredGame | null>;
  /**
   * Ersetzt den Stand, aber nur den, den der Aufrufer kennt: `base` ist dessen `savedAt`. Liegt dort ein anderer, war es ein
   * zweiter Reiter. Dann bleibt alles, wie es ist, und die Antwort ist `false`. Liegt dort nichts, passt jede `base`. Liegt
   * genau dieser schon dort, ist auch das recht: Dann hat ihn ein anderer Reiter von der Kopie übernommen.
   */
  putGame(slot: SaveSlotId, game: StoredGame, base: string | null): Promise<boolean>;
  /** Entfernt Stand und Bild. Die Sicherungen bleiben. */
  clearGame(slot: SaveSlotId): Promise<void>;
  putPicture(slot: SaveSlotId, picture: Blob): Promise<void>;
  clearPicture(slot: SaveSlotId): Promise<void>;
  /** Älteste zuerst. */
  backups(slot: SaveSlotId): Promise<readonly SaveBackup[]>;
  backup(id: SaveBackup["id"]): Promise<ArrayBuffer | null>;
  /** Legt immer etwas Neues an. Liegt auf dem Platz schon eine Sicherung mit demselben `savedAt`, ist es dieselbe. */
  addBackup(slot: SaveSlotId, head: Omit<SaveBackup, "id">, data: ArrayBuffer): Promise<SaveBackup>;
  /** Für Stände, die sich nicht laden lassen. Das Spiel liest sie nie wieder, aber vielleicht eine spätere Fassung. */
  setAside(slot: SaveSlotId, data: ArrayBuffer): Promise<void>;
  /** Entfernt alles, was zu diesem Platz gehört. */
  remove(slot: SaveSlotId): Promise<void>;
}

const STORES = ["heads", "games", "pictures", "backupHeads", "backups", "aside"] as const;
type StoreName = (typeof STORES)[number];

function answerOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error ?? new Error("Die Datenbank antwortet nicht")));
  });
}

class Silence extends Error {}

function patiently<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Silence("Die Datenbank antwortet nicht")), PATIENCE_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

function open(factory: IDBFactory, closed: () => void): Promise<IDBDatabase> {
  const request = factory.open(NAME, VERSION);
  request.addEventListener("upgradeneeded", () => {
    const db = request.result;
    for (const name of ["heads", "games", "pictures", "backups"]) db.createObjectStore(name);
    for (const name of ["backupHeads", "aside"]) db.createObjectStore(name, { autoIncrement: true });
  });
  return answerOf(request).then((db) => {
    // Eine neuere Fassung in einem anderen Reiter will umbauen, oder der Browser hat die Verbindung verloren.
    db.addEventListener("versionchange", () => {
      db.close();
      closed();
    });
    db.addEventListener("close", closed);
    return db;
  });
}

/** Kennung und Kopf jeder Sicherung eines Platzes, älteste zuerst. */
async function backupsIn(store: IDBObjectStore, slot: SaveSlotId): Promise<{ key: IDBValidKey; backup: SaveBackup }[]> {
  const [keys, records] = await Promise.all([answerOf(store.getAllKeys()), answerOf(store.getAll() as IDBRequest<BackupRecord[]>)]);
  return records.flatMap(({ slot: owner, ...head }, i) => {
    const key = keys[i];
    return owner === slot && key !== undefined ? [{ key, backup: { id: String(key), ...head } }] : [];
  });
}

/** `factory` als Funktion, weil manche Browser schon den Zugriff auf `indexedDB` verweigern. */
export function createSaveStore(factory: () => IDBFactory): SaveStore {
  let opened: Promise<IDBDatabase> | null = null;

  function database(): Promise<IDBDatabase> {
    const forget = () => {
      opened = null;
    };
    if (!opened) {
      opened = patiently(open(factory(), forget));
      // Wer schweigt, wird nicht noch einmal gefragt, sonst wartet jeder weitere Schritt genauso lang. Ein Fehler kann vergehen.
      opened.catch((error: unknown) => error instanceof Silence || forget());
    }
    return opened;
  }

  /** `work` darf zwischendurch nur auf die Datenbank selbst warten, sonst schließt der Browser den Vorgang. */
  function run<T>(mode: IDBTransactionMode, names: readonly StoreName[], work: (of: (name: StoreName) => IDBObjectStore) => Promise<T>): Promise<T> {
    const attempt = async () => {
      const db = await database();
      // `strict`: fertig heißt auf der Platte, nicht nur im Zwischenspeicher.
      const transaction = db.transaction([...names], mode, { durability: "strict" });
      const done = new Promise<void>((resolve, reject) => {
        const fail = () => reject(transaction.error ?? new Error("Die Datenbank hat abgebrochen"));
        transaction.addEventListener("complete", () => resolve());
        transaction.addEventListener("abort", fail);
        transaction.addEventListener("error", fail);
      });
      const [result] = await Promise.all([work((name) => transaction.objectStore(name)), done]);
      return result;
    };
    return patiently(attempt());
  }

  const read = <T>(name: StoreName, key: IDBValidKey): Promise<T | null> =>
    run("readonly", [name], async (of) => ((await answerOf(of(name).get(key))) as T | undefined) ?? null);
  const change = (names: readonly StoreName[], work: (of: (name: StoreName) => IDBObjectStore) => void) =>
    run("readwrite", names, async (of) => work(of));

  return {
    head: (slot) => read("heads", slot),
    picture: (slot) => read("pictures", slot),
    game: (slot) =>
      run("readonly", ["heads", "games"], async (of) => {
        const [head, data] = await Promise.all([
          answerOf(of("heads").get(slot) as IDBRequest<SaveHead | undefined>),
          answerOf(of("games").get(slot) as IDBRequest<ArrayBuffer | undefined>),
        ]);
        return head && data ? { head, data } : null;
      }),
    putGame: (slot, { head, data }, base) =>
      run("readwrite", ["heads", "games"], async (of) => {
        const there = await answerOf(of("heads").get(slot) as IDBRequest<SaveHead | undefined>);
        if (there && there.savedAt !== base && there.savedAt !== head.savedAt) return false;
        of("heads").put(head, slot);
        of("games").put(data, slot);
        return true;
      }),
    clearGame: (slot) =>
      change(["heads", "games", "pictures"], (of) => {
        for (const name of ["heads", "games", "pictures"] as const) of(name).delete(slot);
      }),
    putPicture: (slot, picture) => change(["pictures"], (of) => void of("pictures").put(picture, slot)),
    clearPicture: (slot) => change(["pictures"], (of) => void of("pictures").delete(slot)),
    backups: (slot) =>
      run("readonly", ["backupHeads"], async (of) => (await backupsIn(of("backupHeads"), slot)).map(({ backup }) => backup)),
    backup: (id) => read("backups", Number(id)),
    addBackup: (slot, head, data) =>
      run("readwrite", ["backupHeads", "backups"], async (of) => {
        const known = (await backupsIn(of("backupHeads"), slot)).find(({ backup }) => backup.savedAt === head.savedAt);
        if (known) return known.backup;
        const key = await answerOf(of("backupHeads").add({ slot, ...head } satisfies BackupRecord));
        of("backups").add(data, key);
        return { id: String(key), ...head };
      }),
    setAside: (slot, data) => change(["aside"], (of) => void of("aside").add({ slot, data })),
    remove: (slot) =>
      run("readwrite", STORES, async (of) => {
        const backups = await backupsIn(of("backupHeads"), slot);
        for (const name of ["heads", "games", "pictures"] as const) of(name).delete(slot);
        for (const { key } of backups) for (const name of ["backupHeads", "backups"] as const) of(name).delete(key);
      }),
  };
}
