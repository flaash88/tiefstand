import * as Phaser from "phaser";
import type { ArtProvider, InputSource } from "../contracts";
import type { IsSoaked, LocateWorld, ScreenRect } from "../contracts/modules";
import type { GameSession } from "../core/soloSession";
import type { Painter } from "./landscape/painter";
import { viewOf } from "./view";
import { momentOf, WorldScene } from "./WorldScene";

export interface EngineOptions {
  readonly session: GameSession;
  readonly input: InputSource;
  /** Was ein offenes Fenster der Oberfläche von der Welt verdeckt. */
  readonly covered: () => ScreenRect | null;
  readonly art: ArtProvider;
  /** Fehlt, wenn die Grafik nur einzelne Kacheln kennt. */
  readonly painter: Painter | null;
  /** Einmal je gezeichnetem Bild, Zeit in Millisekunden. */
  readonly frameDrawn: (now: number) => void;
  /** Ohne Wackeln und Blitze. Wird bei jedem Bild gefragt. */
  readonly isCalm: () => boolean;
  /** Einmal, sobald das erste Bild der Welt gezeichnet wird. */
  readonly worldShown: () => void;
}

export interface Engine {
  readonly locate: LocateWorld;
  readonly isSoaked: IsSoaked;
  /** Kleines Bild vom Hafen. `null`, wenn er gerade nicht ganz zu sehen ist. */
  takePicture(): Promise<Blob | null>;
}

export function startEngine(parent: HTMLElement, { session, input, covered, art, painter, frameDrawn, isCalm, worldShown }: EngineOptions): Engine {
  const currentView = () => viewOf(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);
  const { width, height, cssPixel } = currentView();
  const scene = new WorldScene(session, input, covered, art, currentView, painter, frameDrawn, isCalm, worldShown);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    banner: false,
    // Damit fängt alles an, bis die Welt gemalt ist.
    backgroundColor: art.atmosphere(momentOf(session)).water,
    scale: { mode: Phaser.Scale.NONE, width, height, zoom: cssPixel },
    // Eingaben und Klang laufen über src/ui und src/audio, nicht über Phaser.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    scene,
  });

  const fit = () => {
    const view = currentView();
    game.scale.zoom = view.cssPixel;
    game.scale.resize(view.width, view.height);
    // `resize` vergisst die Größe auf dem Schirm, wenn die Pixeldichte wieder 1 ist.
    game.scale.setZoom(view.cssPixel);
  };
  game.events.once(Phaser.Core.Events.READY, () => {
    new ResizeObserver(fit).observe(parent);
    onDensityChange(fit);
  });
  return { locate: scene.locate, isSoaked: scene.isSoaked, takePicture: () => scene.takePicture() };
}

/** Zieht jemand das Fenster auf einen anderen Bildschirm, ändert sich nur die Pixeldichte, nicht die Fenstergröße. */
function onDensityChange(changed: () => void): void {
  const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  query.addEventListener(
    "change",
    () => {
      changed();
      onDensityChange(changed);
    },
    { once: true },
  );
}
