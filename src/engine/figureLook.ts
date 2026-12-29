import type { ArtProvider, PixelImage, PlayerLook, PlayerPose, SwimHeading } from "../contracts";
import type { LandscapeArt } from "../contracts/landscape";
import { type Extent, extentOf } from "./landscape/swimming";

const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const HEADINGS: readonly SwimHeading[] = ["level", "up", "down"];

/** Was die Figur zum Zeichnen braucht, damit Tests keine ganze Grafik liefern müssen. */
export type FigureArt = Pick<ArtProvider, "drawPlayer"> & { readonly landscape?: Pick<LandscapeArt, "drawSwimmer" | "drawSwimTurn"> };

export interface Pictures {
  /** Name der Textur für dieses Bild der Bewegung, beginnt nach dem letzten von vorn. Negativ läuft sie rückwärts. */
  textureAt(count: number): string;
}

export interface LyingPictures extends Pictures {
  readonly extent: Extent;
}

export interface FigureLook {
  standing(pose: PlayerPose, breathless: boolean): Pictures;
  /** `null`, solange es keine liegende Figur gibt. */
  lying(heading: SwimHeading, breathless: boolean): LyingPictures | null;
  /** Zwischenbild von liegend (0) zu aufrecht (1). Leer, solange es keine gibt, dann ist `turnSeconds` 0. */
  turning(heading: SwimHeading, breathless: boolean, progress: number): string;
  /** So lange dauern alle Zwischenbilder zusammen, in jeder Richtung gleich. */
  readonly turnSeconds: number;
}

/**
 * Malt alle Bilder einer Figur. Mit knapper Luft können es andere sein, auch andere Anzahl und Größe. Darum gehören Bilder,
 * Anzahl und Ausdehnung immer zu genau einer Haltung und einem Luftzustand.
 */
export function createFigureLook(
  art: FigureArt,
  look: PlayerLook,
  addTexture: (key: string, image: PixelImage) => void,
): FigureLook {
  const { landscape } = art;
  const keysOf = (name: string, frames: readonly PixelImage[]) =>
    frames.map((image, frame) => {
      const key = `player-${look.slot}-${name}-${frame}`;
      addTexture(key, image);
      return key;
    });
  const load = (name: string, frames: readonly PixelImage[]): Pictures => {
    const keys = keysOf(name, frames);
    return { textureAt: (count) => keys.at(count % keys.length) ?? "" };
  };
  const standing = new Map<string, Pictures>();
  const lying = new Map<string, LyingPictures>();
  const turning = new Map<string, readonly string[]>();
  let turnSeconds = 0;
  for (const breathless of [false, true]) {
    for (const pose of POSES) {
      const name = nameOf(pose, breathless);
      standing.set(name, load(name, art.drawPlayer(pose, { ...look, breathless })));
    }
    for (const heading of landscape ? HEADINGS : []) {
      const name = nameOf(heading, breathless);
      const frames = landscape?.drawSwimmer(heading, { ...look, breathless }) ?? [];
      lying.set(name, { ...load(`lying-${name}`, frames), extent: extentOf(frames) });
      const turn = landscape?.drawSwimTurn?.(heading, { ...look, breathless });
      if (!turn) continue;
      turning.set(name, keysOf(`turning-${name}`, turn.frames));
      turnSeconds = turn.frames.length / turn.framesPerSecond;
    }
  }
  return {
    standing: (pose, breathless) => standing.get(nameOf(pose, breathless)) ?? NOTHING,
    lying: (heading, breathless) => lying.get(nameOf(heading, breathless)) ?? null,
    turning(heading, breathless, progress) {
      const keys = turning.get(nameOf(heading, breathless)) ?? [];
      return keys[Math.min(keys.length - 1, Math.floor(progress * keys.length))] ?? "";
    },
    turnSeconds,
  };
}

const NOTHING: Pictures = { textureAt: () => "" };
const nameOf = (posture: PlayerPose | SwimHeading, breathless: boolean) => (breathless ? `${posture}-breathless` : posture);
