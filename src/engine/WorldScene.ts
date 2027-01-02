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
  type PlayerLook,
  type PlayerState,
  type StationState,
  type SwimGaze,
  type TileDef,
  type Vec2,
  type WornClothes,
} from "../contracts";
import type { IsSoaked, LocateWorld, ScreenRect } from "../contracts/modules";
import { isHeadUnderWater } from "../core/movement";
import type { GameSession } from "../core/soloSession";
import { placedAt } from "../core/placed";
import { lightOf, outfitOf } from "../core/clothes";
import { fittingOf } from "../core/striking";
import { drynessOf } from "../core/water";
import { createWorld } from "../core/world";
import { BundleLayer } from "./BundleLayer";
import { DropLayer } from "./DropLayer";
import { createAhead } from "./ahead";
import { type Bearer, CarriedLampLayer } from "./CarriedLampLayer";
import { LampLayer } from "./LampLayer";
import { PlacedLayer } from "./PlacedLayer";
import { createCaveCamera } from "./caveCamera";
import { createJumpCamera, keepInView } from "./jumpCamera";
import { drowsiness } from "../core/sleeping";
import { createCurtain } from "./curtain";
import { DEPTH } from "./depth";
import { createDressing } from "./dressing";
import { frameOf, guiseOf, likelyGuises } from "./fight/figureAction";
import { FightLayer } from "./fight/FightLayer";
import { createFigureLook, type FigureLook } from "./figureLook";
import { farLayers, frontLayers, Landscape } from "./landscape/Landscape";
import type { Painter } from "./landscape/painter";
import { createPostures, middleOf, situationOf } from "./landscape/posture";
import { cutPicture, pictureArea } from "./harborPicture";
import { createGazes, createPointerWatch, isMovingBackward } from "./looking";
import { createLoweringCamera } from "./loweringCamera";
import { closerBy, closeUp, createNearCamera } from "./nearCamera";
import { ObjectLayer } from "./ObjectLayer";
import { lyingAt } from "./sleeper";
import { createSleepShade } from "./sleepShade";
import { SmithLayer } from "./SmithLayer";
import { Stage } from "./Stage";
import { createStepClock } from "./stepClock";
import { StationLayer } from "./StationLayer";
import { markedTile, TargetMarker } from "./TargetMarker";
import { addTexture, addTileTexture } from "./textures";
import { TileLayer, type TileArea } from "./TileLayer";
import { TurnLayer } from "./TurnLayer";
import { aimAt, placeOf, tilesUnder, type View } from "./view";
import { WaterLayer } from "./WaterLayer";

const ANIMATION_FPS = 8;
/** Geschlossene Augen, nachts wie am Tag. */
const NIGHT = 0x050b12;
/** Bewegt sich eine Figur in einem Schritt weiter, wurde sie versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;

interface Figure {
  readonly sprite: Phaser.GameObjects.Image;
  readonly look: FigureLook;
  readonly who: Pick<PlayerLook, "slot" | "local">;
  /** Mitte der Trefferfläche in Bildpunkten der Welt, zuletzt gezeichnet. */
  middle: Vec2 | null;
  /** Für diese Ausrüstung ist schon alles zum Malen vorgemerkt. */
  prepared: NonNullable<PlayerState["fighter"]>["equipment"] | null;
  /** Ebenso für dieses Stück an der Waffe. */
  fitted?: string | undefined;
  /** Für diese Kleidung sind die Bilder da. */
  wears: WornClothes | undefined;
}

/** Hält einen Bildrand innerhalb der Welt, die von Feld `from` bis vor Feld `to` reicht. */
const inside = (start: number, view: number, from: number, to: number) => Math.max(from * TILE_SIZE, Math.min(to * TILE_SIZE - view, start));

export function momentOf({ content, state }: Pick<GameSession, "content" | "state">): Moment {
  return { dryness: drynessOf(content.map, state.water.surfaceY), minuteOfDay: state.clock.minuteOfDay };
}

