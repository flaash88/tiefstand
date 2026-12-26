import * as Phaser from "phaser";
import {
  STEP_SECONDS,
  TICKS_PER_SECOND,
  TILE_SIZE,
  type ArtProvider,
  type InputFrame,
  type InputSource,
  type Moment,
  type PlayerId,
  type PlayerState,
  type Vec2,
} from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { isHeadUnderWater } from "../core/movement";
import type { GameSession } from "../core/soloSession";
import { drynessOf } from "../core/water";
import { createWorld } from "../core/world";
import { BundleLayer } from "./BundleLayer";
import { DEPTH } from "./depth";
import { createFigureLook, type FigureLook, type LyingPictures } from "./figureLook";
import { farLayers, frontLayers, Landscape } from "./landscape/Landscape";
import type { Painter } from "./landscape/painter";
import { createSwimming, headingOf } from "./landscape/swimming";
import { ObjectLayer } from "./ObjectLayer";
import { Stage } from "./Stage";
import { TargetMarker } from "./TargetMarker";
import { addTexture, addTileTexture } from "./textures";
import { TileLayer, type TileArea } from "./TileLayer";
import { aimAt, placeOf, type View } from "./view";
import { WaterLayer } from "./WaterLayer";

/** Nach einem Ruckler höchstens so viel Zeit nachholen, sonst springt die Figur. */
const MAX_CATCH_UP_SECONDS = 0.1;
const ANIMATION_FPS = 8;
/** Bewegt sich eine Figur in einem Schritt weiter, wurde sie versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;
/** Länger wartet niemand auf das fertige Bild, dann beginnt das Spiel mit dem, was da ist. */
const MAX_LOADING_MS = 6000;
const REVEAL_MS = 400;

interface Figure {
  readonly sprite: Phaser.GameObjects.Image;
  readonly look: FigureLook;
}

/** Zeichnet die laufende Welt und treibt die Rechenschritte an. */
export class WorldScene extends Phaser.Scene {
  private readonly figures = new Map<PlayerId, Figure>();
  private pendingSeconds = 0;
  /** Linke obere Ecke des Bilds in Bildpunkten der Welt. */
  private corner = { x: 0, y: 0 };
  private previousPlayers: readonly PlayerState[] = [];
  private stage!: Stage;
  private tiles!: TileLayer;
  private objects!: ObjectLayer;
  private bundles!: BundleLayer;
  private water!: WaterLayer;
  private target!: TargetMarker;
  private landscape: Landscape | null = null;
  private readonly swimming = createSwimming();
  /** Verdeckt die Welt, bis sie fertig gemalt ist. */
  private curtain: Phaser.GameObjects.Rectangle | null = null;
  private loadingMs = 0;

  constructor(
    private readonly session: GameSession,
    private readonly inputSource: InputSource,
    private readonly art: ArtProvider,
    private readonly currentView: () => View,
    /** Fehlt, wenn die Grafik nur einzelne Kacheln kennt. */
    private readonly painter: Painter | null,
    private readonly frameDrawn: (now: number) => void,
  ) {
    super("world");
  }

