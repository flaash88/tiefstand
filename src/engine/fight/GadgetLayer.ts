import type * as Phaser from "phaser";
import { TILE_SIZE, type ActorId, type GadgetPreview, type PlayerId, type PlayerState, type Vec2, type WedgeState } from "../../contracts";
import type { GameSession } from "../../core/soloSession";
import { strandedOf } from "../../core/stranded";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { drawClamp, drawWedge } from "./gadgetPictures";

const CLAMP = "gadget-clamp";
const wedgeKey = (stand: "upright" | "half" | "flat") => `gadget-wedge-${stand}`;
const LINE = 0xd8c8a0;
/** Hell wie die Schrift, so zeigt auch das Bauen, was entstünde. */
const GUIDE = 0xf3ead4;
const SHADE = 0x1d1a22;
const REFUSED = 0xe8a898;
const GHOST_ALPHA = 0.5;
/** So klappt er um: Diese Zeit ist er halb unten. */
const FOLD_SECONDS = 0.07;
/** So lange vor dem Ende zittert die Klemme. */
const LAST_SECONDS = 1;
/** So weit vor der Kante beißt sie sich fest, in Bildpunkten der Welt. */
const INLAND = 5;
/** Abstand der Striche der Vorschau, in Bildpunkten der Welt, und so viele gibt es höchstens. */
const DASH = 6;
const DASHES = 40;

const inlandOf = ({ at, to }: { readonly at: Vec2; readonly to: Vec2 }) => (at.x < to.x ? -INLAND : INLAND);

/** Zeigt Hangklemme und Prallkeil: was steht, was hält und was ein Klick gerade täte. */
export class GadgetLayer {
  private readonly wedges = new Map<string, { readonly image: Phaser.GameObjects.Image; readonly folding: { seconds: number }; wasFlat: boolean }>();
  /** Je Tier an der Leine und je Figur, die sich abseilt, eine Klemme mit Leine. */
  private readonly ropes = new Map<string, readonly [clamp: Phaser.GameObjects.Image, line: Phaser.GameObjects.Rectangle]>();
  private readonly feet = new Map<PlayerId, Vec2>();
  private readonly ghost: Phaser.GameObjects.Image;
  private readonly dashes: (readonly Phaser.GameObjects.Rectangle[])[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly middleOf: (actor: ActorId) => Vec2 | undefined,
  ) {
    addTexture(scene.textures, CLAMP, drawClamp());
    for (const stand of ["upright", "half", "flat"] as const) addTexture(scene.textures, wedgeKey(stand), drawWedge(stand));
    this.ghost = stage.put(scene.add.image(0, 0, CLAMP).setOrigin(0.5, 1).setVisible(false), DEPTH.target);
  }

  /** Merkt sich, wo die Figur in diesem Bild steht. */
  follow({ id }: PlayerState, feet: Vec2): void {
    this.feet.set(id, feet);
  }

  update(seconds: number): void {
    this.showWedges(seconds);
    this.showRopes();
    this.showPreview(this.session.focusOf(this.session.localPlayer).gadgetPreview ?? null);
  }

  private showWedges(seconds: number): void {
    const wedges = (this.session.state.placed ?? []).filter((thing): thing is WedgeState => thing.kind === "wedge");
    for (const { id, x, y, isFlat, raisingSeconds } of wedges) {
      const shown = this.wedges.get(id) ?? this.addWedge(id, isFlat);
      if (isFlat && !shown.wasFlat) shown.folding.seconds = FOLD_SECONDS;
      shown.wasFlat = isFlat;
      shown.folding.seconds = Math.max(0, shown.folding.seconds - seconds);
      const stand = !isFlat ? "upright" : raisingSeconds > 0 || shown.folding.seconds > 0 ? "half" : "flat";
      shown.image.setTexture(wedgeKey(stand)).setPosition((x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE);
    }
    for (const [id, { image }] of this.wedges) {
      if (wedges.some((wedge) => wedge.id === id)) continue;
      image.destroy();
      this.wedges.delete(id);
    }
  }

  private addWedge(id: string, isFlat: boolean) {
    const image = this.stage.put(this.scene.add.image(0, 0, wedgeKey("upright")).setOrigin(0.5, 1), DEPTH.bundles);
    const wedge = { image, folding: { seconds: 0 }, wasFlat: isFlat };
    this.wedges.set(id, wedge);
    return wedge;
  }

  private showRopes(): void {
    const { state, content } = this.session;
    const seen = new Set<string>();
    const show = (key: string, at: Vec2, end: Vec2, shift: number) => {
      seen.add(key);
      const [clamp, line] = this.ropes.get(key) ?? this.addRope(key);
      const [x, y] = [at.x * TILE_SIZE, at.y * TILE_SIZE];
      clamp.setPosition(this.snap(x + shift), this.snap(y + 2));
      const from = { x, y: y - 3 };
      const to = { x: end.x * TILE_SIZE, y: end.y * TILE_SIZE };
      line.setPosition(from.x, from.y).setScale(Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 0.7).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
    };
    for (const { id, leash, position } of strandedOf(state)) {
      if (!leash) continue;
      const trembling = leash.secondsLeft < LAST_SECONDS ? Math.sign(Math.sin(leash.secondsLeft * 60)) : 0;
      show(`leash-${id}`, leash.at, this.middleOf(id) ?? position, trembling);
    }
    for (const { id, rope, position } of state.players) {
      if (!rope) continue;
      const feet = this.feet.get(id) ?? position;
      show(`rope-${id}`, rope.at, { x: feet.x, y: feet.y - content.tuning.player.height * 0.8 }, inlandOf(rope));
    }
    for (const [key, things] of this.ropes) {
      if (seen.has(key)) continue;
      for (const thing of things) thing.destroy();
      this.ropes.delete(key);
    }
  }

  private addRope(key: string) {
    const line = this.stage.put(this.scene.add.rectangle(0, 0, 1, 1, LINE).setOrigin(0, 0.5), DEPTH.figures + 0.2);
    const clamp = this.stage.put(this.scene.add.image(0, 0, CLAMP).setOrigin(0.5, 1), DEPTH.figures + 0.3);
    const rope = [clamp, line] as const;
    this.ropes.set(key, rope);
    return rope;
  }

  /** Durchscheinend, was ein Klick täte. Außer Reichweite und solange der eigene Keil umgeklappt liegt, bleibt der Bildschirm frei. */
  private showPreview(preview: GadgetPreview | null): void {
    for (const dash of this.dashes.flat()) dash.setVisible(false);
    const isShown = preview !== null && !(preview.kind === "wedge" && (preview.problem === "tooFar" || preview.problem === "fallen"));
    this.ghost.setVisible(isShown);
    if (!isShown) return;
    if (preview.kind === "wedge") {
      const { at, problem } = preview;
      this.ghost.setTexture(wedgeKey("upright")).setPosition((at.x + 0.5) * TILE_SIZE, (at.y + 1) * TILE_SIZE);
      this.ghost.setAlpha(problem ? GHOST_ALPHA * 0.6 : GHOST_ALPHA).setTint(problem ? REFUSED : 0xffffff);
      return;
    }
    this.ghost.setTexture(CLAMP).setAlpha(0.7).clearTint().setPosition(this.snap(preview.at.x * TILE_SIZE + (preview.kind === "rope" ? inlandOf(preview) : 0)), this.snap(preview.at.y * TILE_SIZE + 2));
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
