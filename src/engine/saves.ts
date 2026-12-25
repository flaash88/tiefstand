import type { GameContent, GameState } from "../contracts";
import type { SaveControls } from "../contracts/modules";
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

export interface Saves extends SaveControls {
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
  let known = read();
  /** Ein unlesbarer Stand, für dessen Kopie noch kein Platz war. Bis dahin bleibt das Original unberührt. */
  let unsecured: string | null = null;
  let hasFailed = false;
  let savedState = restore(known);
  const initial = savedState;
  /** Gleich wird neu geladen. Ab da darf der alte Stand den neuen nicht mehr überschreiben. */
  let isLeaving = false;

  function read(): string | null {
    try {
      return storage().getItem(KEY);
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

  function running(): GameSession {
    if (!session) throw new Error("Es läuft noch kein Spiel");
    return session;
  }

  function restart(): void {
    isLeaving = true;
    reload();
  }

  return {
    initial,
    attach(next) {
      session = next;
    },
    save() {
      const { state, events } = running();
      if (isLeaving || state === savedState) return;
      const savedAt = now().toISOString();
      const text = writeSave(state, savedAt);
      if (!secure() || !write(KEY, text)) {
        if (!hasFailed) events.emit({ name: "saveFailed", payload: {} });
        hasFailed = true;
        return;
      }
      hasFailed = false;
      known = text;
      savedState = state;
      events.emit({ name: "gameSaved", payload: { savedAt } });
    },
    catchUp() {
      if (isLeaving) return true;
      const stored = read();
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
      const result = readSave(await file.text(), content);
      if ("problem" in result) return result.problem;
      if (!write(KEY, writeSave(result.state, now().toISOString()))) return "notStored";
      restart();
      return null;
    },
    startOver() {
      // Klappt das nicht, ist der Speicher gesperrt, und dort liegt auch nichts.
      write(KEY, STARTED_OVER);
      restart();
    },
  };
}
