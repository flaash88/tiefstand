import type { BossArt, BossLook, PixelImage } from "../../contracts";
import type { BossPicture } from "./bossLook";

export interface Textures {
  add(key: string, image: PixelImage): void;
  remove(key: string): void;
}

/** Namen der Texturen eines Bilds. */
export interface StoredFrame {
  readonly image: string;
  readonly danger?: string;
}

export interface FrameStore {
  /** Was gerade zu sehen ist. Fehlt es noch, entsteht es sofort. */
  show(look: BossLook, index: number): StoredFrame;
  /** Einmal je Spielbild: malt höchstens ein Bild voraus, in dieser Reihenfolge. `false`: Es ist alles da. */
  paintNext(wishes: readonly BossPicture[]): boolean;
}

const keyOf = (name: string, { pose, inSea, crust, wet, hurt, damage, after, impactFrame }: BossLook, index: number) =>
  ["boss", name, pose, inSea, crust, wet, hurt, damage, after, impactFrame, index].join("-");

/** So viele Bilder zeigt ein Boss höchstens zugleich: ihn selbst und die Reste seines Hauses. */
const SHOWN = 2;

/** Hebt höchstens `limit` Bilder auf. Ein Boss ist groß: Alle zusammen bräuchten mehrere Hundert Megabyte. */
export function createFrameStore(name: string, art: BossArt, textures: Textures, limit: number): FrameStore {
  /** Das zuletzt Benutzte steht hinten. */
  const kept = new Map<string, StoredFrame>();
  const preparing = art.prepare();
  let isPrepared = false;
  let hasPainted = false;

  const paint = (key: string, look: BossLook, index: number): StoredFrame => {
    const { image, danger } = art.draw(look, index);
    textures.add(key, image);
    const glow = `${key}-gefahr`;
    if (danger) textures.add(glow, danger);
    const frame: StoredFrame = { image: key, ...(danger && { danger: glow }) };
    kept.set(key, frame);
    return frame;
  };

  const drop = (key: string) => {
    const frame = kept.get(key);
    kept.delete(key);
    if (frame) textures.remove(frame.image);
    if (frame?.danger !== undefined) textures.remove(frame.danger);
  };

  return {
    show(look, index) {
      const key = keyOf(name, look, index);
      const known = kept.get(key);
      if (known) {
        kept.delete(key);
        kept.set(key, known);
        return known;
      }
      hasPainted = true;
      const frame = paint(key, look, index);
      for (const oldest of kept.keys()) {
        if (kept.size <= limit) break;
        drop(oldest);
      }
      return frame;
    },
    paintNext(wishes) {
      const isBusy = hasPainted;
      hasPainted = false;
      if (isBusy) return true;
      if (!isPrepared) {
        isPrepared = preparing.next().done === true;
        if (!isPrepared) return true;
      }
      const next = wishes.find(({ look, index }) => !kept.has(keyOf(name, look, index)));
      if (!next) return false;
      if (kept.size >= limit) {
        const wanted = new Set(wishes.map(({ look, index }) => keyOf(name, look, index)));
        const newest = [...kept.keys()].slice(-SHOWN);
        const useless = [...kept.keys()].find((key) => !wanted.has(key) && !newest.includes(key));
        if (useless === undefined) return false;
        drop(useless);
      }
      paint(keyOf(name, next.look, next.index), next.look, next.index);
      return true;
    },
  };
}
