import * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type LureStoneState, type MementoState, type PixelImage, type PlacedId, type SpoilsArt, type TiltStepState, type Vec2 } from "../../contracts";
import { wallEdge } from "../../core/ramps";
import type { GameSession } from "../../core/soloSession";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { DUST, STONE } from "./colors";
import type { Burst } from "./Particles";
import { bobAt, hingeOrigin, rollFrame, TILT_FRAME, tiltFrame, type TiltMotion } from "./spoilsLook";

const REFUSED = 0xe8a898;
const GHOST_ALPHA = 0.5;
/** Flach sieht jeder gleich aus, egal wie tief er kippen könnte. */
const ANY_DROP = 0.5;
const CALL_FRAME = 0.06;
const rollKey = (frame: number) => `lure-stone-roll-${frame}`;
const callKey = (frame: number) => `lure-stone-call-${frame}`;
const ringKey = (frame: number) => `memento-ring-${frame}`;
const STILL = "memento-still";

interface StepPictures {
  readonly tip: readonly string[];
  readonly raise: readonly string[];
  readonly latch: number;
  readonly size: { readonly width: number; readonly height: number };
  readonly hinge: Vec2;
}
interface ShownStep {
  readonly image: Phaser.GameObjects.Image;
  motion: TiltMotion;
  /** So tief lag er zuletzt, beim Zurückstellen geht es von dort hinauf. */
  drop: number;
}
interface ShownMemento {
  readonly image: Phaser.GameObjects.Image;
  /** Sekunden seit der letzten Berührung. */
  age: number;
}

type Shake = (strength: number) => void;
type Scatter = (burst: Burst) => void;

