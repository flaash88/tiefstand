import type * as Phaser from "phaser";
import { STEP_SECONDS, TILE_SIZE, type ArtProvider, type EffectKind, type GameContent, type HarpoonState, type ItemId, type PlayerId, type PlayerState, type ProjectileKind, type ProjectileState, type StrandedState, type Vec2, type ViewRect } from "../../contracts";
import { handOf } from "../../core/fighter";
import { harpoonOf } from "../../core/striking";
import type { GameSession } from "../../core/soloSession";
import type { AheadPainter } from "../ahead";
import { DEPTH } from "../depth";
import type { Painter } from "../landscape/painter";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { GadgetLayer } from "./GadgetLayer";
import { GiftLayer } from "./GiftLayer";
import { listenToBosses } from "../boss/bossEffects";
import { BossLayer } from "../boss/BossLayer";
import { EffectLayer } from "./EffectLayer";
import { IncomingLayer } from "./IncomingLayer";
import { bounceAt, bouncesOff, clearOf, headingOf, poseOf, type Pose } from "./bounce";
import { createHitStops, HIT_STOP_SECONDS, type Hit, type HitStops } from "./hitStop";
import { LootLayer } from "./LootLayer";
import { DUST, GAIN, PAIN, SALT, SHELL, SLIME, STONE, WATER } from "./colors";
import { jitterAt, paleness, SHAKE_SECONDS } from "./motion";
import { Particles, type Burst } from "./Particles";
import { figureOf, HURT_SECONDS, raisingBy, ropesOf, watchHarpoon, type FigureNow } from "./figureAction";
import { drawGlow } from "./pictures";
import { recoilAt } from "./recoil";
import { SpoilsLayer } from "./SpoilsLayer";
import { StrandedLayer } from "./StrandedLayer";
import { toolOf } from "../../core/pieces";
import { pieceKey } from "../figureLook";
import { liftOf, swingAt, TRAIL, type Swing } from "./swing";

const GLOW = "danger-glow";
/** Was ohne Spitzhacke hält und unter einem Hieb zerspringt. */
const BRITTLE = "brittle-limestone";
/** So weit vor der Figur hält die Hand die Leine, in Bildpunkten der Welt. */
const REACH = 9;
/** Hier liegt die Spitze der Harpune im Bild, als Anteil seiner Breite. */
const TIP = 0.85;
/** So weit vor der Schulter hält sie die Spitzhacke, in Bildpunkten der Welt. */
const GRIP = 4;

/** Was ein Treffer auf ein Tier zeigt. */
const BLOWS = ["crust", "shatter", "flesh", "heavy", "caught", "weak"] as const;

interface Shot {
  readonly image: Phaser.GameObjects.Image;
  /** Der Schein um alles, was die Figur treffen kann. */
  readonly glow: Phaser.GameObjects.Image | null;
  /** Wohin die Harpune zuletzt zeigte. */
  heading: number;
  /** Sie steckt in einem Tier oder kommt gerade daraus zurück. */
  isStuck: boolean;
}

interface Shown {
  readonly line: Phaser.GameObjects.Rectangle;
  /** Hier hält die Hand die Leine, in Bildpunkten der Welt. */
  grip: Vec2;
  /** Erst die Nachbilder, zuletzt die Spitzhacke selbst. */
  /** Ihr Werkzeug im Schwung, zuletzt das Bild von jetzt, davor seine Nachbilder. */
  readonly tool: readonly Phaser.GameObjects.Image[];
  /** Der letzte Hieb: wohin, und Zeit seit dem Bruch. */
  hit: { readonly at: Vec2; age: number };
  /** Fliegt gerade ihre Harpune? Und wie lange ist die letzte zurück? */
  isHarpoonOut: boolean;
  sinceCatch: number;
  hurtSeconds: number;
  /** Seit dem letzten Schlag hat sie einen Angriff abgefangen. */
  hasCaught: boolean;
  /** Was sie zuletzt vor sich in den Boden gerammt hat, und wann. */
  placed: { readonly gadget: ItemId; age: number } | null;
  /** Rückstoß: Seite, zu der es sie schiebt, und Zeit seit dem Treffer. */
  recoil: { readonly side: number; age: number };
  /** Ihr letzter Treffer auf eine Kruste: Seite, zu der die Harpune abprallt, und Zeit seitdem. */
  bounce: { readonly side: number; age: number };
}

