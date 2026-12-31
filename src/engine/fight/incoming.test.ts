import { describe, expect, it } from "vitest";
import { incoming } from "../../art/combat/incoming";
import type { IncomingFlight } from "../../contracts";
import { fight, fightContent, stranded } from "../../core/testCombat";
import { flightsOf, signFor } from "./incoming";

/** 28 mal 16 Felder wie bei 1366 × 768. Die Tasche verdeckt rechts zehn davon, oben und unten bleibt etwas frei. */
const VIEW = { x: 0, y: 0, width: 28, height: 16 };
const BAG = { x: 17.5, y: 2, width: 10.5, height: 10.5 };
const LEFT_BAG = { ...BAG, x: 0 };
const flying = (x: number, y: number, speed: number): IncomingFlight => ({ at: { x, y }, velocity: { x: speed, y: 0 } });
const sign = (flight: IncomingFlight, cover: typeof BAG | null) => signFor(incoming, flight, VIEW, cover);

describe("Zeichen am Rand", () => {
  it("steht ohne Fenster an der Bildkante", () => {
    expect(sign(flying(30, 8, -9), null)).toMatchObject({ x: 28, quarter: 2 });
  });

  it("rückt an die Kante der offenen Tasche, auch wenn diese links steht", () => {
    expect(sign(flying(24, 8, -9), BAG)).toMatchObject({ x: 17.5, quarter: 2 });
    expect(sign(flying(4, 8, 9), LEFT_BAG)).toMatchObject({ x: 10.5, quarter: 0 });
  });

  it("wird bis zur Tasche hin stärker und ist weg, sobald man das Geschoss sieht", () => {
    const images = [25, 23, 21, 19, 17.6].map((x) => sign(flying(x, 8, -9), BAG)?.image ?? -1);
    expect(images).toEqual(images.toSorted((a, b) => a - b));
    expect(images[0]).toBeGreaterThanOrEqual(0);
    expect(images.at(-1)).toBe(incoming.draw().length - 1);
    expect(sign(flying(17, 8, -9), BAG)).toBeNull();
  });

  it("bleibt an der Bildkante, wo die Tasche sie frei lässt", () => {
    expect(sign(flying(30, 14, -9), BAG)).toMatchObject({ x: 28, quarter: 2 });
    expect(sign(flying(-2, 8, 9), BAG)).toMatchObject({ x: 0, quarter: 0 });
    expect(sign({ at: { x: 10, y: -2 }, velocity: { x: 0, y: 9 } }, BAG)).toMatchObject({ y: 0, quarter: 1 });
  });

  it("warnt nicht vor dem, was offen neben der Tasche fliegt", () => {
    expect(sign(flying(24, 14, -9), BAG)).toBeNull();
  });
});

describe("Was gleich ins Bild fliegt", () => {
  const hall = [
    "##########################",
    ...Array.from({ length: 7 }, () => "#........................#"),
    "##########################",
  ];
  const content = fightContent(hall, { x: 4, y: 7 });
  const far = content.species?.map((def) => (def.behavior === "cling" ? { ...def, sight: 20, attack: { ...def.attack, reach: 16, speed: 12 } } : def)) ?? [];

  it("meldet den Seestern schon beim Ausholen, und die Spucke fliegt dann von genau dort los", () => {
    const star = far.find(({ behavior }) => behavior === "cling");
    if (!star) throw new Error("Seestern fehlt");
    const wide = { ...content, species: far };
    const g = fight([stranded(star.id, 14, 1 + star.height)], wide);
    const flights = () => [...flightsOf(wide, g.state(), g.world())];
    expect(flights()).toEqual([]);
    g.runUntil(() => flights().length > 0);
    expect(g.state().projectiles ?? []).toEqual([]);
    let before = flights()[0]?.flight;
    g.runUntil(() => {
      if ((g.state().projectiles ?? []).length > 0) return true;
      before = flights()[0]?.flight ?? before;
      return false;
    });
    const [spit] = flights();
    expect(spit?.id).toBe(g.state().projectiles?.[0]?.id);
    // Einen Rechenschritt später ist sie schon ein kleines Stück geflogen.
    expect(before?.at.x).toBeCloseTo(spit?.flight.at.x ?? NaN, 0);
    expect(before?.at.y).toBeCloseTo(spit?.flight.at.y ?? NaN, 0);
    expect(before?.velocity.x).toBeCloseTo(spit?.flight.velocity.x ?? NaN, 1);
    expect(before?.gravity).toBe(spit?.flight.gravity);
  });
});
