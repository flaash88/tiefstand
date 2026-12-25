import type { ObjectId, RadioMessage } from "../contracts";
import { scatter } from "./noise";

/** Etwas, das auf einer Frequenz zu hören ist. */
export interface Station {
  readonly frequency: number;
  readonly text: string;
}

/** So viele Zeichen Rauschen passen in die Zeile. */
const SIGNS = 34;
const STATIC = "░▒~=:·/#   ";
const FLICKER_MS = 90;

/** In diesem Abstand ist nichts mehr zu verstehen, in Kilohertz. */
export const STATION_WIDTH = 28;
const SCRAP_WIDTH = 13;
/** Fetzen werden auch genau auf ihrer Frequenz nicht klarer. */
const SCRAP_CLARITY = 0.6;
/** So nah rutscht der Zeiger von selbst hin. */
export const GRAB = 5;

/** Wer auf dieses Funkgerät sendet, steht in den Funksprüchen selbst. */
export function stationsOf(messages: readonly RadioMessage[], radio: ObjectId): readonly Station[] {
  const stations = new Map<number, Station>();
  for (const { start, lines } of messages) {
    if (start?.on?.on !== "radioTuned" || start.on.radio !== radio || stations.has(start.on.frequency)) continue;
    stations.set(start.on.frequency, { frequency: start.on.frequency, text: lines[0] ?? "" });
  }
  return [...stations.values()];
}

/**
 * Die Frequenz, auf der der Zeiger einrastet, falls eine nah genug ist. `leaving`: Von hier dreht gerade jemand weg, und
 * das soll auch mit kurzen Tipps gelingen. Zeigt die Skala aber schon dieselbe Zahl, gilt sie auch.
 */
export const grab = (frequency: number, spots: readonly number[], leaving: number | null): number | null =>
  spots.find((spot) => Math.abs(spot - frequency) < (spot === leaving ? 0.5 : GRAB + 0.5)) ?? null;

/** Was gerade aus dem Lautsprecher kommt: Rauschen, darin je nach Abstand mehr oder weniger Text. */
export function hear(frequency: number, stations: readonly Station[], scraps: readonly Station[], ms: number): string {
  const line = Array.from({ length: SIGNS }, (_, index) => pick(index, Math.floor(ms / FLICKER_MS)));
  const mix = ({ text }: Station, clarity: number) => {
    const from = Math.floor((SIGNS - text.length) / 2);
    for (const [index, sign] of [...text].entries()) {
      // Langsamer als das Rauschen, sonst ließe sich nichts lesen.
      if (scatter(index + 1, Math.floor(ms / (FLICKER_MS * 5))) < clarity && from + index in line) line[from + index] = sign;
    }
  };
  for (const scrap of scraps) mix(scrap, SCRAP_CLARITY * closeness(scrap, frequency, SCRAP_WIDTH));
  for (const station of stations) mix(station, closeness(station, frequency, STATION_WIDTH));
  return line.join("");
}

/** Wie stark es dort rauscht, 0 bis 1. Je näher ein Sender, desto klarer. */
export const noiseAt = (frequency: number, stations: readonly Station[]): number =>
  1 - Math.max(0, ...stations.map((station) => closeness(station, frequency, STATION_WIDTH)));

const pick = (index: number, moment: number) => STATIC[Math.floor(scatter(index + 1, moment + 1) * STATIC.length)] ?? " ";

const closeness = (spot: Station, frequency: number, width: number) => Math.max(0, 1 - Math.abs(spot.frequency - frequency) / width);