  create(): void {
    const { content } = this.session;
    addTileTexture(this.textures, content.tiles, this.art);
    const { landscape } = this.art;
    this.stage = new Stage(this, this.painter && landscape ? farLayers(landscape) : [], landscape ? frontLayers(landscape) : []);
    if (landscape && this.painter) {
      const worldOf = createWorld(content.map, content.tiles);
      this.landscape = new Landscape(this, this.stage, landscape, this.painter, content, worldOf, (value) => this.snap(value));
      this.curtain = this.add.rectangle(0, 0, 1, 1, this.art.atmosphere(this.currentMoment()).water).setOrigin(0, 0).setDepth(DEPTH.curtain);
    }
    this.tiles = new TileLayer(this, this.stage, this.landscape);
    this.objects = new ObjectLayer(this, this.stage, this.art, content.map.objects, (object) => this.landscape?.depthOf(object) ?? DEPTH.objects);
    this.bundles = new BundleLayer(this, this.stage, this.session, this.art.drawBundle?.(), (value) => this.snap(value));
    this.water = new WaterLayer(this, this.stage, (value) => this.snap(value));
    this.target = new TargetMarker(this, DEPTH.target);
    this.createFigures();

    this.cameras.main.setRoundPixels(true);
    this.fitCamera();
    // `locate` soll schon vor dem ersten Bild stimmen.
    this.moveCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(now: number, deltaMs: number): void {
    this.frameDrawn(now);
    if (!this.isWaiting) this.advance(deltaMs);
    const blend = this.pendingSeconds / STEP_SECONDS;
    this.placeFigures(blend, deltaMs / 1000);
    const { world, state } = this.session;
    const area = this.moveCamera();
    const moment = this.currentMoment();
    const colors = this.art.atmosphere(moment);
    const seconds = (state.tick + blend) * STEP_SECONDS;
    const rect = this.shownRect();
    const layers = this.landscape?.update({ area, rect, seconds, world, state, moment, colors, mouths: this.mouths() });
    this.tiles.update(area, world, state);
    this.objects.update(area, state);
    this.bundles.update(seconds, deltaMs / 1000);
    this.water.update(area, world, state, colors);
    // Malt sofort. Was klein gezeichnet wird, muss darum schon am Platz sein, sonst hinkt es ein Bild hinterher.
    this.stage.draw(rect, this.cameras.main.zoom, this.snap(state.water.surfaceY * TILE_SIZE), layers ?? [], colors);
    this.target.update(this.session.focusOf(this.session.localPlayer));
    this.moveCurtain(area, deltaMs);
  }

  /** Solange nur der Vorhang zu sehen ist, soll niemand Luft verlieren. */
  private get isWaiting(): boolean {
    return this.curtain?.alpha === 1;
  }

  private advance(deltaMs: number): void {
    this.pendingSeconds = Math.min(this.pendingSeconds + deltaMs / 1000, MAX_CATCH_UP_SECONDS);
    const input = this.readInput();
    while (this.pendingSeconds >= STEP_SECONDS) {
      this.previousPlayers = this.session.state.players;
      this.session.step(input);
      this.pendingSeconds -= STEP_SECONDS;
    }
  }

  private moveCurtain(area: TileArea, deltaMs: number): void {
    if (!this.curtain) return;
    const { x, y, width, height } = this.shownRect();
    this.curtain.setPosition(x, y).setDisplaySize(width, height);
    this.loadingMs += deltaMs;
    const isReady = this.landscape?.isReady(area, this.session.world) || this.loadingMs > MAX_LOADING_MS;
    if (this.isWaiting && !isReady) return;
    // Das erste Bild nach dem Laden dauert oft lang. Der Vorhang soll trotzdem langsam aufgehen.
    this.curtain.alpha -= Math.min(deltaMs, 50) / REVEAL_MS;
    if (this.curtain.alpha > 0) return;
    this.curtain.destroy();
    this.curtain = null;
  }

  /** Wo die Welt am Bildschirm liegt. `null`, solange noch nichts gezeichnet ist. */
  readonly locate: LocateWorld = () =>
    this.stage ? placeOf(this.game.canvas.getBoundingClientRect(), this.currentView(), this.corner) : null;

  /** Der Mauszeiger steht auf dem Bildschirm, gezielt wird in der Welt. Nur hier ist bekannt, was dazwischen liegt. */
  private readInput(): InputFrame {
    const input = this.inputSource.read();
    const pointer = this.inputSource.pointer?.();
    const aim = pointer && aimAt(pointer, this.game.canvas.getBoundingClientRect(), this.currentView(), this.corner);
    return aim ? { ...input, aim } : input;
  }

  private currentMoment(): Moment {
    const { content, state } = this.session;
    return { dryness: drynessOf(content.map, state.water.surfaceY), minuteOfDay: state.clock.minuteOfDay };
  }

  /** Folgt der eigenen Figur bis zum Kartenrand und liefert die Felder im Bild. */
  private moveCamera(): TileArea {
    const { world, localPlayer } = this.session;
    const camera = this.cameras.main;
    const own = this.figures.get(localPlayer)?.sprite;
    const along = (target: number, screen: number, tiles: number) => {
      const view = screen / camera.zoom;
      const start = this.snap(Math.max(0, Math.min(tiles * TILE_SIZE - view, target - view / 2)));
      // Phaser zoomt um die Bildmitte, bei roundPixels abgerundet auf einen ganzen Bildpunkt.
      const origin = Math.floor(screen / 2);
      return {
        start,
        scroll: start - origin + origin / camera.zoom,
        first: Math.max(0, Math.floor(start / TILE_SIZE)),
        last: Math.min(tiles - 1, Math.floor((start + view) / TILE_SIZE)),
      };
    };
    const x = along(own?.x ?? 0, camera.width, world.width);
    const y = along(own?.y ?? 0, camera.height, world.height);
    camera.setScroll(x.scroll, y.scroll);
    this.corner = { x: x.start, y: y.start };
    return { left: x.first, right: x.last, top: y.first, bottom: y.last };
  }

  /** Bildausschnitt in Bildpunkten der Welt. */
  private shownRect() {
    const { width, height, zoom } = this.cameras.main;
    return { ...this.corner, width: width / zoom, height: height / zoom };
  }

  /** Auf ganze Bildpunkte, sonst flimmern die Pixel beim Scrollen. */
  private snap(value: number): number {
    const { zoom } = this.cameras.main;
    return Math.round(value * zoom) / zoom;
  }

  /** Zeichnet zwischen den letzten beiden Rechenschritten, damit es auf jedem Bildschirm gleichmäßig läuft. */
  private placeFigures(blend: number, seconds: number): void {
    const { players, tick } = this.session.state;
    const animation = Math.floor((tick / TICKS_PER_SECOND) * ANIMATION_FPS);
    for (const player of players) {
      const figure = this.figures.get(player.id);
      if (!figure) continue;
      const { sprite, look } = figure;
      const feet = this.feetOf(player, blend);
      const breathless = player.airSeconds < this.session.content.tuning.air.warningSeconds;
      const lying = this.lyingPictures(player, look, breathless, feet, seconds);
      sprite.setVisible(player.presence !== "gone").setFlipX(player.facing === "left");
      if (lying) {
        const y = feet.y - this.session.content.tuning.player.height / 2;
        sprite
          .setOrigin(0.5, 0.5)
          .setPosition(this.snap(feet.x * TILE_SIZE), this.snap(y * TILE_SIZE))
          .setTexture(lying.textureAt(animation));
      } else {
        sprite
          .setOrigin(0.5, 1)
          .setPosition(this.snap(feet.x * TILE_SIZE), this.snap(feet.y * TILE_SIZE))
          .setTexture(look.standing(player.pose, breathless).textureAt(animation));
      }
    }
  }

  private feetOf({ id, position: to }: PlayerState, blend: number): Vec2 {
    const before = this.previousPlayers.find((player) => player.id === id)?.position ?? to;
    const from = Math.hypot(to.x - before.x, to.y - before.y) > TELEPORT_DISTANCE ? to : before;
    return { x: Phaser.Math.Linear(from.x, to.x, blend), y: Phaser.Math.Linear(from.y, to.y, blend) };
  }

  /** Bilder der liegenden Figur, oder null, wenn sie aufrecht ist. Platz braucht sie für die Haltung, die zu sehen ist. */
  private lyingPictures(player: PlayerState, look: FigureLook, breathless: boolean, feet: Vec2, seconds: number): LyingPictures | null {
    if (player.pose !== "swim") return null;
    const pictures = look.lying(headingOf(player.velocity), breathless);
    if (!pictures) return null;
    const { world, content } = this.session;
    const { height } = content.tuning.player;
    const middle = { x: feet.x, y: feet.y - height / 2 };
    const isMoving = Math.hypot(player.velocity.x, player.velocity.y) > 0.5;
    const isHeadOut = !isHeadUnderWater(player, world, content.tuning.player);
    const swimming = { middle, extent: pictures.extent, flipped: player.facing === "left", isMoving, isHeadOut };
    return this.swimming.liesDown(player.id, swimming, world.isSolid, seconds) ? pictures : null;
  }

  /** Wer den Kopf unter Wasser hat, macht Blasen. */
  private mouths(): readonly Vec2[] {
    const { state, world, content } = this.session;
    const { height } = content.tuning.player;
    return state.players
      .filter((player) => player.presence !== "gone" && isHeadUnderWater(player, world, content.tuning.player))
      .map(({ position: { x, y }, facing }) => ({ x: x + (facing === "left" ? -0.5 : 0.5), y: y - height * 0.7 }));
  }

  /** Später dazukommende Mitspieler kommen mit F5. */
  private createFigures(): void {
    const { state, localPlayer } = this.session;
    state.players.forEach(({ id }, slot) => {
      const look = createFigureLook(this.art, { slot, local: id === localPlayer }, (key, image) => addTexture(this.textures, key, image));
      const sprite = this.stage.put(this.add.image(0, 0, look.standing("idle", false).textureAt(0)).setOrigin(0.5, 1), DEPTH.figures);
      this.figures.set(id, { sprite, look });
    });
    this.placeFigures(1, 0);
  }

  private fitCamera(): void {
    this.cameras.main.setZoom(this.currentView().zoom);
  }
}
