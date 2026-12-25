import * as Phaser from "phaser";
import type { ArtProvider, InputSource } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { WorldScene } from "./WorldScene";

export function startEngine(parent: HTMLElement, session: GameSession, input: InputSource, art: ArtProvider): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    banner: false,
    scale: { mode: Phaser.Scale.RESIZE },
    // Eingaben und Klang laufen über src/ui und src/audio, nicht über Phaser.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    scene: new WorldScene(session, input, art),
  });
}
