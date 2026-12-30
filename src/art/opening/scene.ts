import type { PixelImage } from "../../contracts";

/** Ausschnitt in Bildpunkten der Welt. Bei 1920 × 1080 sind es 640 × 360, auf breiten Schirmen bis 864, in der Höhe 300 bis 400. */
export interface View {
  readonly width: number;
  readonly height: number;
}

export interface DrawOptions {
  /** Deckkraft, 0 bis 1. */
  readonly alpha?: number;
  /** Nur dieser Ausschnitt des Bilds, in seinen eigenen Bildpunkten. `x` und `y` beim Malen meinen dann dessen linke obere Ecke. */
  readonly part?: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** Hellt auf, statt zu decken: für Schein und Licht. */
  readonly isLight?: boolean;
  /** Schneidet aus, was schon gemalt ist, statt zu malen. Dahinter kommt zum Vorschein, was unter der Fläche liegt: die echte Welt. */
  readonly isHole?: boolean;
}

/**
 * Worauf eine Szene malt. Alles in Bildpunkten der Welt, die linke obere Ecke des Ausschnitts ist 0, 0. Stellen dürfen krumm
 * sein: Sie werden auf echte Bildschirmpunkte gerundet, so gleitet die Kamera weich, und jeder Bildpunkt bleibt scharf.
 */
export interface Surface {
  draw(image: PixelImage, x: number, y: number, options?: DrawOptions): void;
  rect(x: number, y: number, width: number, height: number, color: number, alpha?: number): void;
  /** Nimmt allem bisher Gemalten Deckkraft: 0 lässt es, 1 löscht es. */
  fade(amount: number): void;
}

/** Eine Einstellung der Eröffnung. Alle Bilder entstehen einmal beim Anlegen, danach werden sie nur noch verschoben. */
export interface Scene {
  /** `seconds`: Zeit seit Beginn der ganzen Eröffnung, wie in docs/entwurf/eroeffnung/README.md. Hängt nur davon ab, nie vom letzten Bild. */
  paint(surface: Surface, seconds: number, view: View): void;
}

/** Der letzte Ruderschlag vor dem Anlegen. Bild und Klang richten sich danach. */
export const LAST_STROKE = 38.6;

/** Ab hier sieht man durch die ersten Löcher die echte Welt. Vorher muss sie fertig sein. */
export const TEARS_AT = 41.3;

/** 0 vor `from`, 1 nach `to`, dazwischen weich. */
export function smooth(from: number, to: number, seconds: number): number {
  const share = Math.min(1, Math.max(0, (seconds - from) / (to - from)));
  return share * share * (3 - 2 * share);
}
