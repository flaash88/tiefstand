import type { ArtProvider, PixelImage, PlayerLook, PlayerPose, SwimHeading } from "../contracts";
import type { LandscapeArt } from "../contracts/landscape";
import { type Extent, extentOf } from "./landscape/swimming";

const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const HEADINGS: readonly SwimHeading[] = ["level", "up", "down"];

/** Was die Figur zum Zeichnen braucht, damit Tests keine ganze Grafik liefern müssen. */
export type FigureArt = Pick<ArtProvider, "drawPlayer"> & { readonly landscape?: Pick<LandscapeArt, "drawSwimmer"> };

export interface Pictures {
  /** Name der Textur für dieses Bild der Bewegung, beginnt nach dem letzten von vorn. */
  textureAt(count: number): string;
}

export interface LyingPictures extends Pictures {
  readonly extent: Extent;
}

export interface FigureLook {
  standing(pose: PlayerPose, breathless: boolean): Pictures;
  /** `null`, solange es keine liegende Figur gibt. */
  lying(heading: SwimHeading, breathless: boolean): LyingPictures | null;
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
  const load = (name: string, frames: readonly PixelImage[]): Pictures => {
    const keys = frames.map((image, frame) => {
      const key = `player-${look.slot}-${name}-${frame}`;
      addTexture(key, image);
      return key;
    });
    return { textureAt: (count) => keys[count % keys.length] ?? "" };
  };
  const standing = new Map<string, Pictures>();
  const lying = new Map<string, LyingPictures>();
  for (const breathless of [false, true]) {
    for (const pose of POSES) {
      const name = nameOf(pose, breathless);
      standing.set(name, load(name, art.drawPlayer(pose, { ...look, breathless })));
    }
    for (const heading of landscape ? HEADINGS : []) {
      const name = nameOf(heading, breathless);
      const frames = landscape?.drawSwimmer(heading, { ...look, breathless }) ?? [];
      lying.set(name, { ...load(`lying-${name}`, frames), extent: extentOf(frames) });
    }
  }
  return {
    standing: (pose, breathless) => standing.get(nameOf(pose, breathless)) ?? NOTHING,
    lying: (heading, breathless) => lying.get(nameOf(heading, breathless)) ?? null,
  };
}

const NOTHING: Pictures = { textureAt: () => "" };
const nameOf = (posture: PlayerPose | SwimHeading, breathless: boolean) => (breathless ? `${posture}-breathless` : posture);
