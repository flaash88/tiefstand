import * as Phaser from "phaser";
import { STEP_SECONDS, TILE_SIZE, type ActorId, type ArtProvider, type PixelImage, type SpeciesDef, type StrandedLook, type StrandedState, type Vec2 } from "../../contracts";
import type { GameSession } from "../../core/soloSession";
import { attackOf, isClinging, speciesOf, strandedOf } from "../../core/stranded";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { recoilAt } from "./recoil";
import { BRACE_SECONDS, braceAt, TUMBLE_SECONDS, tumbleAt, turnedAround } from "./tumble";
import { frameAt, keyOf, likelyLooks, lookOf, stingAt } from "./strandedLook";
import { drawOutline, drawSting, STING_FRAMES } from "./strandedPictures";

/** Bewegt er sich in einem Schritt weiter, wurde er versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;
/** So lange verblasst, wer besiegt ist. */
const FADE_SECONDS = 0.28;
/** In dieser Farbe verglüht er. Weiß gehört der Gefahr. */
const AFTERGLOW = 0xffd9a8;
/** Langsamer als so viele Felder pro Sekunde steht er. */
const STANDING = 0.15;

interface Pictures {
  readonly frames: readonly string[];
  /** Leer: Hier droht gerade nichts. */
  readonly danger: readonly string[];
}

interface Shown {
  readonly sprite: Phaser.GameObjects.Image;
  readonly danger: Phaser.GameObjects.Image;
  /** Die Spitzen des nassen Igels. Entsteht, wenn er zum ersten Mal zusticht. */
  sting?: Phaser.GameObjects.Image;
  before: Vec2;
  now: Vec2;
  way: number;
  brokenAt: number;
  recoil: { readonly side: number; age: number };
  /** Der Haken zerrt an ihm. `side`: Dort steht die Figur. `flips`: Er stand noch und überschlägt sich. */
  tug: { readonly side: number; readonly kind: "pulled" | "braced"; flips: boolean; age: number };
  /** Rechenschritt des letzten Treffers, der ihm nichts getan hat. Dann sieht er auch nicht getroffen aus. */
  unhurtAt: number;
  /** Zuletzt gezeigte Mitte in Feldern, für Splitter. */
  middle: Vec2;
}

interface Fading {
  readonly sprite: Phaser.GameObjects.Image;
  age: number;
}

const stingTexture = ({ id }: SpeciesDef, frame: number) => `stranded-${id}-stich-${frame}`;

