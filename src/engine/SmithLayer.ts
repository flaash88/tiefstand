import * as Phaser from "phaser";
import { STEP_SECONDS, TILE_SIZE, type ArtProvider, type PixelImage, type PlayerId, type PlayerLook, type PlayerState, type SmithPicture } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { DEPTH } from "./depth";
import { createSmithing, SMITH_EVENTS, stepBack } from "./smithing";
import type { Stage } from "./Stage";
import { LiveTexture } from "./textures";

/** Öfter neu zu malen sähe man nicht. */
const PICTURES_PER_SECOND = 20;

interface Spot {
  readonly offset: number;
  readonly seconds: number;
}
interface Shown {
  readonly figure: LiveTexture;
  readonly lights: LiveTexture;
  readonly light: Phaser.GameObjects.Image;
  /** Dünnt dort den Schleier aus: Glut und Funken bleiben nachts hell. Fehlt ohne Schleier. */
  readonly hole: Phaser.GameObjects.Image | null;
  picture: SmithPicture | null;
  /** Das wievielte Bild seit Beginn der Zeit. Nach einem Schlag gilt es nicht mehr. */
  drawn: number | null;
  /** Zuletzt so weit neben ihrem Platz, in Bildpunkten, und wann das war. */
  last: Spot;
  /** Dort stand sie, als dieses Stück anfing. */
  from: Spot;
}

const NOWHERE: Spot = { offset: 0, seconds: -Infinity };

/** Die Figur an der Esse. Ihre Bilder entstehen beim Zusehen, denn jeder Schlag kommt anders. */
export class SmithLayer {
  private readonly smithing: ReturnType<typeof createSmithing>;
  private readonly shown = new Map<PlayerId, Shown>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly art: Pick<ArtProvider, "drawSmithing">,
    private readonly snap: (value: number) => number,
  ) {
    this.smithing = createSmithing(session.content);
    const stops = SMITH_EVENTS.map((name) =>
      session.events.on(name, (payload) => {
        this.smithing.hear(name, payload, session.state.tick * STEP_SECONDS);
        // Ein Schlag soll im selben Bild zu sehen sein.
        const shown = this.shown.get(payload.player);
        if (!shown) return;
        shown.drawn = null;
        // Fängt sie gleich das nächste an, geht sie dafür erst an den Amboss.
        if (name === "workStarted") shown.from = shown.last;
      }),
    );
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => stops.forEach((stop) => stop()));
  }

  /** Stellt die Figur an die Esse. `false`: Sie sieht aus wie sonst. */
  pose(player: PlayerState, sprite: Phaser.GameObjects.Image, look: PlayerLook, seconds: number): boolean {
    const smith = this.art.drawSmithing ? this.smithing.of(player, this.session.state.placed ?? [], seconds, look) : null;
    const known = this.shown.get(player.id);
    if (!smith || !this.art.drawSmithing) {
      if (known) this.hide(known);
      return false;
    }
    const number = Math.floor(seconds * PICTURES_PER_SECOND);
    let picture = known?.picture;
    if (!picture || known?.drawn !== number) picture = this.art.drawSmithing(smith.view);
    if (picture.isOver) {
      this.smithing.end(player.id);
      if (known) this.hide(known);
      return false;
    }
    const shown = known ?? this.add(player.id, picture);
    if (shown.picture !== picture) {
      shown.figure.paint(picture.figure);
      shown.lights.paint(picture.lights);
      shown.picture = picture;
    }
    shown.drawn = number;
    shown.last = { offset: smith.station.x * TILE_SIZE + picture.feet - player.position.x * TILE_SIZE, seconds };
    const late = stepBack(shown.from.offset, seconds - shown.from.seconds);
    const [left, floor] = [smith.station.x * TILE_SIZE, (smith.station.y + 1) * TILE_SIZE];
    // Mit Blick nach rechts gemalt, auch wenn die Maus links steht.
    sprite.setFlipX(false).setOrigin(0.5, 1).setPosition(this.snap(left + picture.feet + late), floor).setTexture(shown.figure.key);
    for (const image of [shown.light, shown.hole]) image?.setVisible(true).setPosition(left + picture.lightsLeft, floor);
    return true;
  }

  /** Nach dem letzten Schlag nur noch, solange die Maus ruht. Wer weiterzielt, will etwas Neues. */
  hasHandsFull = ({ id, handiwork, control }: PlayerState): boolean => Boolean(handiwork) || (Boolean(this.shown.get(id)?.picture) && (control.lookSeconds ?? 0) === 0);

  /** Sieht man sie gerade an der Esse, auch noch nach dem letzten Schlag? */
  isSeen = (id: PlayerId): boolean => Boolean(this.shown.get(id)?.picture);

  /** So viele Bildpunkte steht sie gleich nach der Arbeit noch neben ihrem Platz. */
  offsetOf(id: PlayerId, seconds: number): number {
    const last = this.shown.get(id)?.last;
    return last ? stepBack(last.offset, seconds - last.seconds) : 0;
  }

  private hide(shown: Shown): void {
    shown.picture = null;
    shown.light.setVisible(false);
    shown.hole?.setVisible(false);
  }

  private add(id: PlayerId, { figure, lights }: SmithPicture): Shown {
    const textureOf = (name: string, image: PixelImage) => new LiveTexture(this.scene.textures, `smith-${name}-${id}`, image);
    const glow = textureOf("lights", lights);
    const create = () => this.scene.add.image(0, 0, glow.key).setOrigin(0, 1);
    const shown: Shown = {
      figure: textureOf("figure", figure),
      lights: glow,
      light: this.stage.put(create(), DEPTH.figures + 0.1),
      hole: this.stage.hasVeil ? this.stage.openVeil(create()) : null,
      picture: null,
      drawn: null,
      last: NOWHERE,
      from: NOWHERE,
    };
    this.shown.set(id, shown);
    return shown;
  }
}
