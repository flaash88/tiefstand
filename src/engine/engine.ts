import * as Phaser from "phaser";
import type { ArtProvider, InputSource } from "../contracts";
import type { Game } from "../core/game";
import { WorldScene } from "./WorldScene";

export function startEngine(parent: HTMLElement, game: Game, input: InputSource, art: ArtProvider): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    banner: false,
    scale: { mode: Phaser.Scale.RESIZE },
    // Eingaben und Klang laufen über src/ui und src/audio, nicht über Phaser.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    scene: new WorldScene(game, input, art),
  });
}
