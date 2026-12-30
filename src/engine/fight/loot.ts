import type { Vec2 } from "../../contracts";
import { lastTile } from "../../core/geometry";

const GRAVITY = 26;
/** So hoch springt ein Stück heraus und so weit fliegt es zur Seite, in Feldern pro Sekunde. */
const UP = 8;
const ASIDE = 1.6;
/** Findet es so lange keinen Boden, fliegt es aus der Luft zur Figur. */
const SPRING_SECONDS = 0.9;
const REST_SECONDS = 0.4;
/** Jedes weitere bleibt so viel länger liegen. So kommen sie nacheinander an. */
const APART_SECONDS = 0.09;
const FLY_SECONDS = 0.28;

export interface LootPiece {
  readonly phase: "spring" | "rest" | "fly";
  /** Mitte der Unterkante, in Feldern. */
  readonly position: Vec2;
  readonly velocity: Vec2;
  /** Zeit in dieser Phase. */
  readonly age: number;
  readonly restSeconds: number;
  /** Von hier flog es los. */
  readonly from: Vec2;
}

/** So springen `count` Stücke aus der Mitte eines Tiers, abwechselnd nach beiden Seiten. */
export function springLoot(at: Vec2, count: number): readonly LootPiece[] {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const velocity = { x: side * ASIDE * (1 + Math.floor(i / 2) * 0.8 + (side < 0 ? 0.25 : 0)), y: -UP * (1 - (i % 3) * 0.08) };
    return { phase: "spring", position: at, velocity, age: 0, restSeconds: REST_SECONDS + i * APART_SECONDS, from: at };
  });
}

/** Ein Stück nach `seconds`. `target`: Brust der Figur. `null`: Es ist bei ihr. */
export function advanceLoot(piece: LootPiece, seconds: number, target: Vec2, isSolid: (x: number, y: number) => boolean): LootPiece | null {
  const age = piece.age + seconds;
  const enter = (phase: LootPiece["phase"], position = piece.position): LootPiece => ({ ...piece, phase, position, velocity: { x: 0, y: 0 }, age: 0, from: position });
  if (piece.phase === "rest") return age < piece.restSeconds ? { ...piece, age } : enter("fly");
  if (piece.phase === "fly") {
    const share = (age / FLY_SECONDS) ** 2;
    if (share >= 1) return null;
    const { from } = piece;
    return { ...piece, age, position: { x: from.x + (target.x - from.x) * share, y: from.y + (target.y - from.y) * share } };
  }
  if (age >= SPRING_SECONDS) return enter("fly");
  const { position, velocity } = piece;
  const sideways = position.x + velocity.x * seconds;
  const x = isSolid(sideways, position.y - 0.01) ? position.x : sideways;
  const fall = velocity.y + GRAVITY * seconds;
  const y = position.y + fall * seconds;
  if (isSolid(x, y)) {
    if (fall > 0) return enter("rest", { x, y: lastTile(y) });
    return { ...piece, age, position: { x, y: position.y }, velocity: { x: velocity.x, y: 0 } };
  }
  return { ...piece, age, position: { x, y }, velocity: { x: velocity.x, y: fall } };
}
