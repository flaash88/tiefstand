import type { GameContent, GameState } from "../contracts";
import type { SaveBackup, SaveControls } from "../contracts/modules";
import { readSave, writeSave } from "../core/saves";
import type { GameSession } from "../core/soloSession";

const KEY = "tiefstand.spielstand";
/** Hierhin kommt ein Stand, der sich nicht laden ließ. Vielleicht kann ihn eine spätere Fassung noch lesen. */
const UNREADABLE_KEY = "tiefstand.unlesbar";
/**
 * Steht nach „Neu anfangen“ statt eines Stands da. Andere Reiter sehen daran, dass das Absicht war. Fehlt der Eintrag ganz,
 * hat ihn der Browser verloren, und das laufende Spiel soll weitergehen.
 */
const STARTED_OVER = "";
/** Je Schleusenöffnung ein eigener Eintrag, dahinter die laufende Nummer ab 1. Sie werden nur angelegt, nie geändert. */
const BACKUP_KEY = "tiefstand.sicherung.";
/** Weit über jedem echten Spielstand. Ein versehentlich gewähltes Video soll das Handy nicht lahmlegen. */
const MAX_FILE_BYTES = 10_000_000;

export type SaveStorage = Pick<Storage, "getItem" | "setItem">;

interface Options {
  readonly content: GameContent;
  /** Als Funktion, weil manche Browser schon den Zugriff auf `localStorage` verweigern. */
  readonly storage: () => SaveStorage;
  readonly now: () => Date;
  /** Lädt die Seite neu. Danach beginnt alles mit dem gespeicherten Stand, niemand muss im Lauf umschalten. */
  readonly reload: () => void;
}

export interface Saves extends Required<Omit<SaveControls, "slot" | "toStart">> {
  /** Der Stand vom letzten Mal, falls es einen gibt. */
  readonly initial: GameState | undefined;
  attach(session: GameSession): void;
  /** Speichert, wenn sich seit dem letzten Mal etwas getan hat. */
  save(): void;
  /** Wurde inzwischen in einem anderen Reiter gespielt oder neu angefangen, wird das übernommen. Meldet, ob das nötig war. */
  catchUp(): boolean;
}

/** Hält den Spielstand im Speicher des Browsers. */
export function createSaves({ content, storage, now, reload }: Options): Saves {
  let session: GameSession | undefined;
  /** Was dieser Reiter zuletzt gelesen oder geschrieben hat. Steht dort etwas anderes, war es ein anderer Reiter. */
  let known = read(KEY);
  /** Ein unlesbarer Stand, für dessen Kopie noch kein Platz war. Bis dahin bleibt das Original unberührt. */
  let unsecured: string | null = null;
  /** Sicherungen vor dem Öffnen einer Schleuse, für die noch kein Platz war. */
  let waiting: string[] = [];
  let hasFailed = false;
  let savedState = restore(known);
  const initial = savedState;
  /** Gleich wird neu geladen. Ab da darf der alte Stand den neuen nicht mehr überschreiben. */
  let isLeaving = false;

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

  function restore(text: string | null): GameState | undefined {
    if (text === null || text === STARTED_OVER) return undefined;
    const result = readSave(text, content);
    if ("state" in result) return result.state;
    console.warn(`Der gespeicherte Stand ist nicht lesbar (${result.problem}). Er kommt nach "${UNREADABLE_KEY}".`);
    unsecured = text;
    secure();
    return undefined;
  }

  function secure(): boolean {
    if (unsecured !== null && write(UNREADABLE_KEY, unsecured)) unsecured = null;
    return unsecured === null;
  }

  /** Alle Sicherungen, älteste zuerst. */
  function backupTexts(): string[] {
    const texts: string[] = [];
    for (let text = read(BACKUP_KEY + 1); text !== null; text = read(BACKUP_KEY + (texts.length + 1))) texts.push(text);
    return texts;
  }

  function storeBackups(): boolean {
    while (waiting[0] !== undefined && write(BACKUP_KEY + (backupTexts().length + 1), waiting[0])) waiting = waiting.slice(1);
    return waiting.length === 0;
  }

  function store(text: string): boolean {
    if (!write(KEY, text)) return false;
    known = text;
    return true;
  }

  /** Öffnen lässt sich nicht rückgängig machen. Solange die Sicherung fehlt, bleibt darum der Stand davor gespeichert. */
  function holdBack(): void {
    const [before] = waiting;
    if (before !== undefined && before !== known) store(before);
  }

  function running(): GameSession {
    if (!session) throw new Error("Es läuft noch kein Spiel");
    return session;
  }

  /** Speichert, wenn sich seit dem letzten Mal etwas getan hat. */
  function save(): void {
    const { state, events } = running();
    if (isLeaving || (state === savedState && waiting.length === 0)) return;
    const savedAt = now().toISOString();
    const isSecured = secure();
    const hasBackups = storeBackups();
    if (isSecured && !hasBackups) holdBack();
    if (!isSecured || !hasBackups || !store(writeSave(state, savedAt))) {
      if (!hasFailed) events.emit({ name: "saveFailed", payload: {} });
      hasFailed = true;
      return;
    }
    savedState = state;
    hasFailed = false;
    events.emit({ name: "gameSaved", payload: { savedAt } });
  }

  /** Setzt einen anderen Stand an die Stelle des laufenden Spiels. */
  function replaceWith(text: string): Awaited<ReturnType<Saves["loadBackup"]>> {
    const result = readSave(text, content);
    if ("problem" in result) return result.problem;
    if (!write(KEY, writeSave(result.state, now().toISOString()))) return "notStored";
    restart();
    return null;
  }

  function restart(): void {
    isLeaving = true;
    reload();
  }

  return {
    initial,
    attach(next) {
      session = next;
      next.events.on("sluiceOpened", () => {
        waiting.push(writeSave(next.previousState, now().toISOString()));
        save();
      });
    },
    save,
    catchUp() {
      if (isLeaving) return true;
      const stored = read(KEY);
      if (stored === null || stored === known) return false;
      restart();
      return true;
    },
    exportSave() {
      const savedAt = now().toISOString();
      return new File([writeSave(running().state, savedAt)], `tiefstand-${savedAt.slice(0, 10)}.json`, { type: "application/json" });
    },
    async importSave(file) {
      if (file.size > MAX_FILE_BYTES) return "damaged";
      return replaceWith(await file.text());
    },
    backups: () =>
      backupTexts()
        .flatMap((text, i): SaveBackup[] => {
          const result = readSave(text, content);
          if ("problem" in result) return [];
          const { savedAt, state } = result;
          return [{ id: BACKUP_KEY + (i + 1), savedAt, stage: state.progress.openedSluices.length + 1, day: state.clock.day }];
        })
        .toReversed(),
    loadBackup: async (id) => replaceWith((id.startsWith(BACKUP_KEY) && read(id)) || ""),
    startOver() {
      // Klappt das nicht, ist der Speicher gesperrt, und dort liegt auch nichts.
      write(KEY, STARTED_OVER);
      restart();
    },
  };
}
