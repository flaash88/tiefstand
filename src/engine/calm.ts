const STORAGE_KEY = "tiefstand.ruhig";

export interface Calm {
  /** Ohne Wackeln und Blitze. */
  readonly isCalm: boolean;
  /** Merkt sich das Gerät. */
  setCalm(next: boolean): void;
}

/** Solange niemand selbst gewählt hat, gilt die Einstellung des Betriebssystems. Ohne Speicher (privates Fenster) gilt die Wahl bis zum Neuladen. */
export function createCalm(storage: () => Pick<Storage, "getItem" | "setItem">, system: Pick<MediaQueryList, "matches">): Calm {
  let chosen: boolean | null = null;
  try {
    const saved = storage().getItem(STORAGE_KEY);
    if (saved !== null) chosen = saved === "an";
  } catch {}
  return {
    get isCalm() {
      return chosen ?? system.matches;
    },
    setCalm(next) {
      chosen = next;
      try {
        storage().setItem(STORAGE_KEY, next ? "an" : "aus");
      } catch {}
    },
  };
}
