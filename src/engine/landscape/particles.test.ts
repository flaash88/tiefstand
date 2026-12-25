import { describe, expect, it } from "vitest";
import type { ParticleDef } from "../../contracts";
import { createParticles, type ParticleScene } from "./particles";

const def = (change: Partial<ParticleDef> = {}): ParticleDef => ({
  id: "p",
  source: "water",
  amount: 50,
  velocityX: 0,
  velocityY: 0,
  spread: 0,
  lifeSeconds: 4,
  ...change,
});
/** Reproduzierbar, aber gut verteilt. */
function dice() {
  let seed = 1;
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const view = { x: 0, y: 0, width: 320, height: 160 };
/** Unter y = 80 ist Wasser. */
const scene = (change: Partial<ParticleScene> = {}): ParticleScene => ({ view, mediumAt: (_, y) => (y >= 80 ? "water" : "air"), mouths: [], ...change });

describe("Teilchen", () => {
  it("schweben nur in ihrem Element und so dicht wie verlangt", () => {
    const particles = createParticles([def()], dice());
    for (let i = 0; i < 60; i++) particles.update(0.1, scene());
    const shown = particles.shown().filter(({ x, y }) => x >= 0 && x < view.width && y >= 0 && y < view.height);
    // 20 × 10 Felder im Bild, 50 je 100 Felder, aber nur die Hälfte ist Wasser.
    expect(shown.length).toBeGreaterThan(35);
    expect(shown.length).toBeLessThan(65);
    expect(shown.every(({ y }) => y >= 80)).toBe(true);
  });

  it("sind gleich da, statt erst nach und nach zu entstehen, und blenden weich ein und aus", () => {
    const particles = createParticles([def()], dice());
    particles.update(0.01, scene());
    const alphas = particles.shown().map(({ alpha }) => alpha);
    expect(alphas.length).toBeGreaterThan(35);
    expect(new Set(alphas).size).toBeGreaterThan(5);
    expect(alphas.every((alpha) => alpha >= 0 && alpha <= 1)).toBe(true);
  });

  it("bleiben beim Laufen im Bild, ohne dass eine Seite leer wird", () => {
    const particles = createParticles([def()], dice());
    particles.update(0.01, scene());
    const moved = { ...view, x: 200 };
    particles.update(0.01, scene({ view: moved }));
    const right = particles.shown().filter(({ x }) => x > 200 + 160);
    expect(right.length).toBeGreaterThan(12);
    expect(particles.shown().every(({ x }) => x >= 200 - 16 && x <= 520 + 16)).toBe(true);
  });

  it("steigen als Atem vom Mund auf und zerplatzen an der Oberfläche", () => {
    const particles = createParticles([def({ source: "breath", amount: 2, velocityY: -30, lifeSeconds: 60 })], dice());
    const under = scene({ mouths: [{ x: 100, y: 140 }] });
    for (let i = 0; i < 10; i++) particles.update(0.1, under);
    expect(particles.shown().length).toBe(2);
    expect(particles.shown().every(({ x, y }) => x === 100 && y < 141)).toBe(true);
    for (let i = 0; i < 40; i++) particles.update(0.1, scene());
    expect(particles.shown()).toEqual([]);
  });
});
