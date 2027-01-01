import type { MapSign, MapSignKind, Vec2 } from "../contracts";

/** Kürzer bewegt ist es noch ein Klick, in CSS-Bildpunkten. */
const DRAG_FROM = 5;

/** Was ein Klick oder ein Loslassen auf der Karte bewirkt. */
export type Deed =
  | { readonly does: "set"; readonly kind: MapSignKind; readonly at: Vec2; readonly isMore: boolean }
  | { readonly does: "name" | "remove"; readonly sign: MapSign }
  /** `by`: so weit wurde gezogen, in Bildpunkten der Karte. */
  | { readonly does: "move"; readonly sign: MapSign; readonly by: Vec2 };

/**
 * - `free`: leere Hand über dem Papier
 * - `sign`: leere Hand über einem Zeichen
 * - `held`: ein gewähltes Zeichen in der Hand
 * - `pan`: die Karte hängt an der Maus
 * - `carry`: ein gesetztes Zeichen hängt an der Maus
 */
export type Doing = "free" | "sign" | "held" | "pan" | "carry";

interface Grip {
  /** Am Bildschirm, in CSS-Bildpunkten. Die Karte selbst wandert beim Ziehen mit. */
  readonly from: Vec2;
  readonly at: Vec2;
  readonly sign: MapSign | null;
  readonly isClick: boolean;
  readonly by: Vec2;
}

export interface ChartHand {
  kind(): MapSignKind | null;
  /** Nimmt ein Zeichen. Dasselbe noch einmal legt es weg. */
  take(kind: MapSignKind): void;
  /** Lässt los, was an der Maus hängt, oder legt das Zeichen weg. Liefert, ob etwas da war. */
  putAway(): boolean;
  /** Lässt los, ohne dass etwas geschieht. Ein gewähltes Zeichen bleibt in der Hand. */
  drop(): void;
  /** Was an der Stelle geschieht, wenn jetzt jemand klickt. */
  click(at: Vec2, isMore: boolean): Deed | null;
  rightClick(at: Vec2): Deed | null;
  press(from: Vec2, at: Vec2): void;
  /** Liefert, wie weit die Karte seit dem Drücken wandert, in CSS-Bildpunkten. `null`, wenn sie liegen bleibt. */
  drag(to: Vec2, at: Vec2): Vec2 | null;
  release(at: Vec2, isMore: boolean): Deed | null;
  isPressed(): boolean;
  /** Das gesetzte Zeichen an der Maus. */
  carried(): { readonly sign: MapSign; readonly by: Vec2 } | null;
  doing(at: Vec2 | null): Doing;
}

/** Was die Maus auf der Karte tut. Von selbst entsteht nie ein Zeichen: Gesetzt wird nur, was jemand vorher gewählt hat. */
export function createChartHand(signAt: (at: Vec2) => MapSign | null): ChartHand {
  let kind: MapSignKind | null = null;
  let grip: Grip | null = null;

  const click = (at: Vec2, isMore: boolean): Deed | null => {
    if (kind) {
      const deed = { does: "set", kind, at, isMore } as const;
      if (!isMore) kind = null;
      return deed;
    }
    const sign = signAt(at);
    return sign && { does: "name", sign };
  };
  const isCarrying = (now: Grip | null): now is Grip & { readonly sign: MapSign } => now !== null && !now.isClick && now.sign !== null;

  return {
    kind: () => kind,
    take(next) {
      kind = kind === next ? null : next;
      grip = null;
    },
    putAway() {
      const hadSomething = kind !== null || isCarrying(grip);
      kind = null;
      grip = null;
      return hadSomething;
    },
    drop() {
      grip = null;
    },
    click,
    rightClick(at) {
      if (kind) {
        kind = null;
        return null;
      }
      const sign = signAt(at);
      return sign && { does: "remove", sign };
    },
    press(from, at) {
      grip = { from, at, sign: kind ? null : signAt(at), isClick: true, by: { x: 0, y: 0 } };
    },
    drag(to, at) {
      if (!grip) return null;
      const way = { x: to.x - grip.from.x, y: to.y - grip.from.y };
      if (grip.isClick && Math.hypot(way.x, way.y) < DRAG_FROM) return null;
      grip = { ...grip, isClick: false, by: { x: at.x - grip.at.x, y: at.y - grip.at.y } };
      return grip.sign ? null : way;
    },
    release(at, isMore) {
      const last = grip;
      grip = null;
      if (!last) return null;
      if (last.isClick) return click(at, isMore);
      return last.sign && { does: "move", sign: last.sign, by: last.by };
    },
    isPressed: () => grip !== null,
    carried: () => (isCarrying(grip) ? { sign: grip.sign, by: grip.by } : null),
    doing(at) {
      if (grip && !grip.isClick) return grip.sign ? "carry" : "pan";
      if (kind) return "held";
      return at && signAt(at) ? "sign" : "free";
    },
  };
}
