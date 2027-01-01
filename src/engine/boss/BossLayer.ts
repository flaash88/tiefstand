import type * as Phaser from "phaser";
import { STEP_SECONDS, TILE_SIZE, type ArtProvider, type BossArt, type BossDef, type BossObject, type BossState, type BossStonesArt, type ObjectId, type Vec2 } from "../../contracts";
import { landingOf } from "../../core/bossFighting";
import { bossObjects, boxesOf, findBoss, homeOf, setupOf, type Box } from "../../core/bossState";
import { peacefulBosses, type PeacefulBoss } from "../../core/peaceful";
import type { GameSession } from "../../core/soloSession";
import type { AheadPainter } from "../ahead";
import { DEPTH } from "../depth";
import { DUST } from "../fight/colors";
import type { Burst } from "../fight/Particles";
import { recoilAt } from "../fight/recoil";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import type { BossSprites } from "./bossEffects";
import { isLyingIn, LEAVE_SECONDS, likelyPictures, pictureOf, poseInSea, type BossPicture, type SeaState } from "./bossLook";
import { fallAt, visibleFrom } from "./falling";
import { createFrameStore, type FrameStore } from "./frameStore";
import * as simple from "./stonePictures";

/** Ist die Figur näher als so viele Felder, wird er gemalt. Etwas früher beginnt das Vorbereiten. */
const SHOWN_WITHIN = 60;
const PREPARED_WITHIN = 90;
/** So viele Bilder von ihm bleiben im Speicher, siehe `createFrameStore`. */
const KEPT_FRAMES = 260;
/** So nah muss jemand sein, damit er im Meer herausschaut. */
const LOOKS_WITHIN = 7;
/** Bewegt er sich in einem Schritt weiter, wurde er versetzt und gleitet nicht dorthin. */
const TELEPORT_DISTANCE = 2;
/** So viele Felder geht er noch weiter, bis man ihn nicht mehr sieht. */
const LEAVES_AHEAD = 1.5;
const COMPANY_FPS = 16;
/** So oft in der Sekunde staubt es, wenn er rollt. */
const DUST_PER_SECOND = 26;

const ROCK = "boss-stein";
const PILLAR_WIDTH_FIELDS = 2;
const SIMPLE_STONES: BossStonesArt = { pillar: simple.drawPillar, stump: simple.drawStump, rock: simple.drawRock, warning: simple.drawWarning };

type Image = Phaser.GameObjects.Image;

interface Shown {
  readonly sprite: Image;
  readonly danger: Image;
  readonly wreck: Image;
  readonly company: Image;
  readonly pillars: readonly { readonly whole: Image; readonly stump: Image; readonly warning: Image }[];
  readonly rocks: { readonly rock: Image; readonly warning: Image }[];
  before: Vec2;
  now: Vec2;
  way: number;
  /** Woran man erkennt, dass er etwas Neues tut. */
  doing: string;
  elapsed: number;
  wasLying: boolean;
  pose: string;
  rollFrame: number;
  sea: SeaState;
  sinceHit: number;
  recoil: { readonly side: number; age: number };
  /** Seit wann er tut, was er gerade tut. */
  sinceBegun: number;
  /** Wo er gerade gezeigt wird, in Feldern. */
  at: Vec2;
  /** So lag der Rumpf, als er brach. */
  wreckFlip: boolean | null;
  /** Was er bald braucht, und wofür das gilt. */
  wishes: { readonly key: string; readonly pictures: readonly BossPicture[] };
}

interface Stores {
  readonly art: BossArt;
  readonly frames: FrameStore;
  readonly company: FrameStore | null;
}

