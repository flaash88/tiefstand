import { hash } from "../stilprobe/pixels";

const wrap = (value: number, period: number) => ((value % period) + period) % period;

/** Wie `noise`, aber nach `period` Zellen fängt es seitlich ohne Naht von vorn an. */
export function loopNoise(x: number, y: number, seed: number, period: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = x - left;
  const down = y - top;
  const u = across * across * (3 - 2 * across);
  const v = down * down * (3 - 2 * down);
  const at = (dx: number, dy: number) => hash(wrap(left + dx, period), top + dy, seed);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/** Wie `clouds`, ohne Naht nach `period` Zellen. */
export const loopClouds = (x: number, y: number, seed: number, period: number) =>
  loopNoise(x, y, seed, period) * 0.55 +
  loopNoise(x * 2, y * 2.1, seed + 1, period * 2) * 0.3 +
  loopNoise(x * 4, y * 4.3, seed + 2, period * 4) * 0.15;
