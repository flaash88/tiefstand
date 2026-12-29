import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type EffectKind, type GadgetDef, type GameContent, type HarpoonState, type PlayerId, type PlayerState, type ProjectileState, type Vec2, type WeaponDef } from "../../contracts";
import { gadgetOf, handOf, weaponInHand } from "../../core/fighter";
import type { GameSession } from "../../core/soloSession";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { bodyShift, heldPose } from "./heldPose";
import { EffectLayer } from "./EffectLayer";
import { Particles, type Burst } from "./Particles";
import { drawGlow, drawSpit, heldPicture } from "./pictures";
import { recoilAt } from "./recoil";

const SPIT = "spit";
const GLOW = "danger-glow";
const GHOSTS = 4;
const GHOST_SECONDS = 0.22;
/** Abstand der Punkte auf der Flugbahn, in Feldern. */
const DOT_EVERY = 0.45;
const DOTS = 26;
/** So lange zittert das Bild nach einem schweren Schlag. */
const SHAKE_SECONDS = 0.2;
const HURT_SECONDS = 0.18;
/** Ein Treffer hält das Bild so lange an, der letzte doppelt. Siehe SPIELBUCH.md, Abschnitt 4. */
const HIT_STOP_SECONDS = 0.05;
/** So viele Schweife zieht eine Waffe höchstens hinter sich her. */
const TRAIL = 9;
const TRAIL_SECONDS = 0.12;

const STONE = [0xd8d2c0, 0xa79f8e, 0x716a60];
const DUST = [0xcfc6b0, 0xb4ab98];
const WATER = [0xbfeaf0, 0x7cc4d4, 0xffffff];
const SLIME = [0xcee896, 0x8ebe78, 0x548058];
const PAIN = [0xffffff, 0xf0b0a0, 0xc8564a];

interface Ghost {
  readonly image: Phaser.GameObjects.Image;
  age: number;
}

interface Trail {
  readonly shape: Phaser.GameObjects.Rectangle;
  age: number;
}

interface Shot {
  readonly image: Phaser.GameObjects.Image;
  /** Der Schein um alles, was die Figur treffen kann. */
  readonly glow: Phaser.GameObjects.Image | null;
}

interface Shown {
  readonly held: Phaser.GameObjects.Image;
  readonly line: Phaser.GameObjects.Rectangle;
  readonly ghosts: readonly Ghost[];
  nextGhost: number;
  ghostWait: number;
  hurtSeconds: number;
  /** Rückstoß: Seite, zu der es sie schiebt, und Zeit seit dem Treffer. */
  recoil: { readonly side: number; age: number };
}

/**
 * Zeigt Waffe, Schwung, Geschosse, Güsse und Treffer. Schlicht gehalten, damit sich die Figur beurteilen lässt. Die Bilder von
 * Mira (M13) lösen Waffe und Haltung später ab, Teilchen und Leine bleiben.
 */
