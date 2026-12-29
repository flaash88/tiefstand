import { STEP_SECONDS, type GameContent, type GameState } from "../contracts";
import type { SaveBackup, SaveControls, SaveSlot, SaveSlotId, SaveSlots, SaveSummary } from "../contracts/modules";
import { readSave, writeSave } from "../core/saves";
import type { GameSession } from "../core/soloSession";
import { pack, unpack } from "./packing";
import type { SaveHead, SaveStore, SlotVersion } from "./saveStore";

export const SLOT_IDS: readonly SaveSlotId[] = [1, 2, 3];

/**
 * Hier liegt der laufende Stand noch einmal, ungepackt. Nur `localStorage` schreibt sofort, auch wenn der Reiter gerade zugeht.
 * Platz 1 behält den Eintrag aus der Zeit, als es nur einen Stand gab.
 */
const COPY_KEYS: Readonly<Record<SaveSlotId, string>> = { 1: "tiefstand.spielstand", 2: "tiefstand.spielstand.2", 3: "tiefstand.spielstand.3" };
/** Vor den drei Plätzen lagen die Sicherungen hier, dahinter die laufende Nummer. */
const OLD_BACKUP_KEY = "tiefstand.sicherung.";
/** Hierhin kommt ein Stand, der sich nicht laden ließ, falls ihn die Datenbank nicht nimmt. */
const UNREADABLE_KEY = "tiefstand.unlesbar";
/**
 * Steht statt eines Stands da, dahinter der Zeitpunkt. Andere Reiter sehen daran, dass der Platz mit Absicht leer ist. Fehlt der
 * Eintrag ganz, hat ihn der Browser verloren oder ein anderer Reiter aufgeräumt, und das laufende Spiel geht weiter.
 */
const STARTED_OVER = "neu ";
const REMOVED = "leer ";
/** Weit über jedem echten Spielstand. Ein versehentlich gewähltes Video soll den Browser nicht lahmlegen. */
const MAX_FILE_BYTES = 10_000_000;

export type SaveStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

interface Options {
  readonly content: GameContent;
  /** Als Funktion, weil manche Browser schon den Zugriff auf `localStorage` verweigern. */
  readonly storage: () => SaveStorage;
  readonly store: SaveStore;
  readonly now: () => Date;
  /** Lädt die Seite neu. Danach geht es auf `slot` gleich weiter, bei `null` steht wieder der Startbildschirm da. */
  readonly reload: (slot: SaveSlotId | null) => void;
  /** Ein Platz ist gewählt, das Spiel kann beginnen. Kommt höchstens einmal. */
  readonly begin: (saves: Saves) => void;
}

/** Der gewählte Platz im laufenden Spiel. */
export interface Saves extends Required<SaveControls> {
  /** Der Stand vom letzten Mal, falls es einen gibt. */
  readonly initial: GameState | undefined;
  attach(session: GameSession): void;
  /** Speichert, wenn sich seit dem letzten Mal etwas getan hat. */
  save(): void;
  /** Legt die Sicherung an, ohne die keine Schleuse öffnet. */
  secure(before: GameState): Promise<boolean>;
  /** Wurde inzwischen in einem anderen Reiter gespielt oder neu angefangen, wird das übernommen. Meldet, ob das nötig war. */
  catchUp(): boolean;
  storePicture(picture: Blob): Promise<void>;
}

/** Ein Platz in dem Moment, in dem das Spiel auf ihm beginnt. */
interface Place {
  readonly slot: SaveSlotId;
  readonly initial: GameState | undefined;
  /** Ein unlesbarer Stand, für dessen Kopie noch kein Platz war. */
  readonly unsecured: string | null;
  /** `savedAt` der letzten Fassung in der Datenbank. */
  readonly base: string | null;
  readonly backups: readonly SaveBackup[];
}

/** Der zuletzt gespielte Platz. */
export function latestSlot(slots: readonly SaveSlot[]): SaveSlotId | null {
  const used = slots.flatMap(({ id, summary }) => (summary ? [{ id, savedAt: summary.savedAt }] : []));
  return used.toSorted(newestFirst)[0]?.id ?? null;
}

/** Zeitpunkte als ISO-8601-Text lassen sich wie Wörter vergleichen. */
const newestFirst = (a: { readonly savedAt: string }, b: { readonly savedAt: string }) =>
  Number(a.savedAt < b.savedAt) - Number(a.savedAt > b.savedAt);