/** Zeigt, was man nach einem Boss baut und aufstellt: Kipptritt, Wanderstein und Andenken. */
export class SpoilsLayer {
  private readonly steps = new Map<PlacedId, ShownStep>();
  private readonly stones = new Map<PlacedId, Phaser.GameObjects.Image>();
  private readonly mementos = new Map<PlacedId, ShownMemento>();
  /** Bögen nach einem Aufschlag, mit ihrem Alter. */
  private readonly calls: { readonly image: Phaser.GameObjects.Image; age: number }[] = [];
  private readonly painted = new Map<string, StepPictures>();
  /** Wo die Steine vor dem letzten Rechenschritt waren. */
  private before = new Map<PlacedId, Vec2>();
  private readonly ghost: Phaser.GameObjects.Image | null = null;
  private readonly counts = { roll: 0, call: 0, ring: 0 };
  private readonly ringFps: number = 1;
  private seconds = 0;
  /** Was beim Laden schon gekippt daliegt, kippt nicht noch einmal. */
  private isFresh = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly art: ArtProvider["spoils"],
    private readonly burst: Scatter,
    private readonly rattle: Shake,
  ) {
    if (!art) return;
    const store = (images: readonly PixelImage[], keyOf: (frame: number) => string) => images.forEach((image, i) => addTexture(scene.textures, keyOf(i), image));
    const [stone, memento] = [art.drawLureStone(), art.drawMemento()];
    store(stone.roll, rollKey);
    store(stone.call, callKey);
    store(memento.ring, ringKey);
    addTexture(scene.textures, STILL, memento.still);
    this.counts = { roll: stone.roll.length, call: stone.call.length, ring: memento.ring.length };
    this.ringFps = memento.framesPerSecond;
    this.ghost = stage.put(scene.add.image(0, 0, STILL).setVisible(false), DEPTH.target);
    const stops = this.listen();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const stop of stops) stop();
    });
  }

  private listen(): readonly (() => void)[] {
    const { events } = this.session;
    const dust = (at: Vec2, count: number) => this.burst({ at, count, colors: DUST, velocity: { x: 0, y: -0.8 }, spread: 2.4, seconds: 0.4, size: 2, weight: 0 });
    return [
      events.on("tiltStepStuck", ({ placed }) => {
        const step = this.stepOf(placed);
        if (step) this.burst({ at: { x: step.x + 0.5 + step.side * (step.fields - 1), y: step.y + 0.2 }, count: 5, colors: DUST, velocity: { x: 0, y: -1 }, spread: 1.6, seconds: 0.3 });
      }),
      events.on("lureStoneStruck", ({ at }) => {
        this.calls.push({ image: this.stage.put(this.scene.add.image(at.x * TILE_SIZE, (at.y - 0.5) * TILE_SIZE, callKey(0)), DEPTH.particles), age: 0 });
        this.burst({ at: { x: at.x, y: at.y - 0.1 }, count: 7, colors: STONE, velocity: { x: 0, y: -3 }, spread: 3, seconds: 0.35 });
        dust(at, 8);
        this.rattle(1);
      }),
      events.on("mementoRung", ({ placed, from }) => {
        const shown = this.mementos.get(placed);
        if (!shown) return;
        shown.age = 0;
        shown.image.setFlipX(from > 0);
      }),
    ];
  }

  private stepOf(id: PlacedId): TiltStepState | undefined {
    return this.session.state.placed?.find((thing): thing is TiltStepState => thing.id === id && thing.kind === "tiltStep");
  }

  /** Vor jedem Rechenschritt: Von hier gleitet jeder Stein weiter. */
  remember(): void {
    this.before = new Map((this.session.state.placed ?? []).flatMap((thing) => (thing.kind === "lureStone" ? [[thing.id, thing.position] as const] : [])));
  }

  update(seconds: number, blend: number): void {
    const { art } = this;
    if (!art) return;
    this.seconds += seconds;
    const placed = this.session.state.placed ?? [];
    this.showSteps(art, placed.filter((thing) => thing.kind === "tiltStep"), seconds);
    this.showStones(placed.filter((thing) => thing.kind === "lureStone"), blend);
    this.showMementos(placed.filter((thing) => thing.kind === "memento"), seconds);
    this.showCalls(seconds);
    this.showPreview(art);
    this.isFresh = false;
  }

  private showSteps(art: SpoilsArt, steps: readonly TiltStepState[], seconds: number): void {
    for (const step of steps) {
      const shown = this.steps.get(step.id) ?? this.addStep(step);
      const isTipped = step.drop > 0;
      if (isTipped !== (shown.motion.kind === "tip")) shown.motion = { kind: isTipped ? "tip" : "raise", age: 0 };
      if (isTipped) shown.drop = step.drop;
      const pictures = this.picturesOf(art, step.fields, shown.drop);
      const latchAt = pictures.latch * TILT_FRAME;
      if (isTipped && shown.motion.age < latchAt && shown.motion.age + seconds >= latchAt) this.latch(step);
      shown.motion = { ...shown.motion, age: shown.motion.age + seconds };
      const frame = tiltFrame(shown.motion, { tip: pictures.tip.length, raise: pictures.raise.length });
      this.hang(shown.image, step, pictures, pictures[shown.motion.kind][frame] ?? "");
    }
    for (const [id, { image }] of this.steps) {
      if (steps.some((step) => step.id === id)) continue;
      image.destroy();
      this.steps.delete(id);
    }
  }

  /** Er rastet ein: Das spürt und sieht man an der Wand und am unteren Ende. */
  private latch(step: TiltStepState): void {
    const reach = Math.sqrt(step.fields ** 2 - step.drop ** 2);
    for (const [away, down] of [[0.1, 0.1], [reach, step.drop]] as const) {
      this.burst({ at: { x: wallEdge(step) + step.side * away, y: step.y + down }, count: 6, colors: DUST, velocity: { x: 0, y: -1 }, spread: 2.4, seconds: 0.35, size: 2, weight: 0 });
    }
    this.rattle(1);
  }

  private addStep({ id, drop }: TiltStepState): ShownStep {
    const image = this.stage.put(this.scene.add.image(0, 0, STILL), DEPTH.bundles);
    const shown: ShownStep = { image, motion: { kind: drop > 0 ? "tip" : "raise", age: drop > 0 && !this.isFresh ? 0 : Infinity }, drop: drop || ANY_DROP };
    this.steps.set(id, shown);
    return shown;
  }

  /** Hängt sein Bild so auf, dass das Scharnier an der Wand liegt. */
  private hang(image: Phaser.GameObjects.Image, lie: Pick<TiltStepState, "x" | "y" | "side">, { size, hinge }: StepPictures, texture: string): void {
    const origin = hingeOrigin(size, hinge, lie.side);
    image.setTexture(texture).setFlipX(lie.side < 0).setOrigin(origin.x, origin.y).setPosition(wallEdge(lie) * TILE_SIZE, lie.y * TILE_SIZE);
  }

  private picturesOf(art: SpoilsArt, fields: 1 | 2 | 3, drop: number): StepPictures {
    const name = `tilt-step-${fields}-${drop.toFixed(2)}`;
    const known = this.painted.get(name);
    if (known) return known;
    const { tip, raise, latch, hinge } = art.drawTiltStep(fields, drop);
    const store = (list: string, images: readonly PixelImage[]) =>
      images.map((image, i) => {
        const key = `${name}-${list}-${i}`;
        addTexture(this.scene.textures, key, image);
        return key;
      });
    const pictures = { tip: store("tip", tip), raise: store("raise", raise), latch, hinge, size: { width: tip[0]?.width ?? 1, height: tip[0]?.height ?? 1 } };
    this.painted.set(name, pictures);
    return pictures;
  }

  private showStones(stones: readonly LureStoneState[], blend: number): void {
    const { world } = this.session;
    for (const { id, position, velocity } of stones) {
      const image = this.stones.get(id) ?? this.stage.put(this.scene.add.image(0, 0, rollKey(0)), DEPTH.bundles);
      this.stones.set(id, image);
      const from = this.before.get(id) ?? position;
      const at = { x: Phaser.Math.Linear(from.x, position.x, blend), y: Phaser.Math.Linear(from.y, position.y, blend) };
      const isAfloat = velocity.y === 0 && world.isUnderWater(position.x, position.y - 0.1);
      image
        .setTexture(rollKey(rollFrame(at.x, this.counts.roll)))
        .setPosition(this.snap(at.x * TILE_SIZE), this.snap((at.y - 0.5) * TILE_SIZE + (isAfloat ? bobAt(this.seconds) : 0)));
    }
    for (const [id, image] of this.stones) {
      if (stones.some((stone) => stone.id === id)) continue;
      image.destroy();
      this.stones.delete(id);
    }
  }

  private showMementos(mementos: readonly MementoState[], seconds: number): void {
    for (const { id, x, y } of mementos) {
      const shown = this.mementos.get(id) ?? { image: this.stage.put(this.scene.add.image(0, 0, STILL).setOrigin(0.5, 1), DEPTH.objects), age: Infinity };
      this.mementos.set(id, shown);
      const frame = Math.floor(shown.age * this.ringFps);
      shown.age += seconds;
      shown.image.setTexture(frame < this.counts.ring ? ringKey(frame) : STILL).setPosition((x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE);
    }
    for (const [id, { image }] of this.mementos) {
      if (mementos.some((thing) => thing.id === id)) continue;
      image.destroy();
      this.mementos.delete(id);
    }
  }

  private showCalls(seconds: number): void {
    for (let i = this.calls.length - 1; i >= 0; i--) {
      const call = this.calls[i];
      if (!call) continue;
      const frame = Math.floor(call.age / CALL_FRAME);
      call.age += seconds;
      if (frame < this.counts.call) call.image.setTexture(callKey(frame));
      else {
        call.image.destroy();
        this.calls.splice(i, 1);
      }
    }
  }

  /** Bis zum nächsten `update`. */
  hidePreview(): void {
    this.ghost?.setVisible(false);
  }

  /** Durchscheinend, wie er läge. Außer Reichweite bleibt der Bildschirm frei. */
  private showPreview(art: SpoilsArt): void {
    const { ghost } = this;
    if (!ghost) return;
    const { aimedObject, nearbyTile, nearbyStorage, nearbyStation, buildPreview } = this.session.focusOf(this.session.localPlayer);
    const step = buildPreview?.problem === "tooFar" || aimedObject || nearbyTile?.isAimed || nearbyStorage?.isAimed || nearbyStation?.isAimed ? undefined : buildPreview?.step;
    ghost.setVisible(step !== undefined);
    if (!step) return;
    const pictures = this.picturesOf(art, step.fields, ANY_DROP);
    this.hang(ghost, step, pictures, pictures.raise.at(-1) ?? "");
    const isRefused = Boolean(buildPreview?.problem);
    ghost.setAlpha(isRefused ? GHOST_ALPHA * 0.6 : GHOST_ALPHA).setTint(isRefused ? REFUSED : 0xffffff);
  }
}