/**
 * Zeigt Geschosse, Güsse, Treffer und die Gestrandeten. Figur und Waffe malt src/art, hier entsteht nur, was sie gerade tut.
 */
export class FightLayer {
  private readonly figures = new Map<PlayerId, Shown>();
  private readonly shots = new Map<string, Shot>();
  private readonly known = new Set<ProjectileKind>();
  private readonly puddles: Phaser.GameObjects.Rectangle[] = [];
  private readonly particles: Particles;
  private readonly effects: EffectLayer;
  private readonly stranded: StrandedLayer;
  private readonly bosses: BossLayer;
  private readonly loot: LootLayer;
  private readonly gifts: GiftLayer;
  private readonly gadgets: GadgetLayer;
  private readonly spoils: SpoilsLayer;
  private readonly incoming: IncomingLayer;
  private readonly stops: HitStops;
  private shakeLeft = 0;
  private shakeStrength = 0;
  private readonly content: GameContent;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly isCalm: () => boolean,
    private readonly art: ArtProvider,
    private readonly hold: (seconds: number) => void,
    painter: Painter | null,
  ) {
    this.content = session.content;
    this.stops = createHitStops(this.content.items, session.localPlayer);
    this.particles = new Particles(scene, stage, snap);
    this.effects = new EffectLayer(scene, stage, art, snap, isCalm);
    this.stranded = new StrandedLayer(scene, stage, session, snap, art, (actor, feet, hasLanded) => this.showDragged(actor, feet, hasLanded), isCalm, painter);
    this.bosses = new BossLayer(scene, stage, session, snap, art.bosses ?? {}, (burst) => this.particles.burst(burst));
    this.loot = new LootLayer(scene, stage, this.content, snap, art, (at) =>
      this.particles.burst({ at, count: 4, colors: GAIN, velocity: { x: 0, y: -1.2 }, spread: 1.6, seconds: 0.3, weight: 0 }),
    );
    this.gifts = new GiftLayer(scene, stage, session, snap, art);
    this.gadgets = new GadgetLayer(scene, stage, session, snap, (id) => this.stranded.middleOf(id), art.gadgets);
    this.spoils = new SpoilsLayer(scene, stage, session, snap, art.spoils, (burst) => this.particles.burst(burst), (strength) => this.rattle(strength));
    this.incoming = new IncomingLayer(scene, stage, session, art.incoming);
    if (!this.content.tuning.combat) return;
    addTexture(scene.textures, GLOW, drawGlow());
    this.effects.prepare(BLOWS);
    this.listen();
  }

  /** Ausschlag des Bilds nach einem schweren Schlag, in Bildpunkten der Welt. */
  get shake(): Vec2 {
    return jitterAt(this.shakeLeft, this.shakeStrength, this.isCalm());
  }

  /** So weit schiebt ein Treffer die Figur gerade zurück, in Bildpunkten der Welt. */
  recoilOf(id: PlayerId): number {
    const recoil = this.figures.get(id)?.recoil;
    return recoil ? recoilAt(recoil.age, recoil.side) : 0;
  }

  /** So weit geht die Figur bei einem Hieb gerade mit, in Bildpunkten der Welt. */
  lungeOf(player: PlayerState): number {
    return this.swingOf(player, player.position)?.lunge ?? 0;
  }

  /** Was die Figur gerade tut und in der Hand hat. */
  nowOf(player: PlayerState): FigureNow {
    const { hurtSeconds = 0, sinceCatch = Infinity, isHarpoonOut = false, hasCaught = false, placed = null } = this.figures.get(player.id) ?? {};
    const { state, world } = this.session;
    return figureOf(this.content, player, { hurtSeconds, hasCaught, placed, raising: raisingBy(this.content, state, player), ropes: ropesOf(state, world, player), pushes: Boolean(this.session.focusOf(player.id).pushes), swings: this.swingOf(player, player.position) !== null, ...watchHarpoon(this.session.state, player.id, { sinceCatch, isHarpoonOut }) });
  }

  /** Stellt alles zur Figur `sprite`, die dieses Bild an `feet` steht. */
  follow(player: PlayerState, sprite: Phaser.GameObjects.Image, feet: Vec2, seconds: number): void {
    if (!player.fighter) return;
    const shown = this.figures.get(player.id) ?? this.add(player.id);
    this.showHurt(player, shown, sprite, seconds);
    this.showSwing(player, shown, sprite, feet);
    this.gadgets.follow(player, feet);
    const harpoon = harpoonOf(this.session.state, player.id);
    const { sinceCatch, isHarpoonOut } = watchHarpoon(this.session.state, player.id, shown);
    shown.sinceCatch = sinceCatch + seconds;
    shown.isHarpoonOut = isHarpoonOut;
    shown.line.setVisible(harpoon !== undefined);
    if (!harpoon) return;
    const side = player.facing === "left" ? -1 : 1;
    const hand = handOf({ ...player, position: feet }, this.content);
    // Gespannt wird sie erst, wenn auch die Harpune für dieses Bild am Platz ist.
    shown.grip = { x: hand.x * TILE_SIZE + side * REACH, y: hand.y * TILE_SIZE + 1 };
  }

  /** Was zur Bedienung gehört, bis zum nächsten `update`. */
  hidePreview(): void {
    this.spoils.hidePreview();
  }

  /** Vor jedem Rechenschritt: Von hier gleitet alles weiter. */
  remember(): void {
    this.stranded.remember();
    this.bosses.remember();
    this.spoils.remember();
  }

  /** Malen Gegner voraus, damit keiner erst beim Zuschlagen entsteht. */
  painters(): readonly AheadPainter[] {
    return [...this.bosses.painters, () => this.stranded.paintNext()];
  }

  /** `lapse`: Zeit seit dem letzten Bild. `ran`: so viel davon ist vergangen. Beim Stillstand zittert nur noch die Kamera. */
  update(lapse: number, ran: number, pendingSeconds: number, view: ViewRect, coverOf: () => ViewRect | null): void {
    this.shakeLeft = Math.max(0, this.shakeLeft - lapse);
    const seconds = ran;
    for (const { recoil, hit, bounce, placed } of this.figures.values()) {
      if (placed) placed.age += seconds;
      recoil.age += seconds;
      bounce.age += seconds;
      hit.age += seconds;
    }
    this.particles.update(seconds, this.session.world);
    this.effects.update(seconds);
    this.showLoot(seconds);
    this.stranded.update(seconds, pendingSeconds / STEP_SECONDS);
    this.gadgets.update(seconds);
    this.spoils.update(seconds, pendingSeconds / STEP_SECONDS);
    this.gifts.update(seconds);
    this.bosses.update(seconds, pendingSeconds / STEP_SECONDS);
    this.showShots(seconds, pendingSeconds);
    this.incoming.update(seconds, view, coverOf);
    this.trackPour();
    this.showPuddles();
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
    events.on("tileMined", ({ player, x, y, tile }) => {
      const at = { x: x + 0.5, y: y + 0.5 };
      const shown = this.figures.get(player);
      if (shown && (this.content.tiles.find(({ id }) => id === tile)?.mining?.power ?? 0) > 0) shown.hit = { at, age: 0 };
      if (tile !== BRITTLE) return;
      this.show("crumble", (this.feetOf(player)?.x ?? x) < at.x ? 1 : -1, { at, count: 18, colors: STONE, velocity: { x: 0, y: -3 }, spread: 5, seconds: 0.6 });
      // Nimmt sie gleich das nächste Feld mit, rüttelt es nur noch nach, sonst verliert man das Ziel aus den Augen.
      this.rattle(this.shakeLeft > 0 ? 0.6 : 1.5);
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
      // Was ein Treffer auf ein Tier zeigt, hängt von der Kruste ab und kommt mit `strandedHit` oder `bossHit`.
      if (on === "stranded" || on === "boss") return;
      const [kind, colors] = on === "water" ? (["splash", WATER] as const) : projectile === "spit" ? (["slime", SLIME] as const) : (["chips", STONE] as const);
      this.show(kind, 1, { at, count: projectile === "spit" ? 14 : 7, colors, velocity: { x: 0, y: -2 }, spread: 4, seconds: 0.4 });
    });
    this.listenToStranded();
    this.listenToGadgets();
    listenToBosses({ content: this.content, events, playerAt: (id) => this.feetOf(id) }, this.bosses, {
      show: (kind, side, burst) => this.show(kind, side, burst),
      burst: (burst) => particles.burst(burst),
      rattle: (strength) => this.rattle(strength),
      hold: (seconds) => this.hold(seconds),
      blow: (hit) => this.blow(hit),
    });
    events.on("playerHurt", ({ player, from }) => {
      this.holdFor(player);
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
    events.on("attackSwung", ({ player, weapon }) => {
      this.stops.swung(player, weapon);
      const shown = this.figures.get(player);
      if (shown) shown.hasCaught = false;
    });
    events.on("attackCaught", ({ player, from }) => {
      this.holdFor(player);
      const shown = this.figures.get(player);
      if (shown) shown.hasCaught = true;
      const feet = this.feetOf(player);
      if (!feet) return;
      const side = from.x < feet.x ? -1 : 1;
      const at = { x: feet.x + side * 1.2, y: feet.y - this.content.tuning.player.height * 0.6 };
      this.show("caught", side, { at, count: 12, colors: DUST, velocity: { x: side * 2, y: -2 }, spread: 5, seconds: 0.35 });
      this.rattle(3);
    });
    events.on("foodEaten", ({ player }) => {
      const feet = this.feetOf(player);
      if (feet) particles.burst({ at: { x: feet.x, y: feet.y - 1.3 }, count: 9, colors: SLIME, velocity: { x: 0, y: -1.4 }, spread: 1, seconds: 0.7, weight: 0 });
    });
  }

  /** Beißt die Klemme zu, splittert der Stein. Klappt der Keil um, fliegt Kalk. */
  private listenToGadgets(): void {
    const { events } = this.session;
    const chip = (at: Vec2, count: number) => this.particles.burst({ at, count, colors: STONE, velocity: { x: 0, y: -3 }, spread: 3, seconds: 0.35 });
    const dust = (x: number, y: number, count: number) => this.particles.burst({ at: { x: x + 0.5, y: y + 0.9 }, count, colors: DUST, velocity: { x: 0, y: -0.8 }, spread: 2.6, seconds: 0.4, size: 2, weight: 0 });
    const place = (player: PlayerId, gadget: ItemId) => {
      const shown = this.figures.get(player);
      if (shown) shown.placed = { gadget, age: 0 };
    };
    events.on("clampSet", ({ at, player, gadget }) => {
      place(player, gadget);
      chip(at, 9);
    });
    events.on("clampLoosened", ({ at }) => chip(at, 4));
    events.on("wedgeSet", ({ x, y, player, gadget }) => {
      place(player, gadget);
      dust(x, y, 8);
    });
    events.on("fixtureBuilt", ({ player, placed, item }) => {
      const thing = this.session.state.placed?.find(({ id }) => id === placed);
      if (thing?.kind === "tiltStep" || thing?.kind === "lureStone") place(player, item);
    });
    events.on("wedgeRaised", ({ placed }) => {
      const wedge = this.session.state.placed?.find(({ id }) => id === placed);
      if (wedge) dust(wedge.x, wedge.y, 6);
    });
    events.on("wedgeFolded", ({ at, placed }) => {
      this.gadgets.fold(placed, at.x);
      this.hold(HIT_STOP_SECONDS);
      dust(at.x - 0.5, at.y - 1, 16);
      this.rattle(1.5);
    });
  }

  /** Stillstand, Rückstoß und Splitter beginnen im selben Bild. Der letzte Treffer wirkt doppelt so stark. */
  private listenToStranded(): void {
    const { events } = this.session;
    const hideOf = (species: string) => this.content.species?.find(({ id }) => id === species)?.hide ?? "shell";
    const widthOf = (species: string) => this.content.species?.find(({ id }) => id === species)?.width ?? 1;
    const middleOf = (actor: string, at: Vec2) => this.stranded.middleOf(actor) ?? at;
    events.on("strandedHit", ({ actor, species, at, player, weapon, heavy, crusted, weakSpot, isLast, damage, tug, isCounter }) => {
      const force = isLast ? 2 : 1;
      this.blow({ player, weapon, heavy, isLast });
      const side = (this.feetOf(player)?.x ?? at.x) > at.x ? -1 : 1;
      // Am Haken geht es zur Figur hin, nicht von ihr weg.
      if (tug) this.stranded.tug(actor, -side, tug);
      else this.stranded.flinch(actor, side * force);
      if (damage === 0) this.stranded.spare(actor);
      const middle = middleOf(actor, at);
      if (tug === "braced") {
        // Er stemmt die Beine in den Boden: Dort fliegt der Staub, und zwar zur Figur hin.
        for (const foot of [-0.4, 0.4]) this.particles.burst({ at: { x: at.x + foot * widthOf(species), y: at.y - 0.1 }, count: 12, colors: DUST, velocity: { x: -side * 4, y: -1.4 }, spread: 1.6, seconds: 0.5, size: 2, weight: 0 });
        // Der Haken rutscht ab.
        this.particles.burst({ at: { x: middle.x - side * 0.2, y: middle.y - 0.3 }, count: 9, colors: STONE, velocity: { x: -side * 6, y: -3 }, spread: 3, seconds: 0.35 });
      }
      // Die Splitter lösen sich dort, wo die Waffe trifft, und fliegen von dort zurück und hoch.
      const contact = { x: middle.x - side * widthOf(species) * 0.4, y: middle.y };
      // Wer nur gezogen wird, verliert nichts, also spritzt auch nichts.
      const [kind, colors] = crusted ? (["crust", SALT] as const) : damage === 0 ? (["dust", DUST] as const) : (["flesh", hideOf(species) === "soft" ? SLIME : SHELL] as const);
      const count = damage === 0 ? 3 : (heavy ? 18 : 12) * force;
      this.show(kind, side, { at: contact, count, colors, velocity: { x: -side * 2, y: -5 }, spread: 5 * Math.sqrt(force), seconds: 0.5, size: isLast || heavy ? 2 : 1 });
      if (weakSpot && !crusted && damage > 0) this.show("weak", side, { at: contact, count: 8, colors: GAIN, velocity: { x: 0, y: -1 }, spread: 5, seconds: 0.35, size: 2, weight: 0 });
      // Beim Gegenschlag zeigt das schon `caught`, beides zugleich wäre nur ein Knäuel.
      if (heavy && !isCounter && (damage > 0 || crusted)) this.show("heavy", side, { at: middle, count: 10, colors: DUST, velocity: { x: 0, y: -0.6 }, spread: 5, seconds: 0.45, size: 2, weight: 0 });
      if (heavy || isLast) this.rattle(isLast ? 3 : 2);
      const shooter = this.figures.get(player);
      if (shooter && bouncesOff(harpoonOf(this.session.state, player), weapon, crusted)) shooter.bounce = { side: -side, age: 0 };
    });
    events.on("strandedSettled", ({ actor, at, outcome }) => {
      const middle = middleOf(actor, at);
      if (outcome === "rescued") return this.show("splash", 1, { at: middle, count: 26, colors: WATER, velocity: { x: 0, y: -7 }, spread: 4, seconds: 0.7 });
      this.stranded.vanish(actor);
      this.particles.burst({ at: middle, count: 16, colors: DUST, velocity: { x: 0, y: -1.5 }, spread: 3, seconds: 0.6, size: 2, weight: 0 });
    });
    // Jeder sieht nur, was er selbst bekommt.
    events.on("itemCollected", ({ player, item, count, source, at }) => {
      if ((source === "loot" || source === "gift") && at && player === this.session.localPlayer) this.loot.spill(item, count, at);
    });
    events.on("crustChanged", ({ actor, at, change }) => {
      const middle = middleOf(actor, at);
      if (change === "broken") {
        this.stranded.crack(actor);
        this.show("shatter", 1, { at: middle, count: 12, colors: SALT, velocity: { x: 0, y: -4 }, spread: 7, seconds: 0.6, size: 2 });
      }
      if (change === "broken" || change === "cracked") {
        this.particles.burst({ at: middle, count: change === "broken" ? 22 : 9, colors: SALT, velocity: { x: 0, y: -4 }, spread: 5, seconds: 0.6, size: 2 });
      }
      // Gelöstes Salz rinnt mit dem Wasser hinunter.
      if (change === "dissolved") this.particles.burst({ at: middle, count: 14, colors: SALT, velocity: { x: 0, y: 0.5 }, spread: 1.5, seconds: 0.6, weight: 0.3 });
      if (change === "returned") this.particles.burst({ at: middle, count: 8, colors: SALT, velocity: { x: 0, y: -0.4 }, spread: 1.2, seconds: 0.5, weight: 0 });
    });
    events.on("strandedSoaked", ({ actor, at }) => {
      this.particles.burst({ at: middleOf(actor, at), count: 12, colors: WATER, velocity: { x: 0, y: -3 }, spread: 3, seconds: 0.45 });
    });
    events.on("strandedDowned", ({ actor, at }) => {
      this.stranded.flip(actor);
      this.particles.burst({ at: { x: at.x, y: at.y - 0.1 }, count: 9, colors: DUST, velocity: { x: 0, y: -0.7 }, spread: 2.4, seconds: 0.4, size: 2, weight: 0 });
    });
    events.on("strandedCrashed", ({ actor, at, side }) => {
      const middle = middleOf(actor, at);
      const wall = { x: middle.x + side * 0.6, y: middle.y };
      this.show("chips", -side, { at: wall, count: 14, colors: STONE, velocity: { x: -side * 4, y: -3 }, spread: 4, seconds: 0.5 });
      this.particles.burst({ at: wall, count: 10, colors: DUST, velocity: { x: -side, y: -0.6 }, spread: 3, seconds: 0.45, size: 2, weight: 0 });
      this.rattle(2);
    });
  }

  /** Solange ihn der Haken schleift, staubt oder tropft es hinter ihm. Dann schlägt er auf dem Rücken auf. */
  private showDragged({ wetSeconds }: StrandedState, feet: Vec2, hasLanded: boolean): void {
    const isWet = wetSeconds > 0;
    if (!hasLanded) {
      this.particles.burst({ at: { x: feet.x, y: feet.y - 0.4 }, count: isWet ? 3 : 1, colors: isWet ? WATER : DUST, velocity: { x: 0, y: -2 }, spread: 2.4, seconds: 0.45, size: isWet ? 1 : 2, weight: isWet ? 1 : 0 });
      return;
    }
    for (const side of [-1, 1]) this.particles.burst({ at: { x: feet.x + side * 0.5, y: feet.y - 0.1 }, count: 14, colors: DUST, velocity: { x: side * 3, y: -0.8 }, spread: 1.4, seconds: 0.45, size: 2, weight: 0 });
    if (isWet) this.particles.burst({ at: { x: feet.x, y: feet.y - 0.2 }, count: 14, colors: WATER, velocity: { x: 0, y: -5 }, spread: 4, seconds: 0.5 });
    this.rattle(2);
  }

  private showLoot(seconds: number): void {
    const feet = this.feetOf(this.session.localPlayer);
    if (feet) this.loot.update(seconds, { x: feet.x, y: feet.y - this.content.tuning.player.height / 2 }, this.session.world);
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

  /** Hält das Bild so lange an, wie dieser Treffer wiegt. */
  private blow(hit: Hit): void {
    this.hold(this.stops.of(hit, this.session.state.tick));
  }

  /** Was einem anderen geschieht, hält das eigene Bild nicht an. */
  private holdFor(player: PlayerId): void {
    if (player === this.session.localPlayer) this.hold(HIT_STOP_SECONDS);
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
    const tool = Array.from({ length: TRAIL + 1 }, () => this.stage.put(this.scene.add.image(0, 0, GLOW).setVisible(false), DEPTH.particles + 0.1));
    const shown: Shown = { line, grip: { x: 0, y: 0 }, tool, hit: { at: { x: 0, y: 0 }, age: Infinity }, isHarpoonOut: false, sinceCatch: Infinity, hurtSeconds: 0, hasCaught: false, placed: null, recoil: { side: 1, age: Infinity }, bounce: { side: 1, age: Infinity } };
    this.figures.set(id, shown);
    return shown;
  }

  /** Fehlt ein Bild, fliegt wenigstens ein heller Fleck. */
  private textureOf(kind: ProjectileKind): string {
    const key = `projectile-${kind}`;
    if (!this.known.has(kind)) {
      const image = this.art.drawProjectile?.(kind);
      if (!image) return GLOW;
      addTexture(this.scene.textures, key, image);
      this.known.add(kind);
    }
    return key;
  }

  /** Kurz ganz hell, danach blinkt sie, solange ihr nichts geschehen kann. */
  private showHurt(player: PlayerState, shown: Shown, sprite: Phaser.GameObjects.Image, seconds: number): void {
    shown.hurtSeconds = Math.max(0, shown.hurtSeconds - seconds);
    if (shown.hurtSeconds > 0) sprite.setTint(0xff8a78);
    else sprite.clearTint();
    const { graceSeconds = 0 } = player.fighter ?? {};
    const isBlinking = graceSeconds > 0 && !player.blackout && shown.hurtSeconds === 0;
    sprite.setAlpha(isBlinking ? paleness(graceSeconds, this.isCalm()) : 1);
  }

  /** Holt sie gleich zum nächsten Feld aus, geht das dem letzten Hieb vor. */
  private swingOf(player: PlayerState, feet: Vec2): Swing | null {
    const hit = this.figures.get(player.id)?.hit;
    const lift = liftOf(this.content, this.session.state, this.session.world, player);
    const { at, age } = lift ? { at: { x: lift.tile.x + 0.5, y: lift.tile.y + 0.5 }, age: lift.age } : (hit ?? { at: feet, age: Infinity });
    const hand = handOf({ ...player, position: feet }, this.content);
    return player.fighter?.action || player.blackout ? null : swingAt(age, { x: at.x - hand.x, y: at.y - hand.y });
  }

  private showSwing(player: PlayerState, { tool }: Shown, sprite: Phaser.GameObjects.Image, feet: Vec2): void {
    const swing = this.swingOf(player, feet);
    for (const image of tool) image.setVisible(false);
    const texture = swing && sprite.visible ? this.toolTexture(player) : null;
    if (!swing || !texture) return;
    const hand = handOf({ ...player, position: feet }, this.content);
    for (const [i, { angle, alpha }] of [...swing.trail, { angle: swing.angle, alpha: 1 }].entries()) {
      const [x, y] = [hand.x * TILE_SIZE + swing.lunge + Math.cos(angle) * GRIP, hand.y * TILE_SIZE + Math.sin(angle) * GRIP];
      const image = tool[i]?.setTexture(texture);
      // Der Griff liegt links auf halber Höhe, einen Bildpunkt vom Rand.
      image?.setOrigin(1.5 / image.width, 0.5).setFlipY(swing.isLeft).setVisible(true).setAlpha(alpha).setPosition(this.snap(x), this.snap(y)).setRotation(angle);
    }
  }

  /** `null`: Sie hat keines, oder niemand hat es gemalt. */
  private toolTexture({ inventory }: PlayerState): string | null {
    const tool = toolOf(this.content, inventory);
    if (!tool) return null;
    const key = `swing-${tool.item}-${pieceKey(tool.piece)}`;
    if (this.scene.textures.exists(key)) return key;
    const image = this.art.drawTool?.(tool.item, tool.piece);
    if (!image) return null;
    addTexture(this.scene.textures, key, image);
    return key;
  }

  private stretch(line: Phaser.GameObjects.Rectangle, from: Vec2, to: Vec2): void {
    line.setPosition(from.x, from.y).setScale(Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 0.7).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
  }

  /** Hält die Kruste, prallt die Harpune ab. Nur wer an der Leine hängt, hält sie fest. */
  private poseOfHarpoon({ player, position, isReturning }: HarpoonState, { image, heading }: Shot): Pose {
    const { side = 1, age = Infinity } = this.figures.get(player)?.bounce ?? {};
    const room = Math.abs(position.x - (this.feetOf(player)?.x ?? position.x)) * TILE_SIZE;
    return poseOf(bounceAt(isReturning ? age : Infinity, side, room), heading, (TIP - 0.5) * image.width);
  }

  /** Fällt das Tier hin, legt sich der Schaft auf den Boden, statt darin zu stecken. */
  private layDown({ rotation }: Pose, tip: Vec2, width: number): { readonly rotation: number } {
    const { world } = this.session;
    // Der Schaft ist drei Bildpunkte dick, die Hälfte liegt unter seiner Mitte.
    const isFree = ({ x, y }: Vec2) => !world.isSolid(Math.floor(x / TILE_SIZE), Math.floor((y + 1.5) / TILE_SIZE));
    return { rotation: clearOf(rotation, tip, TIP * width, isFree) };
  }

  /** Wohin der Schuss ging. Trifft er aus nächster Nähe, steht die Harpune schon, bevor man sie zum ersten Mal sieht. */
  private aimOf({ player, weapon }: HarpoonState): number {
    const action = this.session.state.players.find(({ id }) => id === player)?.fighter?.action;
    if (action?.kind === "attack" && action.weapon === weapon) return Math.atan2(action.aim.y, action.aim.x);
    return this.sideOf(player) < 0 ? Math.PI : 0;
  }

  /** Spucke ist Gefahr und leuchtet auch nachts. Die eigene Harpune ist keine. */
  private addShot(shot: ProjectileState): Shot {
    const isDanger = shot.kind === "spit";
    const glow = isDanger ? this.stage.put(this.scene.add.image(0, 0, GLOW), DEPTH.danger) : null;
    const image = this.stage.put(this.scene.add.image(0, 0, this.textureOf(shot.kind)), isDanger ? DEPTH.danger + 0.1 : DEPTH.figures + 0.2);
    if (!isDanger) image.setOrigin(TIP, 0.5);
    const added = { image, glow, heading: shot.kind === "harpoon" ? this.aimOf(shot) : 0, isStuck: false };
    this.shots.set(shot.id, added);
    return added;
  }

  private showShots(seconds: number, pendingSeconds: number): void {
    const { projectiles = [] } = this.session.state;
    for (const shot of projectiles) {
      const shown = this.shots.get(shot.id) ?? this.addShot(shot);
      const { image, glow } = shown;
      const x = (shot.position.x + shot.velocity.x * pendingSeconds) * TILE_SIZE;
      const y = (shot.position.y + shot.velocity.y * pendingSeconds) * TILE_SIZE;
      if (shot.kind === "spit") {
        image.setPosition(this.snap(x), this.snap(y)).setRotation(Math.atan2(shot.velocity.y, shot.velocity.x));
        glow?.setPosition(image.x, image.y);
        this.particles.burst({ at: shot.position, count: Math.random() < 0.35 ? 1 : 0, colors: SLIME, velocity: { x: 0, y: 0 }, spread: 0.6, seconds: 0.35, weight: 0.4 });
        continue;
      }
      shown.heading = headingOf(shot, shown.heading, seconds);
      if (shot.caught !== null) shown.isStuck = true;
      const pose = this.poseOfHarpoon(shot, shown);
      const { tip, leash } = pose;
      const { rotation } = shown.isStuck ? this.layDown(pose, { x: x + tip.x, y: y + tip.y }, image.width) : pose;
      image.setPosition(this.snap(x + tip.x), this.snap(y + tip.y)).setRotation(rotation);
      const shooter = this.figures.get(shot.player);
      if (shooter) this.stretch(shooter.line, shooter.grip, { x: x + leash.x, y: y + leash.y });
    }
    for (const [id, { image, glow }] of this.shots) {
      if (projectiles.some((shot) => shot.id === id)) continue;
      image.destroy();
      glow?.destroy();
      this.shots.delete(id);
    }
  }

  private poured: readonly Vec2[] = [];

  /** Merkt sich beim Ausholen die Bahn des Gusses, damit das Wasser ihr gleich folgt. Zeigen tut sie src/ui. */
  private trackPour(): void {
    const { localPlayer, state } = this.session;
    if (state.players.find(({ id }) => id === localPlayer)?.fighter?.action?.kind !== "pour") return;
    const path = this.session.focusOf(localPlayer).trajectory ?? [];
    if (path.length > 0) this.poured = path;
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