export class FightLayer {
  private readonly figures = new Map<PlayerId, Shown>();
  private readonly shots = new Map<string, Shot>();
  private readonly known = new Set<string>();
  private readonly dots: readonly Phaser.GameObjects.Rectangle[];
  private readonly puddles: Phaser.GameObjects.Rectangle[] = [];
  private readonly trail: readonly Trail[];
  private nextTrail = 0;
  private readonly particles: Particles;
  private readonly effects: EffectLayer;
  private shakeLeft = 0;
  private shakeStrength = 0;
  private readonly content: GameContent;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly wantsLessMotion: () => boolean,
    art: ArtProvider,
    private readonly hold: (seconds: number) => void,
  ) {
    this.content = session.content;
    this.particles = new Particles(scene, stage, snap);
    this.effects = new EffectLayer(scene, stage, art, snap);
    const isFighting = this.content.tuning.combat !== undefined;
    const hidden = (color: number, depth: number, size: number) => stage.put(scene.add.rectangle(0, 0, size, size, color), depth).setVisible(false);
    this.dots = isFighting ? Array.from({ length: DOTS }, (_, i) => hidden(i % 2 === 0 ? 0xfff6df : 0x16222c, DEPTH.target, 2)) : [];
    this.trail = isFighting ? Array.from({ length: TRAIL }, () => ({ shape: hidden(0xffffff, DEPTH.particles, 2), age: Infinity })) : [];
    if (!isFighting) return;
    addTexture(scene.textures, SPIT, drawSpit());
    addTexture(scene.textures, GLOW, drawGlow());
    this.listen();
  }

  /** Ausschlag des Bilds nach einem schweren Schlag, in Bildpunkten der Welt. */
  get shake(): Vec2 {
    const strength = this.wantsLessMotion() ? 0 : this.shakeStrength * (this.shakeLeft / SHAKE_SECONDS) ** 2;
    return { x: strength * 0.6 * Math.sin(this.shakeLeft * 170), y: strength * Math.cos(this.shakeLeft * 210) };
  }

  /** So weit rückt die Figur beim Schlagen nach vorn und bei einem Treffer zurück, in Bildpunkten der Welt. */
  leanOf(player: PlayerState): number {
    const side = player.facing === "left" ? -1 : 1;
    const recoil = this.figures.get(player.id)?.recoil;
    return side * bodyShift(this.heldBy(player), player.fighter?.action ?? null) + (recoil ? recoilAt(recoil.age, recoil.side) : 0);
  }

  /** Stellt alles zur Figur `sprite`, die dieses Bild an `feet` steht. `isUpright`: Sie steht oder läuft, statt zu schwimmen oder zu klettern. */
  follow(player: PlayerState, sprite: Phaser.GameObjects.Image, feet: Vec2, isUpright: boolean, seconds: number): void {
    const { fighter } = player;
    if (!fighter) return;
    const shown = this.figures.get(player.id) ?? this.add(player.id);
    const side = player.facing === "left" ? -1 : 1;
    const hand = handOf({ ...player, position: feet }, this.content);
    const at = { x: hand.x * TILE_SIZE + side * 3 + this.leanOf(player), y: hand.y * TILE_SIZE + 1 };

    const def = this.heldBy(player);
    const pose = def && isUpright && !player.blackout && player.presence !== "gone" ? heldPose(def, fighter.action) : null;
    shown.held.setVisible(pose !== null);
    if (def && pose) {
      const { grip, image } = heldPicture(def.id);
      const [cos, sin] = [Math.cos(pose.angle), Math.sin(pose.angle)];
      shown.held
        .setTexture(this.textureOf(def.id))
        .setOrigin(grip.x / image.width, grip.y / image.height)
        .setScale(side, 1)
        .setRotation(side * pose.angle)
        .setPosition(this.snap(at.x + side * cos * pose.push), this.snap(at.y + sin * pose.push));
      const isSwinging = fighter.action?.kind === "attack" && fighter.action.phase === "strike";
      const tip = image.width - grip.x - 2 + pose.push;
      if (isSwinging) this.leaveTrail({ x: at.x + side * cos * tip, y: at.y + sin * tip });
    }

    this.showHurt(player, shown, sprite, seconds);
    this.showGhosts(player, shown, sprite, seconds);
    const harpoon = this.session.state.projectiles?.find((shot): shot is HarpoonState => shot.kind === "harpoon" && shot.player === player.id);
    shown.line.setVisible(harpoon !== undefined);
    if (harpoon) this.stretch(shown.line, at, { x: harpoon.position.x * TILE_SIZE, y: harpoon.position.y * TILE_SIZE });
  }

  /** `lapse`: Zeit seit dem letzten Bild. `ran`: so viel davon ist vergangen. Beim Stillstand zittert nur noch die Kamera. */
  update(lapse: number, ran: number, pendingSeconds: number): void {
    this.shakeLeft = Math.max(0, this.shakeLeft - lapse);
    const seconds = ran;
    for (const { recoil } of this.figures.values()) recoil.age += seconds;
    this.particles.update(seconds, this.session.world);
    this.effects.update(seconds);
    this.showShots(pendingSeconds);
    this.showPath();
    this.showPuddles();
    for (const trail of this.trail) {
      trail.age += seconds;
      trail.shape.setVisible(trail.age < TRAIL_SECONDS).setAlpha(0.7 * Math.max(0, 1 - trail.age / TRAIL_SECONDS));
    }
  }

  private heldBy(player: PlayerState): WeaponDef | GadgetDef | null {
    const kind = player.fighter?.action?.kind;
    return kind === "pour" || kind === "fill" ? gadgetOf(this.content, player) : weaponInHand(this.content, player);
  }

  private listen(): void {
    const { events } = this.session;
    const { particles } = this;
    events.on("groundStruck", ({ at, heavy, player }) => {
      const side = this.sideOf(player);
      this.show("chips", side, { at, count: heavy ? 18 : 8, colors: STONE, velocity: { x: -side * 3, y: -3 }, spread: heavy ? 6 : 4, seconds: 0.5 });
      this.show("dust", side, { at, count: heavy ? 14 : 5, colors: DUST, velocity: { x: 0, y: -0.6 }, spread: heavy ? 5 : 2, seconds: 0.45, size: 2, weight: 0 });
      this.rattle(heavy ? 3 : 1);
    });
    events.on("playerDodged", ({ player }) => {
      const at = this.feetOf(player);
      if (at) this.show("dust", this.sideOf(player), { at: { x: at.x, y: at.y - 0.1 }, count: 9, colors: DUST, velocity: { x: 0, y: -0.8 }, spread: 2.4, seconds: 0.35, size: 2, weight: 0 });
    });
    events.on("waterPoured", ({ at, cells, player }) => {
      const path = this.poured;
      for (const [i, point] of path.entries()) {
        const next = path[i + 1] ?? point;
        const velocity = { x: (next.x - point.x) * 14, y: (next.y - point.y) * 14 };
        particles.burst({ at: point, count: 3, colors: WATER, velocity, spread: 1, seconds: 0.3 });
      }
      for (const { x, y } of cells) {
        particles.burst({ at: { x: x + 0.5, y: y + 0.9 }, count: 9, colors: WATER, velocity: { x: 0, y: -4 }, spread: 3, seconds: 0.5 });
      }
      this.show("splash", this.sideOf(player), { at, count: 6, colors: WATER, velocity: { x: 0, y: -6 }, spread: 2, seconds: 0.5 });
    });
    events.on("gadgetFilled", ({ player }) => this.splashAt(player, 8));
    events.on("gadgetEmpty", ({ player }) => this.splashAt(player, 2));
    events.on("projectileLanded", ({ projectile, at, on }) => {
      const [kind, colors] = on === "water" ? (["splash", WATER] as const) : projectile === "spit" ? (["slime", SLIME] as const) : (["chips", STONE] as const);
      this.show(kind, 1, { at, count: projectile === "spit" ? 14 : 7, colors, velocity: { x: 0, y: -2 }, spread: 4, seconds: 0.4 });
    });
    events.on("strandedHit", ({ isLast }) => this.hold(HIT_STOP_SECONDS * (isLast ? 2 : 1)));
    events.on("playerHurt", ({ player, from }) => {
      this.hold(HIT_STOP_SECONDS);
      const shown = this.figures.get(player);
      const feet = this.feetOf(player);
      if (!feet) return;
      if (shown) {
        shown.hurtSeconds = HURT_SECONDS;
        shown.recoil = { side: feet.x < from.x ? -1 : 1, age: 0 };
      }
      const at = { x: feet.x, y: feet.y - this.content.tuning.player.height / 2 };
      particles.burst({ at, count: 12, colors: PAIN, velocity: { x: Math.sign(at.x - from.x) * 5, y: -2 }, spread: 4, seconds: 0.35 });
      this.rattle(2);
    });
    events.on("foodEaten", ({ player }) => {
      const feet = this.feetOf(player);
      if (feet) particles.burst({ at: { x: feet.x, y: feet.y - 1.3 }, count: 9, colors: SLIME, velocity: { x: 0, y: -1.4 }, spread: 1, seconds: 0.7, weight: 0 });
    });
  }

  /** Gemalter Effekt aus src/art, sonst eigene Teilchen. */
  private show(kind: EffectKind, side: number, burst: Burst): void {
    if (!this.effects.play(kind, burst.at, side)) this.particles.burst(burst);
  }

  private splashAt(id: PlayerId, count: number): void {
    const player = this.session.state.players.find((other) => other.id === id);
    if (!player) return;
    const hand = handOf(player, this.content);
    this.particles.burst({ at: { x: hand.x + this.sideOf(id) * 0.5, y: hand.y }, count, colors: WATER, velocity: { x: 0, y: -3 }, spread: 2, seconds: 0.4 });
  }

  private rattle(strength: number): void {
    this.shakeLeft = SHAKE_SECONDS;
    this.shakeStrength = strength;
  }

  private sideOf(id: PlayerId): number {
    return this.session.state.players.find((player) => player.id === id)?.facing === "left" ? -1 : 1;
  }

  private feetOf(id: PlayerId): Vec2 | undefined {
    return this.session.state.players.find((player) => player.id === id)?.position;
  }

  private add(id: PlayerId): Shown {
    const line = this.stage.put(this.scene.add.rectangle(0, 0, 1, 1, 0xd8c8a0).setOrigin(0, 0.5), DEPTH.figures);
    const ghosts = Array.from({ length: GHOSTS }, () => ({ image: this.stage.put(this.scene.add.image(0, 0, SPIT), DEPTH.bundles).setVisible(false), age: Infinity }));
    const held = this.stage.put(this.scene.add.image(0, 0, SPIT), DEPTH.figures + 0.1);
    const shown: Shown = { held, line, ghosts, nextGhost: 0, ghostWait: 0, hurtSeconds: 0, recoil: { side: 1, age: Infinity } };
    this.figures.set(id, shown);
    return shown;
  }

  private textureOf(id: string): string {
    const key = `held-${id}`;
    if (!this.known.has(key)) addTexture(this.scene.textures, key, heldPicture(id).image);
    this.known.add(key);
    return key;
  }

  /** Kurz ganz hell, danach blinkt sie, solange ihr nichts geschehen kann. */
  private showHurt(player: PlayerState, shown: Shown, sprite: Phaser.GameObjects.Image, seconds: number): void {
    shown.hurtSeconds = Math.max(0, shown.hurtSeconds - seconds);
    if (shown.hurtSeconds > 0) sprite.setTint(0xff8a78);
    else sprite.clearTint();
    const { graceSeconds = 0 } = player.fighter ?? {};
    const isBlinking = graceSeconds > 0 && !player.blackout && shown.hurtSeconds === 0;
    sprite.setAlpha(isBlinking && Math.floor(graceSeconds * 14) % 2 === 0 ? 0.45 : 1);
  }

  /** Nachbilder beim Ausweichen. */
  private showGhosts(player: PlayerState, shown: Shown, sprite: Phaser.GameObjects.Image, seconds: number): void {
    for (const ghost of shown.ghosts) {
      ghost.age += seconds;
      ghost.image.setVisible(ghost.age < GHOST_SECONDS).setAlpha(0.45 * Math.max(0, 1 - ghost.age / GHOST_SECONDS));
    }
    shown.ghostWait -= seconds;
    if (player.fighter?.action?.kind !== "dodge" || shown.ghostWait > 0) return;
    shown.ghostWait = 0.06;
    const ghost = shown.ghosts[shown.nextGhost];
    shown.nextGhost = (shown.nextGhost + 1) % GHOSTS;
    if (!ghost) return;
    ghost.age = 0;
    ghost.image.setTexture(sprite.texture.key).setOrigin(sprite.originX, sprite.originY).setFlipX(sprite.flipX).setPosition(sprite.x, sprite.y).setTint(0x9fd8e0);
  }

  private leaveTrail({ x, y }: Vec2): void {
    const trail = this.trail[this.nextTrail];
    this.nextTrail = (this.nextTrail + 1) % TRAIL;
    if (!trail) return;
    trail.age = 0;
    trail.shape.setPosition(this.snap(x), this.snap(y));
  }

  private stretch(line: Phaser.GameObjects.Rectangle, from: Vec2, to: Vec2): void {
    line.setPosition(from.x, from.y).setScale(Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 0.7).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
  }

  /** Spucke ist Gefahr und leuchtet auch nachts. Die eigene Harpune ist keine. */
  private addShot(shot: ProjectileState): Shot {
    const isDanger = shot.kind === "spit";
    const glow = isDanger ? this.stage.put(this.scene.add.image(0, 0, GLOW), DEPTH.danger) : null;
    const texture = isDanger ? SPIT : this.textureOf(shot.weapon);
    const image = this.stage.put(this.scene.add.image(0, 0, texture), isDanger ? DEPTH.danger + 0.1 : DEPTH.figures + 0.2);
    const added = { image, glow };
    this.shots.set(shot.id, added);
    return added;
  }

  private showShots(pendingSeconds: number): void {
    const { projectiles = [] } = this.session.state;
    for (const shot of projectiles) {
      const { image, glow } = this.shots.get(shot.id) ?? this.addShot(shot);
      const x = (shot.position.x + shot.velocity.x * pendingSeconds) * TILE_SIZE;
      const y = (shot.position.y + shot.velocity.y * pendingSeconds) * TILE_SIZE;
      image.setPosition(this.snap(x), this.snap(y));
      glow?.setPosition(image.x, image.y);
      if (shot.kind === "spit") {
        this.particles.burst({ at: shot.position, count: Math.random() < 0.35 ? 1 : 0, colors: SLIME, velocity: { x: 0, y: 0 }, spread: 0.6, seconds: 0.35, weight: 0.4 });
        continue;
      }
      // Auf dem Rückweg wird sie rückwärts gezogen und zeigt weiter nach vorn. Steckt sie, bleibt sie, wie sie ist.
      const isMoving = Math.hypot(shot.velocity.x, shot.velocity.y) > 0.5;
      const turn = shot.isReturning ? Math.PI : 0;
      image.setOrigin(0.85, 0.5);
      if (isMoving) image.setRotation(Math.atan2(shot.velocity.y, shot.velocity.x) + turn);
    }
    for (const [id, { image, glow }] of this.shots) {
      if (projectiles.some((shot) => shot.id === id)) continue;
      image.destroy();
      glow?.destroy();
      this.shots.delete(id);
    }
  }

  private poured: readonly Vec2[] = [];

  /** Feine Punkte zeigen beim Ausholen, wohin es fliegt. */
  private showPath(): void {
    const path = this.session.focusOf(this.session.localPlayer).trajectory ?? [];
    const own = this.session.state.players.find(({ id }) => id === this.session.localPlayer);
    if (own?.fighter?.action?.kind === "pour" && path.length > 0) this.poured = path;
    let wait = DOT_EVERY;
    let used = 0;
    for (const [i, point] of path.entries()) {
      const last = path[i - 1] ?? point;
      wait -= Math.hypot(point.x - last.x, point.y - last.y);
      const dot = this.dots[used];
      if (wait > 0 || !dot) continue;
      wait += DOT_EVERY;
      dot.setVisible(true).setPosition(this.snap(point.x * TILE_SIZE), this.snap(point.y * TILE_SIZE)).setAlpha(1 - (0.6 * used) / DOTS);
      used++;
    }
    for (const dot of this.dots.slice(used)) dot.setVisible(false);
  }

  /** Wo eben Wasser gelandet ist, glänzt der Boden. */
  private showPuddles(): void {
    const cells = (this.session.state.water.spills ?? []).flatMap((spill) => spill.cells.map((cell) => ({ ...cell, left: spill.secondsLeft })));
    while (this.puddles.length < Math.min(cells.length, 40)) {
      this.puddles.push(this.stage.put(this.scene.add.rectangle(0, 0, TILE_SIZE, 2, WATER[1]).setOrigin(0, 1), DEPTH.particles));
    }
    this.puddles.forEach((puddle, i) => {
      const cell = cells[i];
      puddle.setVisible(cell !== undefined);
      if (cell) puddle.setPosition(cell.x * TILE_SIZE, (cell.y + 1) * TILE_SIZE).setAlpha(Math.min(0.8, cell.left * 2));
    });
  }
}