/** Was im `localStorage` für einen Platz steht. `savedAt` ist leer, wenn es sich nicht lesen lässt. */
interface Copy {
  readonly text: string;
  readonly savedAt: string;
  readonly isGame: boolean;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const countOr = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/** Das Wichtigste aus einem Stand, auch wenn der Rest beschädigt ist oder aus einer neueren Fassung stammt. */
function headOf(text: string): SaveHead {
  const save = parsed(text) as { savedAt?: unknown; state?: Partial<GameState> } | null;
  const { progress, clock, tick } = save?.state ?? {};
  return {
    savedAt: typeof save?.savedAt === "string" ? save.savedAt : "",
    openedSluices: countOr(progress?.openedSluices?.length, 0),
    day: countOr(clock?.day, 1),
    playSeconds: countOr(tick, 0) * STEP_SECONDS,
  };
}

const backupHeadOf = ({ savedAt, day, openedSluices }: SaveHead): Omit<SaveBackup, "id"> => ({ savedAt, day, stage: openedSluices + 1 });

const numberOf = (key: string) => Number(key.slice(OLD_BACKUP_KEY.length));

/** Führt `next` das Spiel aus `before` weiter? Sonst ist es ein anderes, und `before` darf nicht spurlos verschwinden. */
function continues(before: string, next: string): boolean {
  const [a, b] = [before, next].map((text) => (parsed(text) as { state?: Partial<GameState> } | null)?.state);
  return a !== undefined && b !== undefined && a.seed === b.seed && (a.tick ?? 0) <= (b.tick ?? 0);
}

/** Fragt die Datenbank. Antwortet sie nicht, zählt, was im `localStorage` liegt. */
async function ask<T>(question: Promise<T>, otherwise: T): Promise<T> {
  try {
    return await question;
  } catch (error) {
    console.warn("Die Datenbank der Spielstände antwortet nicht.", error);
    return otherwise;
  }
}

/** Hält die drei Spielstände im Browser, jeden mit seinen Sicherungen. */
export function createSaves(options: Options): SaveSlots {
  const { storage, store, begin, reload, content, now } = options;

  function read(key: string): string | null {
    try {
      return storage().getItem(key);
    } catch (error) {
      console.warn("Kein Zugriff auf gespeicherte Spielstände.", error);
      return null;
    }
  }

  function write(key: string, text: string): boolean {
    try {
      storage().setItem(key, text);
      return true;
    } catch (error) {
      console.warn("Der Spielstand ließ sich nicht speichern.", error);
      return false;
    }
  }

  function forget(key: string): void {
    try {
      storage().removeItem(key);
    } catch {}
  }

  function copyOf(slot: SaveSlotId): Copy | null {
    const text = read(COPY_KEYS[slot]);
    if (text === null) return null;
    const marker = [STARTED_OVER, REMOVED].find((known) => text.startsWith(known));
    if (marker !== undefined) return { text, savedAt: text.slice(marker.length), isGame: false };
    // Leer: So hat eine frühere Fassung „Neu anfangen“ vermerkt.
    return { text, savedAt: headOf(text).savedAt, isGame: text !== "" };
  }

  /** Jeder Stand ist jünger als der, den er ablöst, auch wenn jemand die Uhr zurückstellt. */
  function stampAfter(...earlier: readonly (string | undefined)[]): string {
    const last = Math.max(0, ...earlier.map((savedAt) => Date.parse(savedAt ?? "")).filter(Number.isFinite));
    return new Date(Math.max(now().getTime(), last + 1)).toISOString();
  }

  async function setAside(slot: SaveSlotId, text: string): Promise<boolean> {
    try {
      await store.setAside(slot, await pack(text));
      return true;
    } catch {
      return write(UNREADABLE_KEY, text);
    }
  }

  /**
   * Bringt die Datenbank auf den Stand der Kopie. Das ist nötig, wenn der Reiter zuging, bevor sie fertig war, und einmal beim
   * Umzug aus der Zeit vor den drei Plätzen.
   */
  async function settle(slot: SaveSlotId): Promise<void> {
    const copy = copyOf(slot);
    if (!copy) return;
    const version = await store.version(slot);
    if (version && version.savedAt >= copy.savedAt) return;
    if (!copy.isGame) {
      if (version?.head) await store.clearGame(slot, copy.savedAt);
      return;
    }
    const before = await store.game(slot);
    if (before) {
      const text = await unpack(before.data).catch(() => "");
      if (!continues(text, copy.text)) await store.setAside(slot, before.data);
    }
    await store.putGame(slot, { head: headOf(copy.text), data: await pack(copy.text) }, version?.savedAt ?? null);
  }

  /** Die Sicherungen von früher gehören zu Platz 1. Erst wenn eine in der Datenbank liegt, verschwindet das Original. */
  async function moveOldBackups(): Promise<void> {
    const keys: string[] = [];
    try {
      const old = storage();
      for (let i = 0; i < old.length; i++) keys.push(old.key(i) ?? "");
    } catch {
      return;
    }
    const old = keys.filter((key) => key.startsWith(OLD_BACKUP_KEY)).toSorted((a, b) => numberOf(a) - numberOf(b));
    for (const key of old) {
      const text = read(key) ?? "";
      // Was sich nicht lesen lässt, bleibt liegen.
      if ("problem" in readSave(text, content)) continue;
      await store.addBackup(1, backupHeadOf(headOf(text)), await pack(text));
      forget(key);
    }
  }

  const settled = ask(
    (async () => {
      for (const slot of SLOT_IDS) await settle(slot);
      await moveOldBackups();
    })(),
    undefined,
  );

  let choosing: Promise<unknown> = settled;
  let hasBegun = false;

  async function list(): Promise<SaveSlot[]> {
    await settled;
    return Promise.all(
      SLOT_IDS.map(async (id): Promise<SaveSlot> => {
        const [version, picture] = await Promise.all([ask(store.version(id), null), ask(store.picture(id), null)]);
        const copy = copyOf(id);
        const isAhead = copy !== null && (!version || copy.savedAt > version.savedAt);
        const copied = copy?.isGame ? headOf(copy.text) : null;
        const head = isAhead ? copied : version?.head;
        return { id, summary: head ? ({ ...head, picture } satisfies SaveSummary) : null };
      }),
    );
  }

  /** Was auf dem Platz liegt, das Neueste zuerst. Meist zweimal dasselbe. */
  async function textsOf(slot: SaveSlotId): Promise<string[]> {
    const [stored, version] = await Promise.all([ask(store.game(slot), null), ask(store.version(slot), null)]);
    const copy = copyOf(slot);
    if (version && !version.head && version.savedAt >= (copy?.savedAt ?? "")) return [];
    if (copy && !copy.isGame && copy.savedAt > (stored?.head.savedAt ?? "")) return [];
    const texts = stored ? [{ savedAt: stored.head.savedAt, text: await unpack(stored.data).catch(() => "") }] : [];
    if (copy?.isGame) texts.push(copy);
    return texts.toSorted(newestFirst).map(({ text }) => text);
  }

  /** Leert den Platz. Die Sicherungen bleiben. */
  async function vacate(slot: SaveSlotId): Promise<void> {
    const version = await ask(store.version(slot), null);
    const emptiedAt = stampAfter(version?.savedAt, copyOf(slot)?.savedAt);
    write(COPY_KEYS[slot], STARTED_OVER + emptiedAt);
    await ask(store.clearGame(slot, emptiedAt), undefined);
  }

  async function start(slot: SaveSlotId, initial: GameState | undefined, unsecured: string | null): Promise<void> {
    const [version, backups] = await Promise.all([ask(store.version(slot), null), ask(store.backups(slot), [])]);
    // Nur der Platz, auf dem gespielt wird, braucht die schnelle Kopie. Die anderen liegen sicher in der Datenbank.
    for (const other of SLOT_IDS) {
      if (other === slot) continue;
      const [copy, stored] = [copyOf(other), await ask(store.version(other), null)];
      if (copy?.isGame && stored && stored.savedAt >= copy.savedAt) forget(COPY_KEYS[other]);
    }
    hasBegun = true;
    begin(createGame({ slot, initial, unsecured, base: version?.savedAt ?? null, backups }));
  }

  /** Eines nach dem anderen. Ein zweiter Klick, während der erste noch lädt, startet kein zweites Spiel. */
  function choose<T>(work: () => Promise<T>, begun: T): Promise<T> {
    const chosen = choosing.catch(() => {}).then(() => (hasBegun ? begun : work()));
    choosing = chosen;
    return chosen;
  }

  function createGame({ slot, initial, unsecured: unread, base: known, backups: found }: Place): Saves {
    const key = COPY_KEYS[slot];
    let session: GameSession | undefined;
    /** Was dieser Reiter zuletzt gelesen oder geschrieben hat. Steht dort etwas anderes, war es ein anderer Reiter. */
    let copy = read(key);
    /** Zeitpunkt der letzten Fassung in der Datenbank, die dieser Reiter kennt. */
    let base = known;
    let last = [copyOf(slot)?.savedAt ?? "", base ?? ""].toSorted().at(-1) ?? "";
    let unsecured = unread;
    let backups = [...found];
    let hasFailed = false;
    let savedState = initial;
    /** Gleich wird neu geladen. Ab da darf der alte Stand den neuen nicht mehr überschreiben. */
    let isLeaving = false;
    /**
     * Die Datenbank bekommt eines nach dem anderen, sonst hielte sich dieser Reiter selbst für einen fremden. Sicherungen und
     * Bilder warten in der Schlange, beim Stand ersetzt ein neuerer den wartenden.
     */
    const queue: (() => Promise<void>)[] = [];
    let next: (() => Promise<void>) | null = null;
    let writing: Promise<void> | null = null;

    function running(): GameSession {
      if (!session) throw new Error("Es läuft noch kein Spiel");
      return session;
    }

    function stamp(): string {
      last = stampAfter(last);
      return last;
    }

    function restart(to: SaveSlotId | null = slot): void {
      isLeaving = true;
      reload(to);
    }

    function succeeded(state: GameState, savedAt: string): void {
      savedState = state;
      hasFailed = false;
      running().events.emit({ name: "gameSaved", payload: { savedAt } });
    }

    function failed(): void {
      if (!hasFailed) running().events.emit({ name: "saveFailed", payload: {} });
      hasFailed = true;
    }

    /** Nennt, was ein anderer Reiter hier inzwischen getan hat. Dann ist nichts gespeichert. Wirft, wenn die Datenbank nicht will. */
    async function storeGame(text: string): Promise<SlotVersion | null> {
      const head = headOf(text);
      const instead = await store.putGame(slot, { head, data: await pack(text) }, base);
      if (!instead) base = head.savedAt;
      return instead;
    }

    /** Ein anderer Reiter war hier. Hat er den Platz geleert, darf ihn auch die Kopie `own` von diesem nicht wieder füllen. */
    function giveWay(to: SlotVersion, own: string | null): void {
      if (!to.head && own !== null && read(key) === own) forget(key);
      if (!isLeaving) restart(to.head ? slot : null);
    }

    async function drain(): Promise<void> {
      for (;;) {
        let job = queue.shift();
        if (!job && next) [job, next] = [next, null];
        if (!job) break;
        await job();
      }
      writing = null;
    }

    /** Stellt `work` hinten an. Wirft, wenn `work` wirft. */
    function inTurn<T>(work: () => Promise<T>): Promise<T> {
      const done = new Promise<T>((resolve, reject) => {
        queue.push(() => work().then(resolve, reject));
      });
      writing ??= drain();
      return done;
    }

    function save(): void {
      const { state } = running();
      if (isLeaving || state === savedState) return;
      // Ein unlesbarer Stand bleibt unberührt, bis es eine Kopie von ihm gibt.
      if (unsecured !== null && !write(UNREADABLE_KEY, unsecured)) return failed();
      unsecured = null;
      const savedAt = stamp();
      const text = writeSave(state, savedAt);
      const isCopied = write(key, text);
      if (isCopied) {
        copy = text;
        succeeded(state, savedAt);
      }
      next = async () => {
        try {
          const instead = await storeGame(text);
          if (instead) giveWay(instead, text);
          else if (!isCopied) succeeded(state, savedAt);
        } catch (error) {
          console.warn("Die Datenbank hat den Spielstand nicht genommen.", error);
          if (!isCopied) failed();
        }
      };
      writing ??= drain();
    }

    /** Setzt einen anderen Stand an die Stelle des laufenden Spiels. */
    async function replaceWith(text: string, isSameHarbor: boolean): Promise<Awaited<ReturnType<Saves["importSave"]>>> {
      const result = readSave(text, content);
      if ("problem" in result) return result.problem;
      isLeaving = true;
      next = null;
      await writing;
      const replacement = writeSave(result.state, stamp());
      const isCopied = write(key, replacement);
      const isStored = await ask(storeGame(replacement).then((instead) => !instead), false);
      if (!isCopied && !isStored) {
        isLeaving = false;
        return "notStored";
      }
      if (!isSameHarbor) await ask(store.clearPicture(slot), undefined);
      restart();
      return null;
    }

    return {
      slot,
      initial,
      attach(started) {
        session = started;
        // Ab hier gibt es kein Zurück mehr. Auch wer gleich danach neu lädt, soll das Meer sinken sehen.
        started.events.on("sluiceOpened", save);
      },
      save,
      async secure(before) {
        const text = writeSave(before, stamp());
        try {
          const data = await pack(text);
          const { backup, instead } = await inTurn(() => store.addBackup(slot, backupHeadOf(headOf(text)), data, base));
          if (instead) giveWay(instead, copy);
          else backups = [...backups, backup];
          return !instead;
        } catch (error) {
          console.warn("Die Sicherung ist misslungen. Die Schleuse bleibt zu.", error);
          return false;
        }
      },
      catchUp() {
        if (isLeaving) return true;
        const stored = read(key);
        if (stored === null || stored === copy) return false;
        restart(stored.startsWith(REMOVED) ? null : slot);
        return true;
      },
      async storePicture(picture) {
        // Ist inzwischen ein anderer Reiter dran, gehört das Bild niemandem mehr. Das Umschalten übernimmt das Speichern.
        await ask(inTurn(() => store.putPicture(slot, picture, base)), null);
      },
      exportSave() {
        const savedAt = now().toISOString();
        return new File([writeSave(running().state, savedAt)], `tiefstand-${savedAt.slice(0, 10)}.json`, { type: "application/json" });
      },
      async importSave(file) {
        return file.size > MAX_FILE_BYTES ? "damaged" : replaceWith(await file.text(), false);
      },
      backups: () => backups.toReversed(),
      async loadBackup(id) {
        const data = backups.some((backup) => backup.id === id) ? await ask(store.backup(id), null) : null;
        return data ? replaceWith(await unpack(data).catch(() => ""), true) : "damaged";
      },
      async toStart() {
        save();
        await writing;
        if (hasFailed) return "notStored";
        restart(null);
        return null;
      },
      startOver() {
        isLeaving = true;
        next = null;
        // Klappt beides nicht, ist der Speicher gesperrt, und dort liegt auch nichts.
        if (write(key, STARTED_OVER + stamp())) return restart();
        void Promise.resolve(writing)
          .then(() => ask(store.clearGame(slot, stamp()), undefined))
          .then(() => restart());
      },
    };
  }

  return {
    list,
    play: (slot) =>
      choose(async () => {
        let problem: ReturnType<typeof problemOf> = null;
        for (const text of await textsOf(slot)) {
          const result = readSave(text, content);
          if ("state" in result) {
            await start(slot, result.state, null);
            return null;
          }
          problem ??= result.problem;
          // Eine neuere Fassung hat weitergespielt. Ein älterer Stand soll das nicht verdecken.
          if (problem === "newer") break;
        }
        if (problem === null) await start(slot, undefined, null);
        return problem;
      }, null),
    playNew: (slot) =>
      choose(async () => {
        const [text] = await textsOf(slot);
        const isLost = text !== undefined && problemOf(text) !== null;
        const isSecured = !isLost || (await setAside(slot, text));
        if (isSecured) await vacate(slot);
        await start(slot, undefined, isSecured ? null : text);
      }, undefined),
    async remove(slot) {
      await settled;
      try {
        const version = await store.version(slot);
        const emptiedAt = stampAfter(version?.savedAt, copyOf(slot)?.savedAt);
        await store.remove(slot, emptiedAt);
        if (!write(COPY_KEYS[slot], REMOVED + emptiedAt)) forget(COPY_KEYS[slot]);
        return true;
      } catch (error) {
        console.warn("Der Spielstand ließ sich nicht löschen.", error);
        return false;
      }
    },
  };

  function problemOf(text: string) {
    const result = readSave(text, content);
    return "problem" in result ? result.problem : null;
  }
}
