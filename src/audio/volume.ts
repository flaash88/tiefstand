import type { SoundChannel } from "../contracts/modules";

const STORAGE_KEY = "tiefstand.ton";
const DEFAULTS: Readonly<Record<SoundChannel, number>> = { all: 0.7, world: 1, radio: 1, music: 0.8 };
export const CHANNELS = Object.keys(DEFAULTS) as readonly SoundChannel[];

/** Lautstärken dieses Geräts, 0 bis 1. Ohne Speicher (privates Fenster) gelten sie eben nur bis zum Neuladen. */
export interface Volumes {
  read(channel: SoundChannel): number;
  write(channel: SoundChannel, volume: number): void;
}

const isVolume = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

/** Als Funktion, weil manche Browser schon den Zugriff auf `localStorage` verweigern. */
export function createVolumes(storage: () => Pick<Storage, "getItem" | "setItem">): Volumes {
  const current = { ...DEFAULTS };
  try {
    const stored: unknown = JSON.parse(storage().getItem(STORAGE_KEY) ?? "null");
    for (const channel of CHANNELS) {
      const volume = (stored as Partial<Record<SoundChannel, unknown>> | null)?.[channel];
      if (isVolume(volume)) current[channel] = volume;
    }
  } catch {}
  return {
    read: (channel) => current[channel],
    write(channel, volume) {
      current[channel] = Math.min(1, Math.max(0, volume));
      try {
        storage().setItem(STORAGE_KEY, JSON.stringify(current));
      } catch {}
    },
  };
}

/** Das Ohr hört in Verhältnissen: Quadriert ist die Mitte des Reglers auch ungefähr halb so laut. */
export const loudnessOf = (volume: number) => volume * volume;
