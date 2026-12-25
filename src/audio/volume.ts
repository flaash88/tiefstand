const STORAGE_KEY = "tiefstand.lautstaerke";
const DEFAULT = 0.7;

/** Lautstärke dieses Geräts, 0 bis 1. Ohne Speicher (privates Fenster) gilt sie eben nur bis zum Neuladen. */
export interface VolumeSetting {
  read(): number;
  write(volume: number): void;
}

export const clampVolume = (volume: number) => (Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT);

/** Als Funktion, weil manche Browser schon den Zugriff auf `localStorage` verweigern. */
export function createVolumeSetting(storage: () => Pick<Storage, "getItem" | "setItem">): VolumeSetting {
  let current = DEFAULT;
  try {
    const stored = storage().getItem(STORAGE_KEY);
    if (stored !== null && stored !== "") current = clampVolume(Number(stored));
  } catch {}
  return {
    read: () => current,
    write(volume) {
      current = clampVolume(volume);
      try {
        storage().setItem(STORAGE_KEY, String(current));
      } catch {}
    },
  };
}

/** Das Ohr hört in Verhältnissen: Quadriert ist die Mitte des Reglers auch ungefähr halb so laut. */
export const loudnessOf = (volume: number) => volume * volume;
