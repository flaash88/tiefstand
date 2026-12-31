import type * as Phaser from "phaser";
import { TILE_SIZE, type ActorId, type ArtProvider, type GadgetPreview, type PlayerId, type PlayerState, type Vec2, type WedgeState } from "../../contracts";
import type { GameSession } from "../../core/soloSession";
import { strandedOf } from "../../core/stranded";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { clampFrame, RAISED_FROM, ropePath, SET_SECONDS, wedgeFrame, type WedgeMotion } from "./gadgetLook";

const ROPE = "gadget-rope";
const wedgeKey = (list: "fold" | "raise", frame: number) => `gadget-wedge-${list}-${frame}`;
const clampKey = (list: "bite" | "slip", frame: number) => `gadget-clamp-${list}-${frame}`;
/** Hell wie die Schrift, so zeigt auch das Bauen, was entstünde. */
const GUIDE = 0xf3ead4;
const SHADE = 0x1d1a22;
const REFUSED = 0xe8a898;
const GHOST_ALPHA = 0.5;
/** So weit vor der Kante beißt sie sich fest, in Bildpunkten der Welt. */
const INLAND = 5;
const inPixels = ({ x, y }: Vec2): Vec2 => ({ x: x * TILE_SIZE, y: y * TILE_SIZE });
/** Hier läuft die Leine über die Hüfte, von den Füßen aus. */
const AT_HIP: Vec2 = { x: 0, y: -12 };
/** Abstand der Striche der Vorschau, in Bildpunkten der Welt, und so viele gibt es höchstens. */
const DASH = 6;
const DASHES = 40;

const inlandOf = ({ at, to }: { readonly at: Vec2; readonly to: Vec2 }) => (at.x < to.x ? -INLAND : INLAND);

interface ShownWedge {
  readonly image: Phaser.GameObjects.Image;
  motion: WedgeMotion;
  /** Wo er stand. Steht er plötzlich woanders, hat ihn sein Besitzer neu aufgestellt. */
  spot: number;
}
interface ShownRope {
  readonly clamp: Phaser.GameObjects.Image;
  /** Bis zur Kante, und von dort zur Figur oder zum Tier. */
  readonly lines: readonly Phaser.GameObjects.TileSprite[];
  age: number;
}

