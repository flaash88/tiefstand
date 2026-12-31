/** Rechenschritte pro Sekunde. Browser, Server und Tests rechnen alle in genau diesen Schritten. */
export const TICKS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / TICKS_PER_SECOND;

export const MINUTES_PER_DAY = 24 * 60;

/** Bis zum Morgen oder bis kurz vor 19 Uhr. */
export type SleepUntil = "morning" | "evening";

/** Uhrzeit in der Spielwelt. Sie läuft nur mit der Simulation, nie mit der Uhr des Geräts. */
export interface ClockState {
  /** Erster Tag ist 1. */
  readonly day: number;
  /** Minuten seit Mitternacht, 0 bis unter 1440, mit Nachkommastellen. 19 Uhr ist 1140. */
  readonly minuteOfDay: number;
}
