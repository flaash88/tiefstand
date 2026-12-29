import type { GameState } from "../contracts";

/**
 * Der einzige Zufall in der Spiellogik: eine Zahl von 0 bis unter 1, berechnet aus Startwert, Schritt und Zweck. Dieselben drei
 * ergeben überall dieselbe Zahl, im Browser, auf dem Server und nach dem Laden. Wer mehrere Zahlen im selben Schritt braucht,
 * gibt jeder ihren eigenen Zweck, etwa `beute:krabbe-3`.
 */
export function randomAt({ seed, tick }: Pick<GameState, "seed" | "tick">, purpose: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < purpose.length; index++) hash = Math.imul(hash ^ purpose.charCodeAt(index), 0x01000193);
  // Startwert und Schritt können größer sein als 32 Bit.
  for (const part of [seed, seed / 0x100000000, tick, tick / 0x100000000]) hash = scramble(hash ^ Math.floor(part));
  return (hash >>> 0) / 0x100000000;
}

/** Verteilt jedes Bit auf alle anderen, damit benachbarte Schritte nichts miteinander zu tun haben. */
function scramble(value: number): number {
  let mixed = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) + 0x9e3779b9;
}