/** Zeichnet die laufende Welt und treibt die Rechenschritte an. */
export class WorldScene extends Phaser.Scene {
  private readonly figures = new Map<PlayerId, Figure>();
  private readonly clock = createStepClock();
  private readonly pointerWatch = createPointerWatch();
  private readonly gazes = createGazes();
  private readonly ahead = createAhead();
  private readonly dressing = createDressing();
  /** Linke obere Ecke des Bilds in Bildpunkten der Welt. */
  private corner = { x: 0, y: 0 };
  private previousPlayers: readonly PlayerState[] = [];
  private stage!: Stage;
  private tiles!: TileLayer;
  private turns!: TurnLayer;
  private objects!: ObjectLayer;
  private bundles!: BundleLayer;
  private drops!: DropLayer;
  private placed!: PlacedLayer;
  private stations!: StationLayer;
  private smiths!: SmithLayer;
  private lamps!: LampLayer;
  private carriedLamps!: CarriedLampLayer;
  private water!: WaterLayer;
  private target!: TargetMarker;
  private fight!: FightLayer;
  private landscape: Landscape | null = null;
  private readonly postures = createPostures();
  private readonly cave = createCaveCamera();
  private readonly jump = createJumpCamera();
  /** Baut die eigene Figur gerade ab oder etwas hin? */
  private isWorking = false;
  private readonly lowering = createLoweringCamera(() => this.isCalm());
  private readonly near = createNearCamera(() => this.isCalm());
  /** Wie nah das Bild an der eigenen Arbeit ist, von 0 bis 1, und so weit liegt deren Mitte neben der Figur, in Bildpunkten. */
  private nearness = 0;
  private workOffset = 0;
  /** Vergrößerung, wenn es nicht nah ist. */
  private usualZoom = 1;
  /** Verdeckt die Welt, bis gemalt ist, was man sieht. `null`: ganz offen. */
  private curtain: Phaser.GameObjects.Rectangle | null = null;
  private readonly opening = createCurtain();
  /** Wird beim Schlafen dunkel. Es entsteht erst mit der ersten Nacht. */
  private night: Phaser.GameObjects.Rectangle | null = null;
  private readonly shade = createSleepShade();
  private isShown = false;
  /** Wartet auf ein Bild vom Hafen. */
  private wanted: ((picture: Blob | null) => void) | null = null;

  constructor(
    private readonly session: GameSession,
    private readonly inputSource: InputSource,
    private readonly covered: () => ScreenRect | null,
    private readonly art: ArtProvider,
    private readonly currentView: () => View,
    /** Fehlt, wenn die Grafik nur einzelne Kacheln kennt. */
    private readonly painter: Painter | null,
    private readonly frameDrawn: (now: number) => void,
    private readonly isCalm: () => boolean,
    private readonly worldShown: () => void,
  ) {
    super("world");
  }

  create(): void {
    const { content } = this.session;
    addTileTexture(this.textures, content.tiles, this.art);
    const { landscape } = this.art;
    const isPiece = (tile: TileDef) => this.art.isPiece?.(tile) ?? false;
    this.stage = new Stage(this, this.painter && landscape ? farLayers(landscape) : [], landscape ? frontLayers(landscape) : []);
    if (landscape && this.painter) {
      const worldOf = createWorld(content.map, content.tiles);
      this.landscape = new Landscape(this, this.stage, landscape, this.painter, content, worldOf, (value) => this.snap(value), isPiece);
      this.curtain = this.add.rectangle(0, 0, 1, 1, this.game.config.backgroundColor.color).setOrigin(0, 0).setDepth(DEPTH.curtain);
      // Bis der Vorhang aufgeht, bleibt nur die Hintergrundfarbe. Die Welt dahinter zu zeichnen, nähme den Malern die Zeit.
      this.sys.setVisible(false);
    }
    this.turns = new TurnLayer(this, this.stage, this.session, this.art, this.landscape);
    this.tiles = new TileLayer(this, this.stage, this.turns);
    this.objects = new ObjectLayer(this, this.stage, this.art, content.map.objects, (object) => this.landscape?.depthOf(object) ?? DEPTH.objects);
    this.lamps = new LampLayer(this, this.stage, this.isCalm);
    this.carriedLamps = new CarriedLampLayer(this, this.stage, this.lamps, this.isCalm);
    this.placed = new PlacedLayer(this, this.stage, this.session);
    this.stations = new StationLayer(this, this.stage, this.session, this.art);
    this.smiths = new SmithLayer(this, this.stage, this.session, this.art, (value) => this.snap(value));
    this.bundles = new BundleLayer(this, this.stage, this.session, this.art.drawBundle?.(), (value) => this.snap(value));
    this.drops = new DropLayer(this, this.stage, this.session, this.art, (value) => this.snap(value));
    this.water = new WaterLayer(this, this.stage, (value) => this.snap(value), isPiece);
    this.target = new TargetMarker(this, DEPTH.target);
    this.fight = new FightLayer(this, this.stage, this.session, (value) => this.snap(value), this.isCalm, this.art, (seconds) => this.clock.hold(seconds), this.painter);
    this.createFigures();
    const stopWaking = this.session.events.on("timeSlept", () => this.shade.wake());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopWaking);

