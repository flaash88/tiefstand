import type { PlayerId } from "./world";

/**
 * Alle Eingabearten (Daumenstick, Tasten, Tastatur) liefern dasselbe Bild.
 * Schalter melden „ist gedrückt“. Ob das ein neuer Druck ist, erkennt die Spiellogik.
 */
export interface InputFrame {
  /** -1 (links) bis 1 (rechts). */
  readonly moveX: number;
  /** -1 (hoch) bis 1 (runter). Zum Klettern, Tauchen und Zielen. */
  readonly moveY: number;
  readonly jump: boolean;
  /** Halten baut das Zielfeld ab. */
  readonly mine: boolean;
  /** Setzt das gewählte Bauteil auf das Zielfeld. */
  readonly build: boolean;
  /** Benutzt das Objekt in Reichweite. */
  readonly interact: boolean;
}

export const IDLE_INPUT: InputFrame = {
  moveX: 0,
  moveY: 0,
  jump: false,
  mine: false,
  build: false,
  interact: false,
};

/** Eingabe mit Absender. Den trägt ein, wer die Simulation betreibt, nie die Oberfläche. */
export interface PlayerInput {
  readonly player: PlayerId;
  readonly input: InputFrame;
}

/** Liefert die Eingaben des eigenen Spielers. Wird einmal pro gezeichnetem Bild gelesen und darf nichts verändern. */
export interface InputSource {
  read(): InputFrame;
}