/** Zeigt den Boss, im Meer wie im Kampf, dazu Säulen, fallende Steine und die Reste seines Hauses. */
export class BossLayer implements BossSprites {
  private readonly shown = new Map<ObjectId, Shown>();
  /** Malen voraus, was die Bosse in der Nähe bald brauchen. Gilt bis zum nächsten `update`. */
  painters: AheadPainter[] = [];
  private readonly stores = new Map<BossDef["behavior"], Stores>();
  private seenTick = -1;
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly arts: NonNullable<ArtProvider["bosses"]>,
    private readonly burst: (burst: Burst) => void,
  ) {}

  flinch(id: ObjectId, side: number, isHurt: boolean): void {
    const shown = this.shown.get(id);
    if (!shown) return;
    shown.recoil = { side, age: 0 };
    if (isHurt) shown.sinceHit = 0;
  }

  boxOf(id: ObjectId): Box | undefined {
    const boss = findBoss(this.session.state, id);
    const def = setupOf(this.session.content, id)?.def;
    if (!boss || !def) return undefined;
    return boxesOf(def, { ...boss, position: this.shown.get(id)?.at ?? boss.position }).body;
  }

  /** Merkt sich, wo er vor dem nächsten Rechenschritt steht. */
  remember(): void {
    for (const { id, position } of this.session.state.bosses ?? []) {
      const shown = this.shown.get(id);
      if (shown) shown.before = position;
    }
  }

  update(seconds: number, blend: number): void {
    const { content, state, world, localPlayer } = this.session;
    this.painters = [];
    const objects = bossObjects(content);
    const feet = state.players.find(({ id }) => id === localPlayer)?.position;
    if (objects.length === 0 || !feet) return;
    this.seconds += seconds;
    const isNewStep = state.tick !== this.seenTick;
    this.seenTick = state.tick;
    const peaceful = peacefulBosses(content, state, world);
    for (const object of objects) {
      const def = setupOf(content, object.id)?.def;
      const stores = def && this.storesOf(def);
      if (!def || !stores) continue;
      const boss = findBoss(state, object.id);
      const calm = peaceful.find(({ id }) => id === object.id);
      const { x, y } = boss?.position ?? calm?.position ?? homeOf(object);
      const distance = Math.hypot(feet.x - x, feet.y - y);
      if (distance > PREPARED_WITHIN) {
        this.hide(object.id);
        continue;
      }
      const shown = this.shown.get(object.id) ?? this.add(object, { x, y }, stores.art.stones);
      if (distance > SHOWN_WITHIN) this.hide(object.id);
      else {
        this.showStones(object, def, boss, shown, blend, stores.art.stones);
        if (boss) this.showFighting(boss, def, stores, shown, { seconds, blend, isNewStep });
        else if (calm) this.showCalm(calm, stores, shown, seconds);
        else for (const image of [shown.sprite, shown.danger, shown.company, shown.wreck]) image.setVisible(false);
      }
      this.painters.push(() => stores.frames.paintNext(this.wishesOf(boss, def, stores, shown)));
    }
  }

  private showFighting(boss: BossState, def: BossDef, { art, frames }: Stores, shown: Shown, { seconds, blend, isNewStep }: { readonly seconds: number; readonly blend: number; readonly isNewStep: boolean }): void {
    const { action, facing, position } = boss;
    const doing = [boss.mode, boss.section, action.phase, action.attack].join();
    if (doing !== shown.doing || action.elapsedSeconds < shown.elapsed) {
      shown.sinceBegun = shown.doing === "" ? Infinity : 0;
      shown.doing = doing;
      shown.way = 0;
      shown.wasLying = isLyingIn(shown.pose);
    }
    shown.elapsed = action.elapsedSeconds;
    if (isNewStep) {
      const step = (position.x - shown.now.x) * (facing === "left" ? -1 : 1);
      shown.way += Math.abs(step) > TELEPORT_DISTANCE ? 0 : step;
      shown.now = position;
    }
    const picture = pictureOf(boss, def, { sinceHit: shown.sinceHit, seconds: this.seconds, way: shown.way, wasLying: shown.wasLying, impactFrame: shown.rollFrame, sinceBegun: shown.sinceBegun }, art.frames);
    shown.sinceHit += seconds;
    shown.sinceBegun += seconds;
    shown.recoil.age += seconds;
    shown.company.setVisible(false);
    if (picture) {
      const from = Math.hypot(position.x - shown.before.x, position.y - shown.before.y) > TELEPORT_DISTANCE ? position : shown.before;
      shown.at = { x: from.x + (position.x - from.x) * blend, y: from.y + (position.y - from.y) * blend };
      if (boss.mode === "settled" && boss.fate === "release") this.leave(shown, facing === "left" ? -1 : 1);
      this.place(shown, frames, picture, facing === "left", recoilAt(shown.recoil.age, shown.recoil.side));
      if (picture.look.pose === "roll") this.raiseDust(shown, facing === "left" ? 1 : -1, seconds);
    } else for (const image of [shown.sprite, shown.danger]) image.setVisible(false);
    this.showWreck(boss, frames, shown, picture);
  }

  private showCalm({ position, facing, pose }: PeacefulBoss, { art, frames, company }: Stores, shown: Shown, seconds: number): void {
    shown.way += Math.abs(position.x - shown.now.x) > TELEPORT_DISTANCE ? 0 : Math.abs(position.x - shown.now.x);
    shown.now = position;
    shown.at = position;
    const isWatched = this.session.state.players.some(({ position: { x, y } }) => Math.hypot(x - position.x, y - position.y) < LOOKS_WITHIN);
    const { state, ...picture } = poseInSea(pose, isWatched, shown.sea, this.seconds, seconds, shown.way, art.frames);
    shown.sea = state;
    this.place(shown, frames, picture, facing === "left", 0);
    shown.wreck.setVisible(false);
    if (!company || !art.company) return;
    const { image } = company.show(picture.look, Math.floor(this.seconds * COMPANY_FPS) % art.company.frames);
    shown.company.setTexture(image).setOrigin(0.5, 1).setPosition(shown.sprite.x, shown.sprite.y).setVisible(true);
  }

  private place(shown: Shown, frames: FrameStore, { look, index }: BossPicture, isFlipped: boolean, shift: number): void {
    const { image, danger } = frames.show(look, index);
    const [x, y] = [this.snap(shown.at.x * TILE_SIZE + shift), this.snap(shown.at.y * TILE_SIZE)];
    shown.sprite.setTexture(image).setOrigin(0.5, 1).setPosition(x, y).setFlipX(isFlipped).setVisible(true);
    shown.danger.setVisible(danger !== undefined);
    if (danger !== undefined) shown.danger.setTexture(danger).setOrigin(0.5, 1).setPosition(x, y).setFlipX(isFlipped);
    shown.pose = look.pose;
    if (look.pose === "roll") shown.rollFrame = index;
  }

  private showWreck({ wreckX, position, facing }: BossState, frames: FrameStore, shown: Shown, picture: BossPicture | null): void {
    const isThere = wreckX !== undefined;
    if (!isThere) shown.wreckFlip = null;
    else shown.wreckFlip ??= facing === "left";
    // Beim Brechen gehören die Stücke noch zu seinem eigenen Bild.
    const isVisible = isThere && picture?.look.pose !== "burst";
    shown.wreck.setVisible(isVisible);
    if (!isVisible) return;
    const { image } = frames.show({ pose: "wreck", inSea: false, crust: "none", wet: false, hurt: false }, 0);
    shown.wreck.setTexture(image).setOrigin(0.5, 1).setPosition(this.snap(wreckX * TILE_SIZE), this.snap(position.y * TILE_SIZE)).setFlipX(shown.wreckFlip === true);
  }

  private raiseDust({ at }: Shown, behind: number, seconds: number): void {
    if (Math.random() > DUST_PER_SECOND * seconds) return;
    this.burst({ at: { x: at.x + behind * 1.5, y: at.y - 0.1 }, count: 2, colors: DUST, velocity: { x: behind * 2, y: -1.5 }, spread: 1.5, seconds: 0.55, size: 2, weight: 0 });
  }

  /** Er geht einfach weiter ins Wasser, bis man ihn nicht mehr sieht. */
  private leave(shown: Shown, side: number): void {
    const share = Math.min(1, shown.sinceBegun / LEAVE_SECONDS);
    shown.at = { x: shown.at.x + side * LEAVES_AHEAD * share, y: shown.at.y };
    shown.sprite.setAlpha(Math.min(1, 2.2 * (1 - share)));
  }

  /** Säulen stehen schon, solange das Meer noch da ist. Was sich löst, rieselt erst und warnt am Boden, dann fällt es. */
  private showStones(object: BossObject, def: BossDef, boss: BossState | undefined, shown: Shown, blend: number, stones?: BossStonesArt): void {
    const { world } = this.session;
    const top = object.arena.y * TILE_SIZE;
    const total = def.rocks?.fallSeconds ?? 1;
    const fallOf = (secondsLeft: number) => fallAt(Math.max(0, secondsLeft - blend * STEP_SECONDS), total);
    const falling = boss?.rocks ?? [];
    for (const [index, { whole, stump, warning }] of shown.pillars.entries()) {
      const stands = boss?.pillars[index] ?? true;
      const coming = falling.find(({ pillar }) => pillar === index);
      whole.setVisible(stands || coming !== undefined);
      stump.setVisible(!stands);
      warning.setVisible(coming !== undefined);
      if (!coming) {
        whole.setCrop().setY(this.snap(homeOf(object).y * TILE_SIZE));
        continue;
      }
      const { share, warning: strength } = fallOf(coming.secondsLeft);
      const hidden = visibleFrom(whole.height, share);
      whole.setCrop(0, hidden, whole.width, whole.height - hidden).setY(this.snap(homeOf(object).y * TILE_SIZE - hidden));
      warning.setAlpha(strength);
    }
    const loose = falling.filter(({ pillar }) => pillar === undefined);
    while (shown.rocks.length < loose.length) shown.rocks.push(this.addRock(def, shown.rocks.length, stones));
    for (const [index, { rock, warning }] of shown.rocks.entries()) {
      const found = loose[index];
      rock.setVisible(found !== undefined);
      warning.setVisible(found !== undefined);
      if (!found) continue;
      const { share, warning: strength } = fallOf(found.secondsLeft);
      const { x, y } = landingOf(world, object, found);
      const [left, bottom] = [x * TILE_SIZE, y * TILE_SIZE];
      rock.setPosition(this.snap(left), this.snap(top + rock.height / 2 + (bottom - top - rock.height) * share)).setRotation(share * (index % 2 === 0 ? 1.6 : -1.6));
      warning.setPosition(this.snap(left), this.snap(bottom)).setAlpha(strength);
    }
  }

  private wishesOf(boss: BossState | undefined, def: BossDef, { art }: Stores, shown: Shown): readonly BossPicture[] {
    const waiting: BossState | undefined = boss;
    if (!waiting) return this.calmWishes(art, shown);
    const { mode, section, attacks, bumps, wetSeconds, crust, wreckX } = waiting;
    const key = [mode, section, attacks === 0, bumps, wetSeconds > 0, crust?.hits, (crust?.brokenSeconds ?? 0) > 0, wreckX !== undefined].join();
    if (shown.wishes.key !== key) shown.wishes = { key, pictures: likelyPictures(waiting, def, art.frames) };
    return shown.wishes.pictures;
  }

  private calmWishes({ frames }: BossArt, shown: Shown): readonly BossPicture[] {
    if (shown.wishes.key === "meer") return shown.wishes.pictures;
    const look = { inSea: true, crust: "none", wet: false, hurt: false } as const;
    const pictures = ["asleep", "peek", "rise", "graze", "wander"].flatMap((pose) => Array.from({ length: frames[pose] ?? 0 }, (_, index) => ({ look: { ...look, pose }, index })));
    shown.wishes = { key: "meer", pictures };
    return pictures;
  }

  private hide(id: ObjectId): void {
    const shown = this.shown.get(id);
    if (!shown) return;
    const { sprite, danger, wreck, company, pillars, rocks } = shown;
    for (const image of [sprite, danger, wreck, company, ...pillars.flatMap(({ whole, stump, warning }) => [whole, stump, warning]), ...rocks.flatMap(({ rock, warning }) => [rock, warning])]) image.setVisible(false);
  }

  private add(object: BossObject, position: Vec2, stones = SIMPLE_STONES): Shown {
    const image = (depth: number, texture = "__DEFAULT") => this.stage.put(this.scene.add.image(0, 0, texture).setVisible(false), depth);
    const floor = homeOf(object).y * TILE_SIZE;
    const pillars = (object.pillars ?? []).map((x, index) => {
      const names = { whole: `boss-saeule-${object.id}-${index}`, stump: `boss-stumpf-${object.id}-${index}`, warning: "boss-warnung-saeule" };
      const height = floor - object.arena.y * TILE_SIZE;
      this.texture(names.whole, () => stones.pillar(height, index + 1));
      this.texture(names.stump, () => stones.stump(index + 1));
      this.texture(names.warning, () => stones.warning(PILLAR_WIDTH_FIELDS * TILE_SIZE));
      const at = (depth: number, name: string) => image(depth, name).setOrigin(0.5, 1).setPosition(this.snap(x * TILE_SIZE), this.snap(floor));
      return { whole: at(DEPTH.figures - 0.4, names.whole), stump: at(DEPTH.figures - 0.4, names.stump), warning: at(DEPTH.danger, names.warning) };
    });
    const shown: Shown = {
      wreck: image(DEPTH.figures - 0.3),
      sprite: image(DEPTH.figures - 0.2),
      company: image(DEPTH.figures - 0.15),
      danger: image(DEPTH.danger),
      pillars,
      rocks: [],
      before: position, now: position, at: position,
      way: 0, doing: "", elapsed: 0, wasLying: false, pose: "", rollFrame: 0,
      sea: { up: 0, peekSince: null },
      sinceHit: Infinity, sinceBegun: Infinity, recoil: { side: 1, age: Infinity },
      wreckFlip: null,
      wishes: { key: "", pictures: [] },
    };
    this.shown.set(object.id, shown);
    return shown;
  }

  private addRock({ rocks }: BossDef, index: number, stones = SIMPLE_STONES): Shown["rocks"][number] {
    const kind = `${ROCK}-${index % 3}`;
    this.texture(kind, () => stones.rock(index % 3));
    this.texture(`${ROCK}-warnung`, () => stones.warning((rocks?.width ?? 1) * TILE_SIZE));
    return {
      rock: this.stage.put(this.scene.add.image(0, 0, kind), DEPTH.danger + 0.1),
      warning: this.stage.put(this.scene.add.image(0, 0, `${ROCK}-warnung`).setOrigin(0.5, 1), DEPTH.danger),
    };
  }

  private texture(name: string, draw: () => Parameters<typeof addTexture>[2]): void {
    if (!this.scene.textures.exists(name)) addTexture(this.scene.textures, name, draw());
  }

  private storesOf({ behavior }: BossDef): Stores | null {
    const known = this.stores.get(behavior);
    if (known) return known;
    const art = this.arts[behavior];
    if (!art) return null;
    const { textures } = this.scene;
    const target = { add: (key: string, image: Parameters<typeof addTexture>[2]) => addTexture(textures, key, image), remove: (key: string) => void textures.remove(key) };
    const { company } = art;
    const around: BossArt | null = company ? { frames: {}, prepare: () => [][Symbol.iterator](), draw: (_, index) => ({ image: company.draw(index) }) } : null;
    const stores: Stores = {
      art,
      frames: createFrameStore(behavior, art, target, KEPT_FRAMES),
      company: around && company ? createFrameStore(`${behavior}-begleiter`, around, target, company.frames) : null,
    };
    this.stores.set(behavior, stores);
    return stores;
  }
}
