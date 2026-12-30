import { type EffectKind, type Vec2 } from "../../contracts";
import type { GameSession } from "../../core/soloSession";
import { DUST, SALT, SHELL, STONE, WATER } from "../fight/colors";
import type { Burst } from "../fight/Particles";
import type { BossLayer } from "./BossLayer";

interface Show {
  /** Gemalter Effekt, sonst Teilchen. */
  show(kind: EffectKind, side: number, burst: Burst): void;
  burst(burst: Burst): void;
  rattle(strength: number): void;
  /** Hält das Bild für so viele Treffer an. */
  hold(hits: number): void;
}

/** So hoch über dem Boden schlägt eine Waffe ungefähr auf. */
const HAND = 1;

/** Splitter, Staub und Zittern rund um den Boss. */
export function listenToBosses({ events, state: _, ...session }: GameSession, bosses: Pick<BossLayer, "flinch" | "boxOf" | "vanish">, { show, burst, rattle, hold }: Show): void {
  void session;
  const dust = (at: Vec2, count: number, spread: number) => burst({ at, count, colors: DUST, velocity: { x: 0, y: -0.8 }, spread, seconds: 0.6, size: 2, weight: 0 });
  void show;
  void rattle;
  void hold;
  void events;
  void bosses;
  void dust;
  void HAND;
  void SALT;
  void SHELL;
  void STONE;
  void WATER;
}