/** Zeigt Hangklemme und Prallkeil: was steht, was hält und was ein Klick gerade täte. */
export class GadgetLayer {
  private readonly wedges = new Map<string, ShownWedge>();
  /** Je Tier an der Leine und je Figur, die sich abseilt, eine Klemme mit Leine. */
  private readonly ropes = new Map<string, ShownRope>();
  private readonly feet = new Map<PlayerId, Vec2>();
  private readonly ghost: Phaser.GameObjects.Image | null = null;
  private readonly dashes: (readonly Phaser.GameObjects.Rectangle[])[] = [];
  private readonly frames = { fold: 0, raise: 0, bite: 0, slip: 0 };
  /** Was beim Laden schon dasteht, stellt sich nicht noch einmal auf. */
  private isFresh = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly middleOf: (actor: ActorId) => Vec2 | undefined,
    private readonly art: ArtProvider["gadgets"],
  ) {
    if (!art) return;
    const { fold, raise } = art.drawWedge();
    const { bite, slip } = art.drawClamp();
    this.frames = { fold: fold.length, raise: raise.length, bite: bite.length, slip: slip.length };
    fold.forEach((image, i) => addTexture(scene.textures, wedgeKey("fold", i), image));
    raise.forEach((image, i) => addTexture(scene.textures, wedgeKey("raise", i), image));
    bite.forEach((image, i) => addTexture(scene.textures, clampKey("bite", i), image));
    slip.forEach((image, i) => addTexture(scene.textures, clampKey("slip", i), image));
    addTexture(scene.textures, ROPE, art.drawRope());
    this.ghost = stage.put(scene.add.image(0, 0, clampKey("bite", 0)).setOrigin(0.5, 1).setVisible(false), DEPTH.target);
  }

  /** An diesem Keil ist gerade etwas abgeprallt. `fromX`: Von dort kam es. */
  fold(id: string, fromX: number): void {
    const wedge = this.wedges.get(id);
    if (!wedge) return;
    wedge.motion = { kind: "fold", age: 0 };
    wedge.image.setFlipX(fromX * TILE_SIZE > wedge.image.x);
  }

  /** Merkt sich, wo die Figur in diesem Bild steht. */
  follow({ id }: PlayerState, feet: Vec2): void {
    this.feet.set(id, feet);
  }

  update(seconds: number): void {
    if (!this.art) return;
    this.showWedges(seconds);
    this.showRopes(seconds);
    this.showPreview(this.session.focusOf(this.session.localPlayer).gadgetPreview ?? null);
    this.isFresh = false;
  }

  private showWedges(seconds: number): void {
    const wedges = (this.session.state.placed ?? []).filter((thing): thing is WedgeState => thing.kind === "wedge");
    for (const wedge of wedges) {
      const { id, x, y, isFlat } = wedge;
      const shown = this.wedges.get(id) ?? this.addWedge(id);
      const spot = x * 10_000 + y;
      if (this.isFresh) shown.motion = { kind: isFlat ? "fold" : "raise", age: Infinity };
      else if (shown.spot !== spot) shown.motion = { kind: "raise", age: 0 };
      else if (isFlat !== (shown.motion.kind === "fold")) shown.motion = isFlat ? { kind: "fold", age: 0 } : { kind: "raise", age: RAISED_FROM * SET_SECONDS };
      else shown.motion = { ...shown.motion, age: shown.motion.age + seconds };
      shown.spot = spot;
      const { list, frame } = wedgeFrame(shown.motion, this.raisedShare(wedge), this.frames);
      shown.image.setTexture(wedgeKey(list, frame)).setPosition((x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE);
    }
    for (const [id, { image }] of this.wedges) {
      if (wedges.some((wedge) => wedge.id === id)) continue;
      image.destroy();
      this.wedges.delete(id);
    }
  }

  /** So weit hat ihn jemand schon aufgerichtet, 0 bis 1. */
  private raisedShare({ item, raisingSeconds }: WedgeState): number {
    const def = this.session.content.items.find(({ id }) => id === item);
    return def?.kind === "gadget" && def.use.kind === "wedge" ? raisingSeconds / def.use.raiseSeconds : 0;
  }

  private addWedge(id: string): ShownWedge {
    const image = this.stage.put(this.scene.add.image(0, 0, wedgeKey("raise", 0)).setOrigin(0.5, 1), DEPTH.bundles);
    const wedge: ShownWedge = { image, motion: { kind: "raise", age: 0 }, spot: Number.NaN };
    this.wedges.set(id, wedge);
    return wedge;
  }

  private showRopes(seconds: number): void {
    const { state } = this.session;
    const { eye, depth } = this.art?.drawClamp() ?? { eye: { x: 0, y: 0 }, depth: 0 };
    const seen = new Set<string>();
    /** `at` und `end` in Bildpunkten der Welt. `corner`: Um diese Kante läuft die Leine. */
    const show = (key: string, at: Vec2, end: Vec2, corner: Vec2 | null, secondsLeft: number) => {
      seen.add(key);
      const shown = this.ropes.get(key) ?? this.addRope(key);
      shown.age += seconds;
      const { list, frame } = clampFrame(shown.age, secondsLeft, this.frames);
      const side = end.x < at.x ? -1 : 1;
      shown.clamp.setTexture(clampKey(list, frame)).setFlipX(side < 0).setPosition(this.snap(at.x), this.snap(at.y + depth));
      const path = ropePath({ x: at.x + eye.x * side, y: at.y + depth + eye.y }, end, corner);
      for (const [i, line] of shown.lines.entries()) {
        const [from, to] = [path[i], path[i + 1]];
        line.setVisible(from !== undefined && to !== undefined);
        if (from && to) line.setPosition(from.x, from.y).setSize(Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 3).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
      }
    };
    for (const { id, leash, position } of strandedOf(state)) {
      if (leash) show(`leash-${id}`, inPixels(leash.at), inPixels(this.middleOf(id) ?? position), null, leash.secondsLeft);
    }
    for (const { id, rope, position, facing, pose } of state.players) {
      if (!rope) continue;
      const [edge, feet] = [inPixels(rope.at), inPixels(this.feet.get(id) ?? position)];
      // Bis über die Kante geht sie noch und hat die Leine an der Hüfte.
      const hand = pose === "climb" && this.art ? this.art.ropeHand : AT_HIP;
      const outward = rope.at.x < rope.to.x ? 1 : -1;
      show(`rope-${id}`, { x: edge.x + inlandOf(rope), y: edge.y }, { x: feet.x + (facing === "left" ? -hand.x : hand.x), y: feet.y + hand.y }, { x: edge.x + outward, y: edge.y - 1 }, Infinity);
    }
    for (const [key, { clamp, lines }] of this.ropes) {
      if (seen.has(key)) continue;
      for (const thing of [clamp, ...lines]) thing.destroy();
      this.ropes.delete(key);
    }
  }

  private addRope(key: string): ShownRope {
    const lines = [0, 1].map(() => this.stage.put(this.scene.add.tileSprite(0, 0, 1, 3, ROPE).setOrigin(0, 0.5), DEPTH.figures + 0.2));
    const clamp = this.stage.put(this.scene.add.image(0, 0, clampKey("bite", 0)).setOrigin(0.5, 1), DEPTH.figures + 0.3);
    const rope: ShownRope = { clamp, lines, age: this.isFresh ? Infinity : 0 };
    this.ropes.set(key, rope);
    return rope;
  }

  /** Durchscheinend, was ein Klick täte. Außer Reichweite und solange der eigene Keil umgeklappt liegt, bleibt der Bildschirm frei. */
  private showPreview(preview: GadgetPreview | null): void {
    const { ghost } = this;
    if (!ghost) return;
    for (const dash of this.dashes.flat()) dash.setVisible(false);
    const isShown = preview !== null && !(preview.kind === "wedge" && (preview.problem === "tooFar" || preview.problem === "fallen"));
    ghost.setVisible(isShown);
    if (!isShown) return;
    if (preview.kind === "wedge") {
      const { at, problem } = preview;
      ghost.setTexture(wedgeKey("raise", this.frames.raise - 1)).setPosition((at.x + 0.5) * TILE_SIZE, (at.y + 1) * TILE_SIZE);
      ghost.setAlpha(problem ? GHOST_ALPHA * 0.6 : GHOST_ALPHA).setTint(problem ? REFUSED : 0xffffff);
      return;
    }
    ghost.setTexture(clampKey("bite", 0)).setAlpha(0.7).clearTint().setPosition(this.snap(preview.at.x * TILE_SIZE + (preview.kind === "rope" ? inlandOf(preview) : 0)), this.snap(preview.at.y * TILE_SIZE + 3));
    if (preview.kind === "rope") this.dash({ x: preview.to.x, y: preview.at.y }, preview.to);
    else this.dash({ x: preview.at.x, y: preview.at.y - 0.3 }, this.middleOf(preview.actor) ?? preview.at);
  }

  /** Eine gestrichelte Linie. */
  private dash(from: Vec2, to: Vec2): void {
    const [dx, dy] = [(to.x - from.x) * TILE_SIZE, (to.y - from.y) * TILE_SIZE];
    const count = Math.min(DASHES, Math.floor(Math.hypot(dx, dy) / DASH));
    for (let i = 0; i < count; i++) {
      // Dunkel darunter, sonst verliert sich der Strich vor dem hellen Himmel.
      const pair = (this.dashes[i] ??= [
        this.stage.put(this.scene.add.rectangle(0, 0, 4, 2, SHADE, 0.55), DEPTH.target),
        this.stage.put(this.scene.add.rectangle(0, 0, 3, 1, GUIDE), DEPTH.target + 0.01),
      ]);
      const share = (i + 0.5) / count;
      for (const dash of pair) dash.setVisible(true).setPosition(from.x * TILE_SIZE + dx * share, from.y * TILE_SIZE + dy * share).setRotation(Math.atan2(dy, dx));
    }
  }
}
