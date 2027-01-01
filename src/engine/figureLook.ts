import type { ArtProvider, PixelImage, PlayerLook, PlayerPose, SwimGaze, SwimHeading } from "../contracts";
import type { LandscapeArt } from "../contracts/landscape";
import { type Extent, extentOf } from "./landscape/swimming";

const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const HEADINGS: readonly SwimHeading[] = ["level", "up", "down"];
const GAZES: readonly SwimGaze[] = ["front", "front-up", "up", "back-up", "back", "back-down", "down", "front-down"];

/** Was die Figur zum Zeichnen braucht, damit Tests keine ganze Grafik liefern müssen. */
export type FigureArt = Pick<ArtProvider, "drawPlayer"> & { readonly landscape?: Pick<LandscapeArt, "drawSwimmer" | "drawSwimTurn"> };

/** Was außer der Haltung das Bild bestimmt. */
export type Guise = Omit<PlayerLook, "slot" | "local">;

export interface Pictures {
  /** Name der Textur für dieses Bild der Bewegung, beginnt nach dem letzten von vorn. */
  textureAt(count: number): string;
  readonly count: number;
}

export interface FigureLook {
  standing(pose: PlayerPose, guise: Guise): Pictures;
  /** `null`, solange es keine liegende Figur gibt. */
  lying(heading: SwimHeading, guise: Guise): Pictures | null;
  /** So viel Platz braucht sie im Liegen, egal wohin sie schaut. `null`, solange es keine liegende Figur gibt. */
  extentOf(heading: SwimHeading, breathless: boolean): Extent | null;
  /** Zwischenbild von liegend (0) zu aufrecht (1). Leer, solange es keine gibt, dann ist `turnSeconds` 0. */
  turning(heading: SwimHeading, guise: Guise, progress: number): string;
  /** So lange dauern alle Zwischenbilder zusammen, in jeder Richtung gleich. */
  readonly turnSeconds: number;
  /** Merkt vor, was bald gebraucht wird. Es kommt vor allem, was schon wartet. */
  prepare(soon: readonly { readonly pose: PlayerPose; readonly guise: Guise }[]): void;
  /** Malt das Nächste, was wartet. Einmal pro Bild, denn eine Haltung kostet einige Millisekunden. */
  paintNext(): boolean;
}

const keyOf = (kind: "standing" | "lying" | "turning", posture: PlayerPose | SwimHeading, { breathless, backward, gaze, holds, action }: Guise): string =>
  [kind, posture, breathless && "breathless", backward && "backward", gaze, holds, action && Object.values(action).join("_")].filter(Boolean).join("-");

/**
 * Malt die Bilder einer Figur. Ohne Waffe und Blick sind alle gleich da, der Rest entsteht, sobald er gebraucht wird oder schon
 * vorher über `prepare`. Mit knapper Luft können es andere sein, auch andere Anzahl und Größe. Darum gehören Bilder, Anzahl und
 * Ausdehnung immer zu genau einer Haltung und einem Luftzustand.
 */
export function createFigureLook(
  art: FigureArt,
  look: PlayerLook,
  addTexture: (key: string, image: PixelImage) => void,
): FigureLook {
  const { landscape } = art;
  const painted = new Map<string, Pictures>();
  const extents = new Map<string, Extent>();
  let turnSeconds = 0;
  let waiting: (() => boolean)[] = [];

  const store = (name: string, frames: readonly PixelImage[]): Pictures => {
    const keys = frames.map((image, frame) => {
      const key = `player-${look.slot}-${name}-${frame}`;
      addTexture(key, image);
      return key;
    });
    const pictures = { count: keys.length, textureAt: (count: number) => keys[count % keys.length] ?? "" };
    painted.set(name, pictures);
    return pictures;
  };

  const standing = (pose: PlayerPose, guise: Guise) => {
    const name = keyOf("standing", pose, guise);
    return painted.get(name) ?? store(name, art.drawPlayer(pose, { ...look, ...guise }));
  };
  const lying = (heading: SwimHeading, guise: Guise) => {
    if (!landscape) return null;
    const name = keyOf("lying", heading, guise);
    return painted.get(name) ?? store(name, landscape.drawSwimmer(heading, { ...look, ...guise }));
  };
  const turning = (heading: SwimHeading, guise: Guise) => {
    if (!landscape?.drawSwimTurn) return NOTHING;
    const name = keyOf("turning", heading, guise);
    return painted.get(name) ?? store(name, landscape.drawSwimTurn(heading, { ...look, ...guise }).frames);
  };

  /** `false`: Das gab es schon. */
  const later = (kind: "standing" | "lying" | "turning", posture: PlayerPose | SwimHeading, guise: Guise, paint: () => void) => () => {
    if (painted.has(keyOf(kind, posture, guise))) return false;
    paint();
    return true;
  };
  for (const breathless of [false, true]) {
    const guise = breathless ? { breathless } : {};
    for (const pose of POSES) standing(pose, guise);
    for (const heading of landscape ? HEADINGS : []) {
      const frames = landscape?.drawSwimmer(heading, { ...look, breathless }) ?? [];
      store(keyOf("lying", heading, guise), frames);
      extents.set(`${heading}-${breathless}`, extentOf(frames));
      const turn = landscape?.drawSwimTurn?.(heading, { ...look, breathless });
      if (!turn) continue;
      store(keyOf("turning", heading, guise), turn.frames);
      turnSeconds = turn.frames.length / turn.framesPerSecond;
    }
  }
  for (const gaze of landscape ? GAZES : []) {
    waiting.push(later("standing", "swim", { gaze }, () => standing("swim", { gaze })));
    for (const heading of HEADINGS) {
      waiting.push(later("lying", heading, { gaze }, () => lying(heading, { gaze })), later("turning", heading, { gaze }, () => turning(heading, { gaze })));
    }
  }

  return {
    standing,
    lying,
    extentOf: (heading, breathless) => extents.get(`${heading}-${breathless}`) ?? null,
    turning(heading, guise, progress) {
      const pictures = turning(heading, guise);
      return pictures.count === 0 ? "" : pictures.textureAt(Math.min(pictures.count - 1, Math.floor(progress * pictures.count)));
    },
    turnSeconds,
    prepare(soon) {
      waiting = [...soon.map(({ pose, guise }) => later("standing", pose, guise, () => standing(pose, guise))), ...waiting];
    },
    paintNext() {
      for (let next = waiting.shift(); next; next = waiting.shift()) if (next()) return true;
      return false;
    },
  };
}

const NOTHING: Pictures = { count: 0, textureAt: () => "" };
