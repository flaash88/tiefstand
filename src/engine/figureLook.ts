import type { ArtProvider, PieceState, PixelImage, PlayerLook, PlayerPose, SwimGaze, SwimHeading } from "../contracts";
import type { LandscapeArt } from "../contracts/landscape";
import { type Extent, extentOf } from "./landscape/swimming";

const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const HEADINGS: readonly SwimHeading[] = ["level", "up", "down"];
export const GAZES: readonly SwimGaze[] = ["front", "front-up", "up", "back-up", "back", "back-down", "down", "front-down"];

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
  /** Merkt vor, was bald gebraucht wird. Es kommt vor allem, was schon wartet, und ersetzt das zuletzt Vorgemerkte. Schwimmen heißt: aufrecht, in jeder Lage und beim Drehen. */
  prepare(soon: readonly { readonly pose: PlayerPose; readonly guise: Guise }[]): void;
  /** Malt das Nächste, was wartet. Einmal pro Bild, denn eine Haltung kostet einige Millisekunden. */
  paintNext(): boolean;
  /** Wirft Bilder mit anderer Kleidung oder Tasche weg, auch vorgemerkte. Jeder Satz braucht viel Speicher. Ohne beides bleiben sie immer. */
  keepOnly(clothes: Pick<Guise, "wears" | "bag">): void;
}

/** Kleidung und Tasche im Namen eines Bilds. Leer: weder noch. */
export const clothesKey = ({ wears, bag }: Pick<Guise, "wears" | "bag">): string =>
  [wears?.head, wears?.chest, wears?.legs, wears?.feet, wears?.light, bag && `bag-${bag}`].filter(Boolean).join("+");

/** Beschlag und Zeichen im Namen eines Bilds. Leer: ein gewöhnliches Stück. */
export const pieceKey = ({ upgrades = 0, isFine = false }: PieceState = {}): string => [upgrades > 0 && `up${upgrades}`, isFine && "fine"].filter(Boolean).join("-");

const keyOf = (kind: "standing" | "lying" | "turning", posture: PlayerPose | SwimHeading, { breathless, backward, gaze, holds, fitted, piece, wears, bag, soaked, action }: Guise): string =>
  [kind, posture, breathless && "breathless", backward && "backward", gaze, holds, fitted && `with-${fitted}`, pieceKey(piece), clothesKey({ wears, bag }), soaked && "soaked", action && Object.values(action).join("_")].filter(Boolean).join("-");

/**
 * Malt die Bilder einer Figur. Ohne Waffe und Blick sind alle gleich da, der Rest entsteht, sobald er gebraucht wird oder schon
 * vorher über `prepare`. Mit knapper Luft können es andere sein, auch andere Anzahl und Größe. Darum gehören Bilder, Anzahl und
 * Ausdehnung immer zu genau einer Haltung und einem Luftzustand.
 */
export function createFigureLook(
  art: FigureArt,
  look: PlayerLook,
  addTexture: (key: string, image: PixelImage) => void,
  removeTexture: (key: string) => void,
): FigureLook {
  const { landscape } = art;
  const painted = new Map<string, Pictures>();
  /** Bilder mit Kleidung oder Tasche: Name, was sie trägt, und ihre Texturen. */
  const dressed = new Map<string, { readonly clothes: string; readonly keys: readonly string[] }>();
  const extents = new Map<string, Extent>();
  let turnSeconds = 0;
  type Order = { readonly clothes: string; readonly paint: () => boolean };
  let soonest: Order[] = [];
  /** Hat Zeit, bis sonst nichts mehr wartet. */
  const spare: Order[] = [];

  const store = (name: string, frames: readonly PixelImage[], guise: Guise = {}): Pictures => {
    const keys = frames.map((image, frame) => {
      const key = `player-${look.slot}-${name}-${frame}`;
      addTexture(key, image);
      return key;
    });
    const pictures = { count: keys.length, textureAt: (count: number) => keys[count % keys.length] ?? "" };
    painted.set(name, pictures);
    const clothes = clothesKey(guise);
    if (clothes) dressed.set(name, { clothes, keys });
    return pictures;
  };

  const standing = (pose: PlayerPose, guise: Guise) => {
    const name = keyOf("standing", pose, guise);
    return painted.get(name) ?? store(name, art.drawPlayer(pose, { ...look, ...guise }), guise);
  };
  const lying = (heading: SwimHeading, guise: Guise) => {
    if (!landscape) return null;
    const name = keyOf("lying", heading, guise);
    return painted.get(name) ?? store(name, landscape.drawSwimmer(heading, { ...look, ...guise }), guise);
  };
  const turning = (heading: SwimHeading, guise: Guise) => {
    if (!landscape?.drawSwimTurn) return NOTHING;
    const name = keyOf("turning", heading, guise);
    return painted.get(name) ?? store(name, landscape.drawSwimTurn(heading, { ...look, ...guise }).frames, guise);
  };

  const later = (kind: "standing" | "lying" | "turning", posture: PlayerPose | SwimHeading, guise: Guise, paint: () => void) => ({
    clothes: clothesKey(guise),
    /** `false`: Das gab es schon. */
    paint: () => {
      if (painted.has(keyOf(kind, posture, guise))) return false;
      paint();
      return true;
    },
  });
  const laterFor = (pose: PlayerPose, guise: Guise) => [
    later("standing", pose, guise, () => standing(pose, guise)),
    ...(pose === "swim" && landscape ? HEADINGS : []).flatMap((heading) => [later("lying", heading, guise, () => lying(heading, guise)), later("turning", heading, guise, () => turning(heading, guise))]),
  ];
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
  for (const gaze of landscape ? GAZES : []) spare.push(...laterFor("swim", { gaze }));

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
      soonest = soon.flatMap(({ pose, guise }) => laterFor(pose, guise));
    },
    paintNext() {
      for (let next = soonest.shift() ?? spare.shift(); next; next = soonest.shift() ?? spare.shift()) if (next.paint()) return true;
      return false;
    },
    keepOnly(worn) {
      const kept = clothesKey(worn);
      soonest = soonest.filter(({ clothes }) => clothes === "" || clothes === kept);
      for (const [name, { clothes, keys }] of dressed) {
        if (clothes === kept) continue;
        keys.forEach(removeTexture);
        painted.delete(name);
        dressed.delete(name);
      }
    },
  };
}

const NOTHING: Pictures = { count: 0, textureAt: () => "" };