    this.cameras.main.setRoundPixels(true);
    this.fitCamera();
    // `locate` soll schon vor dem ersten Bild stimmen.
    this.moveCamera();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
  }

  override update(now: number, deltaMs: number): void {
    const since = performance.now();
    this.frameDrawn(now);
    if (!this.isWaiting) this.advance(deltaMs);
    const blend = this.clock.pendingSeconds / STEP_SECONDS;
    // Zuerst die Vergrößerung: Auf ihre Bildpunkte rundet alles, was danach seinen Platz bekommt.
    this.comeCloser();
    this.placeFigures(blend, deltaMs / 1000);
    const { world, state } = this.session;
    const area = this.moveCamera();
    const moment = momentOf(this.session);
    const colors = this.art.atmosphere(moment);
    const { seconds } = this;
    const rect = this.shownRect();
    const layers = this.landscape?.update({ area, rect, seconds, world, state, moment, colors, mouths: this.mouths() });
    this.turns.update();
    this.tiles.update(area, world, state);
    this.objects.update(area, state, state.players.find(({ id }) => id === this.session.localPlayer));
    const night = this.art.landscape?.layerAlpha("night", moment) ?? 0;
    this.lamps.update(area, world, state, seconds, night, this.stations.update(seconds));
    this.carriedLamps.update(area, world, state, seconds, night, this.bearers());
    this.placed.update(seconds);
    this.bundles.update(seconds, deltaMs / 1000);
    this.drops.update(seconds, deltaMs / 1000);
    this.water.update(area, world, state, colors);
    if (!this.isWaiting) {
      const { ranSeconds, pendingSeconds } = this.clock;
      const { paused } = this.session;
      const view = { x: rect.x / TILE_SIZE, y: rect.y / TILE_SIZE, width: rect.width / TILE_SIZE, height: rect.height / TILE_SIZE };
      this.fight.update(paused ? 0 : deltaMs / 1000, ranSeconds, pendingSeconds, view, this.coverOf);
    }
    this.moveCurtain(now, area);
    this.darken(deltaMs / 1000, area);
    const figures = [...this.figures.values()].map(({ look }) => () => look.paintNext());
    this.ahead.run(this.isWaiting ? figures : [...this.fight.painters(), ...figures], since);
    if (this.isWaiting) return;
    // Malt sofort. Was klein gezeichnet wird, muss darum schon am Platz sein, sonst hinkt es ein Bild hinterher.
    this.stage.draw(rect, this.cameras.main.zoom, this.usualZoom, this.snap(state.water.surfaceY * TILE_SIZE), layers ?? [], colors);
    this.showTarget();
    this.photograph();
    if (this.isShown) return;
    this.isShown = true;
    this.worldShown();
  }

  /** Bild vom Hafen aus dem nächsten gezeichneten Bild. `null`, wenn er dann nicht ganz zu sehen ist. */
  takePicture(): Promise<Blob | null> {
    this.wanted?.(null);
    return new Promise((resolve) => (this.wanted = resolve));
  }

  private photograph(): void {
    const { wanted } = this;
    if (!wanted) return;
    this.wanted = null;
    const harbor = this.session.content.map.objects.find((object) => object.kind === "harbor");
    const { x, y, width, height } = this.shownRect();
    const shown = { x: x / TILE_SIZE, y: y / TILE_SIZE, width: width / TILE_SIZE, height: height / TILE_SIZE };
    const area = harbor && !this.curtain ? pictureArea(harbor, shown) : null;
    if (!area) return wanted(null);
    // Der Zielrahmen gehört zur Bedienung und nicht zum Hafen.
    this.target.hide();
    this.fight.hidePreview();
    this.stations.hidePreview();
    // Direkt nach dem Zeichnen, danach leert der Browser die Zeichenfläche.
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => void cutPicture(this.game.canvas, area, shown).then(wanted, () => wanted(null)));
  }

  /** Zeit der Simulation, auch zwischen zwei Rechenschritten. */
  private get seconds(): number {
    return this.session.state.tick * STEP_SECONDS + this.clock.pendingSeconds;
  }

  /** Solange nur der Vorhang zu sehen ist, soll niemand Luft verlieren. */
  private get isWaiting(): boolean {
    return this.curtain !== null && this.opening.isClosed;
  }

  private advance(deltaMs: number): void {
    const input = this.readInput();
    this.isWorking = input.mine || input.build;
    this.clock.advance(deltaMs / 1000, this.session.paused, () => {
      this.previousPlayers = this.session.state.players;
      this.fight.remember();
      this.session.step(input.aim ? { ...input, aimMoved: this.pointerWatch.take() } : input);
    });
  }

  private moveCurtain(now: number, area: TileArea): void {
    if (!this.curtain) return;
    this.opening.update(now, this.landscape?.isReady(area, this.session.world) ?? true);
    if (this.opening.isClosed) return;
    this.sys.setVisible(true);
    const { x, y, width, height } = this.shownRect();
    this.curtain.setPosition(x, y).setDisplaySize(width, height).setAlpha(this.opening.alpha);
    if (this.opening.alpha > 0) return;
    this.curtain.destroy();
    this.curtain = null;
  }

  private darken(seconds: number, area: TileArea): void {
    const { content, state, world, paused } = this.session;
    if (!paused) this.shade.update(seconds, drowsiness(content, state), this.landscape?.isReady(area, world) ?? true);
    const { alpha } = this.shade;
    if (alpha === 0 && !this.night) return;
    this.night ??= this.add.rectangle(0, 0, 1, 1, NIGHT).setOrigin(0, 0).setDepth(DEPTH.curtain);
    const { x, y, width, height } = this.shownRect();
    this.night.setPosition(x, y).setDisplaySize(width, height).setAlpha(alpha).setVisible(alpha > 0);
  }

  /** Wo die Welt am Bildschirm liegt. `null`, solange noch nichts gezeichnet ist. */
  readonly locate: LocateWorld = () =>
    this.stage ? placeOf(this.game.canvas.getBoundingClientRect(), this.shownView(), this.corner) : null;

  readonly isSoaked: IsSoaked = (player) => this.dressing.isSoaked(player, this.seconds);

  /** Die Felder unter einem offenen Fenster. */
  private readonly coverOf = () => {
    const covered = this.covered();
    const place = covered && this.locate();
    return place && tilesUnder(covered, place);
  };

  /** Der Mauszeiger steht auf dem Bildschirm, gezielt wird in der Welt. Nur hier ist bekannt, was dazwischen liegt. */
  private readInput(): InputFrame {
    const input = this.inputSource.read();
    const pointer = this.inputSource.pointer?.() ?? null;
    this.pointerWatch.see(pointer);
    const aim = pointer && aimAt(pointer, this.game.canvas.getBoundingClientRect(), this.shownView(), this.corner);
    return aim ? { ...input, aim } : input;
  }

  /**
   * Folgt der eigenen Figur bis zum Rand der Welt und liefert die Felder im Bild. Es zählt die Mitte der Trefferfläche. Mit der
   * Lage des Bilds spränge die Welt, wenn sich die Figur hinlegt oder aufsteht. In Höhlen rückt das Bild dorthin, wo mehr Raum
   * ist, bei einem Sprung bleibt es unten, und sinkt das Meer, führt die Wasserlinie mit. Bei der Arbeit an der Esse ist es nah dran.
   * Die Felder gelten dann trotzdem fürs ganze Bild: Geht es zurück, soll dort schon alles gemalt sein.
   */
  private moveCamera(): TileArea {
    const { world, localPlayer, state, content } = this.session;
    const camera = this.cameras.main;
    const { x: middleX, y: middleY } = this.figures.get(localPlayer)?.middle ?? { x: 0, y: 0 };
    const [width, height] = [camera.width / this.usualZoom, camera.height / this.usualZoom];

    const middle = { x: middleX / TILE_SIZE, y: middleY / TILE_SIZE };
    const shown = { columns: width / TILE_SIZE, rows: height / TILE_SIZE };
    const halfHeight = content.tuning.player.height / 2;
    const pose = state.players.find(({ id }) => id === localPlayer)?.pose ?? "idle";
    const held = { x: middle.x, y: this.jump.follow(middle, pose, this.seconds) };
    const followed = keepInView(this.cave.look(held, halfHeight, shown, world, this.seconds, this.isWorking), middle.y + halfHeight, shown.rows);
    const { top, shake } = this.lowering.look(followed, middle.y, shown.rows, state.water, this.seconds);
    const jolt = this.fight.shake;
    const far = { x: inside(middleX - width / 2, width, world.left, world.width), y: inside(top * TILE_SIZE, height, world.top, world.height), width, height };
    const near = closeUp(far, { x: middleX + this.workOffset, y: (held.y + halfHeight) * TILE_SIZE }, this.nearness);
    const along = (wanted: number, trembling: number, screen: number, view: number, whole: readonly [start: number, length: number], from: number, to: number) => {
      const start = this.snap(inside(inside(wanted, view, from, to) + trembling, view, from, to));
      // Phaser zoomt um die Bildmitte, bei roundPixels und ganzer Vergrößerung abgerundet auf einen ganzen Bildpunkt.
      const origin = Number.isInteger(camera.zoom) ? Math.floor(screen / 2) : screen / 2;
      return {
        start,
        scroll: start - origin + origin / camera.zoom,
        first: Math.max(from, Math.floor(Math.min(start, whole[0]) / TILE_SIZE)),
        last: Math.min(to - 1, Math.floor(Math.max(start + view, whole[0] + whole[1]) / TILE_SIZE)),
      };
    };
    const x = along(near.x, shake.x + jolt.x, camera.width, near.width, [far.x, width], world.left, world.width);
    const y = along(near.y, shake.y + jolt.y, camera.height, near.height, [far.y, height], world.top, world.height);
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
      const tuning = this.session.content.tuning.player;
      const { x, y } = middleOf(feet, tuning);
      const middle = { x: this.snap(x * TILE_SIZE), y: this.snap(y * TILE_SIZE) };
      const { middle: last } = figure;
      if (last && Math.hypot(middle.x - last.x, middle.y - last.y) > TELEPORT_DISTANCE * TILE_SIZE) this.postures.forget(player.id);
      figure.middle = middle;
      const posture = this.postures.of(player.id, situationOf(player, feet, look, breathless, this.session.world, tuning), seconds);
      const now = this.fight.nowOf(player);
      const dodge = player.fighter?.action?.kind === "dodge" ? player.fighter.action : null;
      // Wer ohne Richtung ausweicht, springt von der Maus weg und dreht sich dabei um.
      sprite.setVisible(player.presence !== "gone").setFlipX((dodge?.direction ?? player.facing) === "left");
      const where = player.pose === "swim" ? "swims" : isHeadUnderWater(player, this.session.world, tuning) ? "under" : "dry";
      const clothes = this.dressing.of(player.id, outfitOf(this.session.content, player, this.session.world), where, this.seconds);
      this.prepare(figure, player, clothes.wears);
      const gaze = this.gazeOf(player, middle);
      const swimming = { ...(breathless && { breathless }), ...(gaze && { gaze }), ...(clothes.wears && { wears: clothes.wears }) };
      const bed = lyingAt(this.session.content.map.objects, player);
      sprite.setAngle(bed ? -90 : 0).setCrop();
      const isForging = this.smiths.pose(player, sprite, { ...figure.who, ...clothes }, this.seconds);
      if (isForging) {
        // Die Figur steht schon an der Esse.
      } else if (bed) {
        // Auf dem Rücken: aufrecht gemalt, mit dem Gesicht nach oben hingelegt.
        const pictures = look.standing("idle", clothes);
        sprite.setFlipX(false).setOrigin(0.5, 1).setPosition(this.snap(bed.x * TILE_SIZE), this.snap(bed.y * TILE_SIZE)).setTexture(pictures.textureAt(0));
        // Der Rücken ist links im Bild. Was dort über den Boden hinausginge, fällt weg.
        const hidden = Math.max(0, sprite.width / 2 - Math.round((bed.floor - bed.y) * TILE_SIZE));
        sprite.setCrop(hidden, 0, sprite.width - hidden, sprite.height);
      } else if (posture.kind === "standing") {
        const offset = this.smiths.offsetOf(player.id, this.seconds);
        // Den Schritt vom Eimer zurück geht sie, sie rutscht nicht.
        const isSteppingBack = offset !== 0 && posture.pose === "idle";
        const pose = isSteppingBack ? "run" : posture.pose;
        const guise = pose === "swim" ? swimming : { ...guiseOf(now, { breathless, backward: isSteppingBack ? offset > 0 === (player.facing === "right") : isMovingBackward(player), pose }), ...clothes };
        const pictures = look.standing(pose, guise);
        sprite
          .setOrigin(0.5, 1)
          .setPosition(this.snap(feet.x * TILE_SIZE + offset + this.fight.recoilOf(player.id) + this.fight.lungeOf(player)), this.snap(feet.y * TILE_SIZE))
          .setTexture(pictures.textureAt(pose !== "swim" && now.act ? frameOf(now.act.share, pictures.count) : animation));
      } else {
        const texture = posture.kind === "lying" ? look.lying(posture.heading, swimming)?.textureAt(animation) : look.turning(posture.heading, swimming, posture.progress);
        sprite.setOrigin(0.5, 0.5).setPosition(this.snap(middle.x + this.fight.lungeOf(player)), middle.y).setTexture(texture ?? "");
      }
      this.fight.follow(player, sprite, feet, seconds);
      // Erst jetzt zeigt die Figur das neue Bild, vorher hing sie noch am alten.
      if (figure.wears !== clothes.wears) look.keepOnly(clothes.wears);
      figure.wears = clothes.wears;
    }
  }

  /** Merkt zum Vorausmalen vor, was mit Ausrüstung und Kleidung gleich zu sehen sein kann. */
  private prepare(figure: Figure, player: PlayerState, wears: WornClothes | undefined): void {
    const equipment = player.fighter?.equipment;
    if (!equipment) return;
    // Was an der Waffe sitzt, kommt aus der Tasche und ändert die Ausrüstung nicht.
    const fitted = equipment.melee ? fittingOf(this.session.content, player, equipment.melee)?.id : undefined;
    if (equipment === figure.prepared && fitted === figure.fitted && wears === figure.wears) return;
    figure.prepared = equipment;
    figure.fitted = fitted;
    figure.look.prepare(likelyGuises(this.session.content, player, wears));
  }

  /** Beim Schwimmen folgt der Kopf der Maus, so lange wie an Land die ganze Figur. `middle` in Bildpunkten der Welt. */
  private gazeOf({ id, pose, facing, control, blackout }: PlayerState, middle: Vec2): SwimGaze | undefined {
    const aim = pose === "swim" && !blackout && (control.lookSeconds ?? 0) > 0 ? (control.lastInput.aim ?? null) : null;
    return this.gazes.of(id, { x: middle.x / TILE_SIZE, y: middle.y / TILE_SIZE }, aim, facing);
  }

  private feetOf({ id, position: to }: PlayerState, blend: number): Vec2 {
    const before = this.previousPlayers.find((player) => player.id === id)?.position ?? to;
    const from = Math.hypot(to.x - before.x, to.y - before.y) > TELEPORT_DISTANCE ? to : before;
    return { x: Phaser.Math.Linear(from.x, to.x, blend), y: Phaser.Math.Linear(from.y, to.y, blend) };
  }

  /** Wer Licht am Körper trägt. */
  private bearers(): readonly Bearer[] {
    const { state, content } = this.session;
    return state.players.flatMap((player) => {
      const at = this.figures.get(player.id)?.middle;
      const reach = player.presence === "gone" ? 0 : lightOf(content, player);
      return at && reach > 0 ? [{ id: player.id, at, reach }] : [];
    });
  }

  /** Wer den Kopf unter Wasser hat, macht Blasen. */
  private mouths(): readonly Vec2[] {
    const { state, world, content } = this.session;
    const { height } = content.tuning.player;
    return state.players
      .filter((player) => player.presence !== "gone" && isHeadUnderWater(player, world, content.tuning.player))
      .map(({ position: { x, y }, facing }) => ({ x: x + (facing === "left" ? -0.5 : 0.5), y: y - height * 0.7 }));
  }

  private showTarget(): void {
    const { localPlayer, world, state } = this.session;
    const own = state.players.find(({ id }) => id === localPlayer);
    // Mit dem Hammer in der Hand baut man nichts ab und stellt nichts hin.
    if (own && this.smiths.hasHandsFull(own)) {
      this.target.hide();
      this.fight.hidePreview();
      return this.stations.hidePreview();
    }
    const focus = this.session.focusOf(localPlayer);
    // Auf freiem Feld wird gebaut, sonst abgebaut.
    const preview = focus.buildPreview;
    const { targetTile } = focus;
    const isTall = targetTile !== null && world.defAt(targetTile.x, targetTile.y)?.carries !== undefined;
    // Auf etwas Abbaubarem zeigt der Rahmen, was die Hand wegnähme, sonst, wo etwas stünde.
    const standing = targetTile && placedAt(this.session.state, targetTile);
    const isTaken = targetTile !== null && (standing !== undefined || world.tileAt(targetTile.x, targetTile.y) !== null);
    const built = preview && (preview.tiles || !isTaken) ? preview : null;
    const width = built ? built.width : standing?.kind === "station" && standing.x === targetTile?.x ? standing.width : 1;
    this.stations.showPreview(built !== null && markedTile(focus, true) !== null);
    // Wie der Steg läge, zeigt `SpoilsLayer`.
    if (preview?.step) this.target.hide();
    else this.target.update(focus, built && { tiles: built.tiles ?? [], isWet: world.isWet(built.at.x, built.at.y) }, isTall, width);
  }

  /** Später dazukommende Mitspieler kommen mit F5. */
  private createFigures(): void {
    const { state, localPlayer } = this.session;
    state.players.forEach(({ id }, slot) => {
      const who = { slot, local: id === localPlayer };
      const look = createFigureLook(this.art, who, (key, image) => addTexture(this.textures, key, image), (key) => this.textures.remove(key));
      const sprite = this.stage.put(this.add.image(0, 0, look.standing("idle", {}).textureAt(0)).setOrigin(0.5, 1), DEPTH.figures);
      this.figures.set(id, { sprite, look, who, middle: null, prepared: null, wears: undefined });
    });
    this.placeFigures(1, 0);
  }

  private fitCamera(): void {
    this.usualZoom = this.currentView().zoom;
    this.cameras.main.setZoom(this.usualZoom * closerBy(this.nearness));
  }

  /** Nur wer selbst an der Esse steht, hat das nahe Bild. Sinkt das Meer, geht das vor. */
  private comeCloser(): void {
    const { state, localPlayer } = this.session;
    const player = state.players.find(({ id }) => id === localPlayer);
    const station = player?.handiwork && state.placed?.find((thing): thing is StationState => thing.kind === "station" && thing.id === player.handiwork?.placed);
    // In der Mitte liegt, was zwischen ihr und der Mitte der Esse ist: das Eisen auf dem Amboss.
    if (player && station) this.workOffset = ((station.x + (station.width ?? 1) / 2 - player.position.x) / 2) * TILE_SIZE;
    const isBusy = state.water.lowering === null && (Boolean(station) || this.smiths.isSeen(localPlayer));
    this.nearness = this.near.follow(isBusy, this.seconds);
    this.cameras.main.setZoom(this.usualZoom * closerBy(this.nearness));
  }

  /** Was gerade am Bildschirm ist. */
  private shownView(): View {
    return { ...this.currentView(), zoom: this.cameras.main.zoom };
  }
}
