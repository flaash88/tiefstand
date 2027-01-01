import type { PixelImage, SpeciesDef, StrandedLook } from "../../contracts";
import type { Painter } from "../landscape/painter";
import { keyOf } from "./strandedLook";
import type { StrandedImages } from "./strandedPictures";

/** Namen der Texturen eines Zustands. */
export interface Pictures {
  readonly frames: readonly string[];
  /** Leer: Hier droht gerade nichts. */
  readonly danger: readonly string[];
}

interface Wish {
  readonly def: SpeciesDef;
  readonly look: StrandedLook;
}

interface Arrival {
  readonly pictures: Pictures;
  /** Diese Bilder hat die Grafikkarte noch nicht. */
  readonly missing: (readonly [key: string, image: PixelImage])[];
}

/** So viele Bilder gehen je Spielbild höchstens an die Grafikkarte. */
export const UPLOADS = 6;
/** So viele Zustände sind höchstens bestellt oder warten fertig gemalt. */
const ORDERS = 4;

export interface StrandedStore {
  /** Irgendein Bild, solange ein neuer Gegner noch keines hat. */
  readonly any: string;
  /** Was gerade zu sehen ist. Fehlt es noch, entsteht es sofort. */
  of(def: SpeciesDef, look: StrandedLook): Pictures;
  /** Merkt vor, was bald gebraucht wird. */
  prepare(wishes: readonly Wish[]): void;
  /** Einmal je Spielbild. `false`: Es gab nichts zu tun. */
  paintNext(): boolean;
}

/** Hebt die Bilder aller Gestrandeten auf. Ein Zustand kostet viele Millisekunden, darum malt sie ein Helfer neben dem Spiel. */
export function createStrandedStore({ draw, add, painter }: {
  readonly draw: (def: SpeciesDef, look: StrandedLook) => StrandedImages;
  readonly add: (key: string, image: PixelImage) => void;
  /** `null`: Es gibt keinen Helfer, dann entsteht alles hier. */
  readonly painter: Pick<Painter, "stranded"> | null;
}): StrandedStore {
  const known = new Map<string, Pictures>();
  const arrived = new Map<string, Arrival>();
  const ordered = new Set<string>();
  const waiting: Wish[] = [];
  /** Das malt das Spiel selbst. */
  const here: Wish[] = painter ? [] : waiting;

  const arrive = (key: string, { frames, danger }: StrandedImages): Arrival => {
    const named = (images: readonly PixelImage[], name: string) => images.map((image, i) => [`${key}-${name}-${i}`, image] as const);
    const [shown, glowing] = [named(frames, "bild"), named(danger, "gefahr")];
    const arrival = { pictures: { frames: shown.map(([name]) => name), danger: glowing.map(([name]) => name) }, missing: [...shown, ...glowing] };
    arrived.set(key, arrival);
    return arrival;
  };

  const upload = (key: string, { pictures, missing }: Arrival, count: number): void => {
    for (const [name, image] of missing.splice(0, count)) add(name, image);
    if (missing.length > 0) return;
    arrived.delete(key);
    known.set(key, pictures);
  };

  const order = (): void => {
    if (!painter) return;
    while (ordered.size + arrived.size < ORDERS) {
      const wish = waiting.shift();
      if (!wish) return;
      const key = keyOf(wish.def.id, wish.look);
      if (known.has(key) || arrived.has(key) || ordered.has(key)) continue;
      ordered.add(key);
      painter.stranded(wish.def, wish.look).then(
        (images) => {
          ordered.delete(key);
          if (!known.has(key)) arrive(key, images);
        },
        () => {
          ordered.delete(key);
          here.push(wish);
        },
      );
    }
  };

  const of = (def: SpeciesDef, look: StrandedLook): Pictures => {
    const key = keyOf(def.id, look);
    const ready = known.get(key);
    if (ready) return ready;
    const arrival = arrived.get(key) ?? arrive(key, draw(def, look));
    upload(key, arrival, Infinity);
    return arrival.pictures;
  };

  return {
    get any() {
      return [...known.values()][0]?.frames[0] ?? "";
    },
    of,
    prepare(wishes) {
      waiting.push(...wishes);
      order();
    },
    paintNext() {
      order();
      const [next] = arrived;
      if (next) {
        upload(...next, UPLOADS);
        return true;
      }
      for (let wish = here.shift(); wish; wish = here.shift()) {
        if (known.has(keyOf(wish.def.id, wish.look))) continue;
        of(wish.def, wish.look);
        return true;
      }
      return false;
    },
  };
}
