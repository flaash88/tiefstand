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

/** Was zuletzt mit einem Platz geschah. Ohne `head` wurde er geleert, und `savedAt` sagt, wann. */
export interface SlotVersion {
  readonly savedAt: string;
  readonly head: SaveHead | null;
}

/** Bleibt anstelle des Kopfs liegen, damit ein Reiter, in dem das Spiel noch offen ist, es nicht zurückbringt. */
interface Emptied {
  readonly emptiedAt: string;
}

export interface StoredGame {
  readonly head: SaveHead;
  readonly data: ArrayBuffer;
}

/** Das eine oder das andere: angelegt, oder die Fassung, die dagegen sprach. */
export type AddedBackup = { readonly backup: SaveBackup; readonly instead?: never } | { readonly backup?: never; readonly instead: SlotVersion };

/**
 * Die Datenbank des Browsers. Jede Methode ist ganz oder gar nicht geschehen und wirft, wenn sie misslingt. Alle Daten sind
 * mit `pack` gepackt.
 *
 * Wer etwas zu einem laufenden Spiel schreibt, nennt mit `base` das `savedAt` der letzten Fassung, die er kennt. Gilt inzwischen
 * eine andere, hat ein zweiter Reiter gespielt oder den Platz geleert. Dann bleibt alles, wie es ist, und die Antwort ist diese
 * Fassung. War auf dem Platz nie etwas, passt jede `base`.
 */
