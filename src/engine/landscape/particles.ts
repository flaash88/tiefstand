import { TILE_SIZE, type ParticleDef, type Vec2 } from "../../contracts";
import type { Rect } from "./backdrop";

/** So weit neben dem Bild leben Teilchen weiter, damit sie nicht am Rand aufblitzen. */
const MARGIN = TILE_SIZE;
const FADE_SECONDS = 0.6;

export interface ParticleScene {
  /** In Bildpunkten der Welt, wie alles hier. */
  readonly view: Rect;
  readonly mediumAt: (x: number, y: number) => "water" | "air" | null;
  /** Münder aller Figuren, die gerade unter Wasser sind. */
  readonly mouths: readonly Vec2[];
}

export interface Particle extends Vec2 {
  readonly def: ParticleDef;
  /** 0 bis 1. Wählt die Form aus. */
  readonly shape: number;
  readonly alpha: number;
}

interface Mote {
  readonly def: ParticleDef;
  shape: number;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  age: number;
  visible: boolean;
}

export interface Particles {
  update(seconds: number, scene: ParticleScene): void;
  shown(): readonly Particle[];
}

const wrap = (value: number, start: number, length: number) => start + ((((value - start) % length) + length) % length);

/** Reines Beiwerk: Nichts davon beeinflusst das Spiel, darum darf `random` von außen kommen. */
export function createParticles(defs: readonly ParticleDef[], random: () => number): Particles {
  const drifting = new Map(defs.filter(({ source }) => source !== "breath").map((def) => [def, [] as Mote[]]));
  const breaths = defs.filter(({ source }) => source === "breath");
  let bubbles: Mote[] = [];
  /** Je Atem-Art, wie viel seit der letzten Blase zusammengekommen ist. */
  const breathed = new Map<ParticleDef, number>();

  const spawn = (def: ParticleDef, x: number, y: number, age: number): Mote => ({
    def,
    shape: random(),
    x,
    y,
    velocityX: def.velocityX + (random() * 2 - 1) * def.spread,
    velocityY: def.velocityY + (random() * 2 - 1) * def.spread,
    age,
    visible: true,
  });
  const move = (mote: Mote, seconds: number) => {
    mote.x += mote.velocityX * seconds;
    mote.y += mote.velocityY * seconds;
    mote.age += seconds;
  };

  return {
    update(seconds, { view, mediumAt, mouths }) {
      const [left, top] = [view.x - MARGIN, view.y - MARGIN];
      const [width, height] = [view.width + 2 * MARGIN, view.height + 2 * MARGIN];
      const anywhere = (def: ParticleDef, age: number) => spawn(def, left + random() * width, top + random() * height, age);

      for (const [def, motes] of drifting) {
        const target = Math.round((def.amount * width * height) / (100 * TILE_SIZE * TILE_SIZE));
        if (motes.length > target) motes.length = target;
        while (motes.length < target) motes.push(anywhere(def, random() * def.lifeSeconds));
        for (const [i, mote] of motes.entries()) {
          move(mote, seconds);
          mote.x = wrap(mote.x, left, width);
          mote.y = wrap(mote.y, top, height);
          mote.visible = mediumAt(mote.x, mote.y) === def.source;
          if (mote.age >= def.lifeSeconds) motes[i] = { ...anywhere(def, 0), visible: false };
        }
      }

      for (const mote of bubbles) move(mote, seconds);
      bubbles = bubbles.filter((mote) => mote.age < mote.def.lifeSeconds && mediumAt(mote.x, mote.y) === "water");
      for (const def of breaths) {
        let due = (breathed.get(def) ?? 0) + (mouths.length > 0 ? def.amount * seconds : 0);
        // Rundungsfehler sollen keine Blase verschlucken.
        for (; due >= 1 - 1e-9; due--) for (const { x, y } of mouths) bubbles.push(spawn(def, x, y, 0));
        breathed.set(def, due);
      }
    },
    shown: () =>
      [...[...drifting.values()].flat(), ...bubbles]
        .filter(({ visible }) => visible)
        .map(({ def, shape, x, y, age }) => {
          const fadeIn = def.source === "breath" ? 1 : age / FADE_SECONDS;
          return { def, shape, x, y, alpha: Math.max(0, Math.min(1, fadeIn, (def.lifeSeconds - age) / FADE_SECONDS)) };
        }),
  };
}
