import type * as Phaser from "phaser";
import { TILE_SIZE, type Vec2 } from "../../contracts";
import type { World } from "../../core/world";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";

/** Mehr sind nie zugleich in der Luft, die ältesten machen Platz. */
const MOST = 160;
const GRAVITY = 26;
/** So weit sind sie im ersten Bild schon geflogen. Sonst wäre dort nur ein Klumpen zu sehen, gerade wenn es danach stillsteht. */
const HEAD_START_SECONDS = 0.09;

export interface Burst {
  readonly at: Vec2;
  readonly count: number;
  readonly colors: readonly number[];
  /** Grundrichtung und Tempo in Feldern pro Sekunde. */
  readonly velocity: Vec2;
  /** So weit weichen sie davon ab, in Feldern pro Sekunde. */
  readonly spread: number;
  readonly seconds: number;
  /** In Bildpunkten der Welt. */
  readonly size?: number;
  /** 0 schwebt wie Staub, 1 fällt wie ein Stein. */
  readonly weight?: number;
}

interface Particle {
  readonly shape: Phaser.GameObjects.Rectangle;
  position: Vec2;
  velocity: Vec2;
  age: number;
  readonly seconds: number;
  readonly weight: number;
}

/** Splitter, Staub und Tropfen. Bewusst aus Rechtecken, siehe `TargetMarker`. */
export class Particles {
  private readonly alive: Particle[] = [];
  private readonly spare: Phaser.GameObjects.Rectangle[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly snap: (value: number) => number,
  ) {}

  burst({ at, count, colors, velocity, spread, seconds, size = 1, weight = 1 }: Burst): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const strength = spread * Math.sqrt(Math.random());
      this.add(
        at,
        { x: velocity.x + Math.cos(angle) * strength, y: velocity.y + Math.sin(angle) * strength },
        colors[i % colors.length] ?? 0xffffff,
        seconds * (0.6 + 0.4 * Math.random()),
        Math.random() < 0.3 ? size + 1 : size,
        weight,
      );
    }
  }

  add(at: Vec2, velocity: Vec2, color: number, seconds: number, size: number, weight: number): void {
    if (this.alive.length >= MOST) this.retire(0);
    const shape = this.spare.pop() ?? this.stage.put(this.scene.add.rectangle(0, 0, 1, 1, color), DEPTH.particles);
    shape.setFillStyle(color).setSize(size, size).setVisible(true).setAlpha(1);
    this.alive.push({ shape, position: at, velocity, age: 0, seconds, weight });
  }

  /** `lapse`: vergangene Zeit, beim Stillstand 0. */
  update(lapse: number, world: World): void {
    for (let i = this.alive.length - 1; i >= 0; i--) {
      const particle = this.alive[i];
      if (!particle) continue;
      const seconds = particle.age === 0 ? Math.max(lapse, HEAD_START_SECONDS) : lapse;
      particle.age += seconds;
      const { velocity, position, shape, weight } = particle;
      const next = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
      const isLanding = weight > 0.3 && velocity.y > 0 && world.isSolid(Math.floor(next.x), Math.floor(next.y));
      if (particle.age >= particle.seconds) {
        this.retire(i);
        continue;
      }
      particle.position = isLanding ? position : next;
      const drag = weight < 0.3 ? Math.exp(-5 * seconds) : 1;
      particle.velocity = isLanding ? { x: 0, y: 0 } : { x: velocity.x * drag, y: velocity.y * drag + GRAVITY * weight * seconds };
      shape.setPosition(this.snap(particle.position.x * TILE_SIZE), this.snap(particle.position.y * TILE_SIZE)).setAlpha(Math.min(1, 2.5 * (1 - particle.age / particle.seconds)));
    }
  }

  private retire(index: number): void {
    const [gone] = this.alive.splice(index, 1);
    if (!gone) return;
    gone.shape.setVisible(false);
    this.spare.push(gone.shape);
  }
}