export interface SaveStore {
  /** `null`, wenn auf dem Platz noch nie etwas lag. */
  version(slot: SaveSlotId): Promise<SlotVersion | null>;
  picture(slot: SaveSlotId): Promise<Blob | null>;
  game(slot: SaveSlotId): Promise<StoredGame | null>;
  /**
   * Ersetzt den Stand. Liegt genau dieser schon dort, ist auch das recht: Dann hat ihn ein anderer Reiter von der Kopie
   * übernommen.
   */
  putGame(slot: SaveSlotId, game: StoredGame, base: string | null): Promise<SlotVersion | null>;
  /** Entfernt Stand und Bild, wenn sie älter sind als `emptiedAt`. Die Sicherungen bleiben. */
  clearGame(slot: SaveSlotId, emptiedAt: string): Promise<void>;
  putPicture(slot: SaveSlotId, picture: Blob, base: string | null): Promise<SlotVersion | null>;
  clearPicture(slot: SaveSlotId): Promise<void>;
  /** Älteste zuerst. */
  backups(slot: SaveSlotId): Promise<readonly SaveBackup[]>;
  backup(id: SaveBackup["id"]): Promise<ArrayBuffer | null>;
  /**
   * Überschreibt nie etwas. Liegt auf dem Platz schon genau diese Sicherung, bleibt es bei der einen. Ohne `base` gehört sie zu
   * keinem laufenden Spiel und darf immer dazu.
   */
  addBackup(slot: SaveSlotId, head: Omit<SaveBackup, "id">, data: ArrayBuffer, base?: string | null): Promise<AddedBackup>;
  /** Für Stände, die sich nicht laden lassen. Das Spiel liest sie nie wieder, aber vielleicht eine spätere Fassung. */
  setAside(slot: SaveSlotId, data: ArrayBuffer): Promise<void>;
  /** Entfernt alles, was zu diesem Platz gehört. */
  remove(slot: SaveSlotId, emptiedAt: string): Promise<void>;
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

function open(factory: IDBFactory, name: string, closed: () => void): Promise<IDBDatabase> {
  const request = factory.open(name, VERSION);
  request.addEventListener("upgradeneeded", () => {
    const db = request.result;
    for (const store of ["heads", "games", "pictures", "backups"]) db.createObjectStore(store);
    for (const store of ["backupHeads", "aside"]) db.createObjectStore(store, { autoIncrement: true });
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

async function versionIn(heads: IDBObjectStore, slot: SaveSlotId): Promise<SlotVersion | null> {
  const found = await answerOf(heads.get(slot) as IDBRequest<SaveHead | Emptied | undefined>);
  if (!found) return null;
  return "emptiedAt" in found ? { savedAt: found.emptiedAt, head: null } : { savedAt: found.savedAt, head: found };
}

async function conflictIn(heads: IDBObjectStore, slot: SaveSlotId, base: string | null): Promise<SlotVersion | null> {
  const there = await versionIn(heads, slot);
  return there && there.savedAt !== base ? there : null;
}

function isSame(a: ArrayBuffer | undefined, b: ArrayBuffer): boolean {
  if (a?.byteLength !== b.byteLength) return false;
  const [left, right] = [new Uint8Array(a), new Uint8Array(b)];
  return left.every((byte, i) => byte === right[i]);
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
export function createSaveStore(factory: () => IDBFactory, title = NAME): SaveStore {
  let opened: Promise<IDBDatabase> | null = null;

  function database(): Promise<IDBDatabase> {
    const forget = () => {
      opened = null;
    };
    if (!opened) {
      opened = patiently(open(factory(), title, forget));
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
    version: (slot) => run("readonly", ["heads"], (of) => versionIn(of("heads"), slot)),
    picture: (slot) => read("pictures", slot),
    game: (slot) =>
      run("readonly", ["heads", "games"], async (of) => {
        const [version, data] = await Promise.all([
          versionIn(of("heads"), slot),
          answerOf(of("games").get(slot) as IDBRequest<ArrayBuffer | undefined>),
        ]);
        return version?.head && data ? { head: version.head, data } : null;
      }),
    putGame: (slot, { head, data }, base) =>
      run("readwrite", ["heads", "games"], async (of) => {
        const instead = await conflictIn(of("heads"), slot, base);
        if (instead && instead.savedAt !== head.savedAt) return instead;
        of("heads").put(head, slot);
        of("games").put(data, slot);
        return null;
      }),
    clearGame: (slot, emptiedAt) =>
      run("readwrite", ["heads", "games", "pictures"], async (of) => {
        const there = await versionIn(of("heads"), slot);
        if (there && there.savedAt >= emptiedAt) return;
        of("heads").put({ emptiedAt } satisfies Emptied, slot);
        for (const name of ["games", "pictures"] as const) of(name).delete(slot);
      }),
    putPicture: (slot, picture, base) =>
      run("readwrite", ["heads", "pictures"], async (of) => {
        const instead = await conflictIn(of("heads"), slot, base);
        if (!instead) of("pictures").put(picture, slot);
        return instead;
      }),
    clearPicture: (slot) => change(["pictures"], (of) => void of("pictures").delete(slot)),
    backups: (slot) =>
      run("readonly", ["backupHeads"], async (of) => (await backupsIn(of("backupHeads"), slot)).map(({ backup }) => backup)),
    backup: (id) => read("backups", Number(id)),
    addBackup: (slot, head, data, base) =>
      run("readwrite", ["heads", "backupHeads", "backups"], async (of) => {
        const instead = base === undefined ? null : await conflictIn(of("heads"), slot, base);
        if (instead) return { instead };
        // Der Zeitpunkt allein genügt nicht: Zwei verschiedene Sicherungen dürfen denselben tragen.
        const alike = (await backupsIn(of("backupHeads"), slot)).filter(({ backup }) => backup.savedAt === head.savedAt);
        for (const known of alike) {
          if (isSame(await answerOf(of("backups").get(known.key) as IDBRequest<ArrayBuffer | undefined>), data)) return { backup: known.backup };
        }
        const key = await answerOf(of("backupHeads").add({ slot, ...head } satisfies BackupRecord));
        of("backups").add(data, key);
        return { backup: { id: String(key), ...head } };
      }),
    setAside: (slot, data) => change(["aside"], (of) => void of("aside").add({ slot, data })),
    remove: (slot, emptiedAt) =>
      run("readwrite", STORES, async (of) => {
        const backups = await backupsIn(of("backupHeads"), slot);
        of("heads").put({ emptiedAt } satisfies Emptied, slot);
        for (const name of ["games", "pictures"] as const) of(name).delete(slot);
        for (const { key } of backups) for (const name of ["backupHeads", "backups"] as const) of(name).delete(key);
      }),
  };
}
