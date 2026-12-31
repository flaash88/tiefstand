import type { SoundChannel } from "../contracts/modules";

/** Stimmen haben schon einen eigenen Kanal. Ihr Regler kommt mit der ersten Aufnahme, bis dahin steht er auf voll. */
export type Channel = SoundChannel | "voice";

const STORAGE_KEY = "tiefstand.ton";
const DEFAULTS: Readonly<Record<Channel, number>> = { all: 0.7, world: 1, radio: 1, music: 0.8, voice: 1 };
export const CHANNELS = Object.keys(DEFAULTS) as readonly Channel[];

/** Lautstärken dieses Geräts, 0 bis 1. Ohne Speicher (privates Fenster) gelten sie eben nur bis zum Neuladen. */
export interface Volumes {
  read(channel: Channel): number;
  write(channel: Channel, volume: number): void;
  /** Der Schalter neben dem Regler der Musik. Der Regler behält dabei seine Stellung. */
  isMusicOn(): boolean;
  switchMusic(isOn: boolean): void;
  /** So laut kommt der Kanal am Ende heraus, samt Schalter. */
  loudnessOf(channel: Channel): number;
}

const isVolume = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

/** Als Funktion, weil manche Browser schon den Zugriff auf `localStorage` verweigern. */
export function createVolumes(storage: () => Pick<Storage, "getItem" | "setItem">): Volumes {
  const current = { ...DEFAULTS };
  let isMusicOn = true;
  const keep = () => {
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify({ ...current, isMusicOn }));
    } catch {}
  };
  try {
    const stored: unknown = JSON.parse(storage().getItem(STORAGE_KEY) ?? "null");
    for (const channel of CHANNELS) {
      const volume = (stored as Partial<Record<Channel, unknown>> | null)?.[channel];
      if (isVolume(volume)) current[channel] = volume;
    }
    isMusicOn = (stored as { readonly isMusicOn?: unknown } | null)?.isMusicOn !== false;
  } catch {}
  return {
    read: (channel) => current[channel],
    write(channel, volume) {
      current[channel] = Math.min(1, Math.max(0, volume));
      // Wer am Regler der Musik dreht, will sie hören.
      if (channel === "music" && current.music > 0) isMusicOn = true;
      keep();
    },
    isMusicOn: () => isMusicOn,
    switchMusic(isOn) {
      isMusicOn = isOn;
      keep();
    },
    loudnessOf: (channel) => (channel === "music" && !isMusicOn ? 0 : loudnessOf(current[channel])),
  };
}

/** Das Ohr hört in Verhältnissen: Quadriert ist die Mitte des Reglers auch ungefähr halb so laut. */
const loudnessOf = (volume: number) => volume * volume;
