import type { PlayerId, Vec2 } from "./world";

/**
 * Alle Eingabearten (Maus, Tastatur, Daumenstick, Tasten) liefern dasselbe Bild.
 * Schalter melden „ist gedrückt“. Ob das ein neuer Druck ist, erkennt die Spiellogik.
 */
export interface InputFrame {
  /** -1 (links) bis 1 (rechts). */
  readonly moveX: number;
  /** -1 (hoch) bis 1 (runter). Zum Klettern, Tauchen und Zielen. */
  readonly moveY: number;
  readonly jump: boolean;
  /** Benutzt die Hand, siehe `FighterState.hand`: Mit Werkzeug baut Halten das Zielfeld ab, mit einer Waffe holt Drücken aus. */
  readonly mine: boolean;
  /** Mit einer Waffe in der Hand benutzt es das Hilfsmittel. Sonst setzt es das gewählte Bauteil auf das Zielfeld. Mit `aim` setzt Halten weitere, sobald der Zielpunkt auf neue freie Felder kommt. */
  readonly build: boolean;
  /** Benutzt das Objekt in Reichweite. */
  readonly interact: boolean;
  /**
   * Ausweichen, in Richtung von `moveX`, sonst nach hinten. Die Oberfläche meldet es für einen eigenen Knopf und für doppeltes
   * Tippen. Fehlt es, gilt false.
   */
  readonly dodge?: boolean;
  /**
   * Freier Zielpunkt in der Welt, in Feldern. Abbauen und Bauen treffen dann genau das Feld darunter oder nichts, und die
   * Figur dreht sich dabei zu ihm. Waffen und Hilfsmittel zielen in seine Richtung. Fehlt er, sucht die Spiellogik das Ziel selbst nach Blickrichtung und `moveY`.
   * Die Oberfläche lässt ihn weg und liefert `InputSource.pointer`.
   */
  readonly aim?: Vec2;
  /**
   * Die Maus selbst hat sich seit dem letzten Rechenschritt bewegt, nicht nur die Kamera. Danach schaut die Figur eine Weile zu `aim`.
   * Die Oberfläche lässt es weg, die Engine erkennt es an `InputSource.pointer`. Fehlt es, gilt false.
   */
  readonly aimMoved?: boolean;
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
  /**
   * Wo der Mauszeiger steht, in CSS-Bildpunkten wie `PointerEvent.clientX` und `clientY`. Die Engine kennt die Kamera und
   * macht daraus `InputFrame.aim`. `null` oder weggelassen: automatisch zielen, etwa bei Berührung oder nur mit Tastatur.
   */
  pointer?(): Vec2 | null;
}