/** Zeigt die Gestrandeten: ein Bild in der Welt und darüber, vor Nacht und Nebel, was Gefahr anzeigt. */
export class StrandedLayer {
  private readonly shown = new Map<ActorId, Shown>();
  private readonly pictures = new Map<string, Pictures>();
  private readonly waiting: { readonly def: SpeciesDef; readonly look: StrandedLook }[] = [];
  private readonly prepared = new Set<string>();
  private fading: Fading[] = [];
  private seenTick = -1;
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly art: Pick<ArtProvider, "drawStranded" | "drawDanger">,
    /** Den hier schleift gerade der Haken über den Boden. `hasLanded`: In diesem Bild schlägt er auf. */
    private readonly dragged: (actor: StrandedState, feet: Vec2, hasLanded: boolean) => void,
  ) {}

  /** Er zuckt noch im Bild des Treffers. */
  flinch(id: ActorId, side: number): void {
    const shown = this.shown.get(id);
    if (shown) shown.recoil = { side, age: 0 };
  }

  /** Der Haken hat ihn erwischt: Es zieht ihn zur Seite `side`, oder er stemmt sich dagegen. */
  tug(id: ActorId, side: number, kind: "pulled" | "braced"): void {
    const shown = this.shown.get(id);
    if (shown) shown.tug = { side, kind, flips: false, age: 0 };
  }

  /** Er stand noch, als ihn der Haken umwarf. */
  flip(id: ActorId): void {
    const shown = this.shown.get(id);
    if (shown?.tug.age === 0) shown.tug.flips = true;
  }

  /** Dieser Treffer hat ihm nichts getan. */
  spare(id: ActorId): void {
    const shown = this.shown.get(id);
    const hitAtTick = strandedOf(this.session.state).find((actor) => actor.id === id)?.hitAtTick;
    if (shown && hitAtTick !== undefined) shown.unhurtAt = hitAtTick;
  }

  /** Seine Kruste ist eben gebrochen. */
  crack(id: ActorId): void {
    const shown = this.shown.get(id);
    if (shown) shown.brokenAt = this.session.state.tick;
  }

  /** Besiegt: Sein letztes Bild leuchtet auf und verblasst. */
  vanish(id: ActorId): void {
    const shown = this.shown.get(id);
    if (!shown) return;
    shown.danger.destroy();
    shown.sting?.destroy();
    shown.sprite.setTint(AFTERGLOW).setTintMode(Phaser.TintModes.FILL);
    this.fading.push({ sprite: shown.sprite, age: 0 });
    this.shown.delete(id);
  }

  middleOf(id: ActorId): Vec2 | undefined {
    return this.shown.get(id)?.middle;
  }

  /** Merkt sich, wo alle vor dem nächsten Rechenschritt stehen. */
  remember(): void {
    for (const actor of strandedOf(this.session.state)) {
      const shown = this.shown.get(actor.id);
      if (shown) shown.before = actor.position;
    }
  }

  update(seconds: number, blend: number): void {
    this.seconds += seconds;
    const { state, world, content } = this.session;
    const isNewStep = state.tick !== this.seenTick;
    this.seenTick = state.tick;
    const actors = strandedOf(state);
    for (const actor of actors) {
      const def = speciesOf(content, actor);
      if (!def) continue;
      this.prepare(def, actor.mark);
      const shown = this.shown.get(actor.id) ?? this.add(actor);
      if (isNewStep) {
        const step = (actor.position.x - shown.now.x) * (actor.facing === "left" ? -1 : 1);
        shown.way += Math.abs(step) > TELEPORT_DISTANCE ? 0 : step;
        shown.now = actor.position;
      }
      shown.recoil.age += seconds;
      const { tug } = shown;
      const wasPulled = tug.kind === "pulled" && tug.age < TUMBLE_SECONDS;
      tug.age += seconds;
      this.place(actor, def, shown, blend, isClinging(actor, def, world));
      if (wasPulled && seconds > 0) this.dragged(actor, { x: shown.middle.x, y: shown.middle.y + def.height / 2 }, tug.age >= TUMBLE_SECONDS);
    }
    for (const [id, { sprite, danger, sting }] of this.shown) {
      if (actors.some((actor) => actor.id === id)) continue;
      sprite.destroy();
      danger.destroy();
      sting?.destroy();
      this.shown.delete(id);
    }
    this.fading = this.fading.filter((gone) => {
      gone.age += seconds;
      gone.sprite.setAlpha(Math.max(0, 1 - gone.age / FADE_SECONDS));
      if (gone.age >= FADE_SECONDS) gone.sprite.destroy();
      return gone.age < FADE_SECONDS;
    });
    this.paintNext();
  }

  private place(actor: StrandedState, def: SpeciesDef, shown: Shown, blend: number, hangs: boolean): void {
    const { tick } = this.session.state;
    const since = (at: number | undefined) => (at === undefined ? Infinity : (tick - at) * STEP_SECONDS);
    const { before, sprite, danger } = shown;
    const to = actor.position;
    const from = Math.hypot(to.x - before.x, to.y - before.y) > TELEPORT_DISTANCE ? to : before;
    const at = { x: from.x + (to.x - from.x) * blend, y: from.y + (to.y - from.y) * blend };
    const isMoving = Math.abs(to.x - from.x) / STEP_SECONDS > STANDING;
    // Der Treffer selbst zählt schon als vergangen, sobald der Schritt fertig ist, darum ein Schritt weniger.
    const look = lookOf(actor, { isMoving, isClinging: hangs, sinceHit: actor.hitAtTick === shown.unhurtAt ? Infinity : since(actor.hitAtTick) - STEP_SECONDS, sinceBroken: since(shown.brokenAt) - STEP_SECONDS }, def.behavior);
    const { frames, danger: glowing } = this.picturesOf(def, look);
    const frame = frameAt(look, def, { action: actor.action, way: shown.way, seconds: this.seconds }, frames.length);

    const { tug } = shown;
    const isLying = look.phase === "down";
    const { lift, turn } = tumbleAt(tug.kind === "pulled" && isLying ? tug.age : Infinity, tug.side);
    const flipped = tug.flips ? turn : 0;
    const shift = turnedAround(flipped, (def.height * TILE_SIZE) / 2);
    const brace = braceAt(tug.kind === "braced" && !isLying ? tug.age : Infinity, tug.side);
    const x = this.snap(at.x * TILE_SIZE + recoilAt(shown.recoil.age, shown.recoil.side) + brace.x + shift.x);
    const y = this.snap((hangs ? at.y - def.height : at.y) * TILE_SIZE - lift + shift.y);
    for (const image of [sprite, danger]) image.setOrigin(0.5, hangs ? 0 : 1).setPosition(x, y).setFlipX(actor.facing === "left").setRotation(flipped + brace.lean);
    sprite.setTexture(frames[frame] ?? "");
    const glow = glowing[frame];
    danger.setVisible(glow !== undefined);
    if (glow !== undefined) danger.setTexture(glow);
    this.sting(actor, def, shown, x, y);
    shown.middle = { x: at.x, y: at.y - def.height / 2 };
  }

  private sting({ action }: StrandedState, def: SpeciesDef, shown: Shown, x: number, y: number): void {
    const share = stingAt(action, def);
    shown.sting?.setVisible(share !== null);
    if (share === null) return;
    const texture = stingTexture(def, Math.min(STING_FRAMES - 1, Math.floor(share * STING_FRAMES)));
    shown.sting ??= this.stage.put(this.scene.add.image(0, 0, texture), DEPTH.danger).setOrigin(0.5, 1);
    shown.sting.setTexture(texture).setPosition(x, y);
  }

  private add({ id, position }: StrandedState): Shown {
    const [first = ""] = [...this.pictures.values()][0]?.frames ?? [];
    const sprite = this.stage.put(this.scene.add.image(0, 0, first), DEPTH.figures - 0.1);
    const danger = this.stage.put(this.scene.add.image(0, 0, first), DEPTH.danger).setVisible(false);
    const shown: Shown = { sprite, danger, before: position, now: position, way: 0, brokenAt: -Infinity, recoil: { side: 1, age: Infinity }, tug: { side: 1, kind: "braced", flips: false, age: BRACE_SECONDS }, unhurtAt: -1, middle: position };
    this.shown.set(id, shown);
    return shown;
  }

  /** Ein Zustand kostet einige Millisekunden. Darum entsteht je Bild einer, lange bevor ihn jemand braucht. */
  private prepare(def: SpeciesDef, mark?: string): void {
    const name = `${def.id}-${mark ?? ""}`;
    if (this.prepared.has(name)) return;
    this.prepared.add(name);
    if (!this.scene.textures.exists(stingTexture(def, 0)) && def.behavior === "roll" && def.wetAttack) {
      for (const [i, image] of drawSting(def, attackOf(def, { wet: true }).reach).entries()) addTexture(this.scene.textures, stingTexture(def, i), image);
    }
    this.waiting.push(...likelyLooks(def, mark).map((look) => ({ def, look })));
    // Das allererste Bild muss sofort da sein.
    const [first] = this.waiting;
    if (first && this.pictures.size === 0) this.picturesOf(first.def, first.look);
  }

  private paintNext(): void {
    for (let next = this.waiting.shift(); next; next = this.waiting.shift()) {
      if (this.pictures.has(keyOf(next.def.id, next.look))) continue;
      this.picturesOf(next.def, next.look);
      return;
    }
  }

  private picturesOf(def: SpeciesDef, look: StrandedLook): Pictures {
    const key = keyOf(def.id, look);
    const known = this.pictures.get(key);
    if (known) return known;
    const store = (images: readonly PixelImage[], name: string) =>
      images.map((image, i) => {
        const texture = `${key}-${name}-${i}`;
        addTexture(this.scene.textures, texture, image);
        return texture;
      });
    const painted = this.art.drawStranded?.(def, look) ?? [];
    const outlines = painted.length > 0 ? null : drawOutline(def, look);
    const pictures: Pictures = {
      frames: store(outlines?.map(({ picture }) => picture) ?? painted, "bild"),
      danger: store(outlines?.flatMap(({ danger }) => danger ?? []) ?? this.art.drawDanger?.(def, look) ?? [], "gefahr"),
    };
    this.pictures.set(key, pictures);
    return pictures;
  }
}
