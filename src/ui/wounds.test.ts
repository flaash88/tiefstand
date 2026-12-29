import { describe, expect, it } from "vitest";
import type { GameContent, SpeciesDef, StrandedState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { drawLifebar, shakeAt } from "./lifebars";
import { createWounds, EMPTY_SECONDS, SHOWN_SECONDS } from "./wounds";

const crab: SpeciesDef = {
  id: "krabbe", behavior: "scuttle", width: 1.5, height: 0.5, health: 24, speed: 4, sight: 8, crustHits: 2, hide: "shell", weakness: "back",
  attack: { damage: 12, reach: 1.5, announceSeconds: 0.5, attackSeconds: 0.2, openSeconds: 0.7, pauseSeconds: 1.2, knockback: 5 },
  drops: [],
};
const star: SpeciesDef = { ...crab, id: "stern", crustHits: undefined, health: 18 };
const content: GameContent = { ...testContent(testMap(["....", "####"], { x: 1, y: 0 }, 1)), species: [crab, star] };
const { state: start } = createSoloSession(content, { seed: 1 });

const crabAt = (change: Partial<StrandedState> = {}): StrandedState => ({
  id: "k1", kind: "stranded", species: "krabbe", position: { x: 2, y: 1 }, home: { x: 2, y: 1 }, velocity: { x: 0, y: 0 }, facing: "left", health: 24, wetSeconds: 0,
  crust: { hits: 0, brokenSeconds: 0 }, action: { phase: "idle", elapsedSeconds: 0, target: null }, isRescued: false, isOutwitted: false, ...change,
});
const having = (...actors: StrandedState[]) => ({ ...start, actors });
const blow = (change: object = {}) => ({ actor: "k1", species: "krabbe", at: { x: 2, y: 1 }, damage: 4, isLast: false, ...change });

describe("Lebensbalken", () => {
  it("steht erst nach dem ersten Treffer da und zeigt, was er gekostet hat", () => {
    const wounds = createWounds(content);
    expect(wounds.views(having(crabAt()), 1)).toEqual([]);
    wounds.hit(blow(), 1);
    expect(wounds.views(having(crabAt({ health: 20 })), 1)).toEqual([
      { id: "k1", at: { x: 2, y: 0.5 }, width: 1.5, health: 20, max: 24, before: 24, crust: { left: 2, total: 2 }, secondsSinceHit: 0 },
    ]);
  });

  it("verschwindet fünf Sekunden nach dem letzten Treffer, nicht nach dem ersten", () => {
    const wounds = createWounds(content);
    const state = having(crabAt({ health: 20 }));
    wounds.hit(blow(), 0);
    expect(wounds.views(state, 4)).toHaveLength(1);
    wounds.hit(blow(), 4);
    expect(wounds.views(state, 4 + SHOWN_SECONDS - 0.1)).toHaveLength(1);
    expect(wounds.views(state, 4 + SHOWN_SECONDS)).toEqual([]);
  });

  it("nimmt der Kruste je schwerem Treffer ein Stück, und nass schützt sie gar nicht", () => {
    const wounds = createWounds(content);
    wounds.hit(blow(), 0);
    const crustOf = (change: Partial<StrandedState>) => wounds.views(having(crabAt(change)), 0)[0]?.crust;
    expect(crustOf({ crust: { hits: 1, brokenSeconds: 0 } })).toEqual({ left: 1, total: 2 });
    expect(crustOf({ crust: { hits: 2, brokenSeconds: 8 } })).toEqual({ left: 0, total: 2 });
    expect(crustOf({ wetSeconds: 15 })).toEqual({ left: 0, total: 2 });
    expect(crustOf({})).toEqual({ left: 2, total: 2 });
  });

  it("hat bei Weichen keine Kruste", () => {
    const wounds = createWounds(content);
    wounds.hit(blow({ species: "stern" }), 0);
    expect(wounds.views(having(crabAt({ species: "stern", crust: null, health: 14 })), 0)[0]?.crust).toBeNull();
  });

  it("zeigt nach dem letzten Treffer noch kurz, dass er leer ist", () => {
    const wounds = createWounds(content);
    wounds.views(having(crabAt({ health: 4 })), 0);
    wounds.hit(blow({ isLast: true }), 0);
    expect(wounds.views(having(), 0)[0]).toMatchObject({ health: 0, before: 4, max: 24, at: { x: 2, y: 0.5 } });
    expect(wounds.views(having(), EMPTY_SECONDS)).toEqual([]);
  });

  it("verschwindet sofort, wenn jemand gerettet ist oder einfach nicht mehr da", () => {
    const wounds = createWounds(content);
    wounds.hit(blow(), 0);
    expect(wounds.views(having(crabAt({ isRescued: true })), 0)).toEqual([]);
    wounds.hit(blow(), 0);
    expect(wounds.views(having(), 0)).toEqual([]);
  });

  it("lässt bei schnellen Treffern dort weiterrinnen, wo es gerade steht", () => {
    const wounds = createWounds(content);
    let health = 24;
    const befores = [0, 0.3, 0.6, 0.9].map((seconds) => {
      wounds.views(having(crabAt({ health })), seconds);
      wounds.hit(blow(), seconds);
      health -= 4;
      return wounds.views(having(crabAt({ health })), seconds)[0]?.before ?? 0;
    });
    expect(befores[0]).toBe(24);
    // Vom ersten Treffer ist beim zweiten schon mehr als die Hälfte weg.
    expect(befores[1]).toBeGreaterThan(20);
    expect(befores[1]).toBeLessThan(22);
    expect(befores[3]).toBeLessThan(16);
  });

  it("misst immer am meisten Leben, das jemand hatte, auch wenn es mehr ist als üblich", () => {
    const wounds = createWounds(content);
    wounds.views(having(crabAt({ health: 38 })), 0);
    const maxima = [32, 26, 20].map((health, index) => {
      wounds.hit(blow(), index);
      return wounds.views(having(crabAt({ health })), index)[0]?.max;
    });
    expect(maxima).toEqual([38, 38, 38]);
  });
});

describe("Bild des Lebensbalkens", () => {
  const look = { width: 1.5, health: 12, max: 24, before: 12, crust: null, secondsSinceHit: 1 };
  const colorAt = (image: ReturnType<typeof drawLifebar>, x: number, y: number) => image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3).reduce((all, part) => all * 256 + part, 0);

  it("ist zur Hälfte voll, wenn das halbe Leben fehlt", () => {
    const image = drawLifebar(look);
    expect([image.width, image.height]).toEqual([26, 5]);
    expect(colorAt(image, 12, 2)).not.toBe(colorAt(image, 13, 2));
    expect(colorAt(image, 1, 2)).toBe(colorAt(image, 12, 2));
  });

  it("zeigt einem Lebenden immer noch einen Punkt und einem Besiegten keinen", () => {
    const dot = (health: number) => colorAt(drawLifebar({ ...look, max: 900, health, before: health }), 1, 2);
    expect(dot(1)).toBe(colorAt(drawLifebar(look), 1, 2));
    expect(dot(0)).toBe(colorAt(drawLifebar(look), 20, 2));
  });

  it("hebt das Verlorene erst hell heraus und lässt es dann verschwinden", () => {
    const lost = (secondsSinceHit: number) => colorAt(drawLifebar({ ...look, before: 24, secondsSinceHit }), 23, 2);
    expect(lost(0)).toBe(0xf4fbff);
    expect(lost(1)).toBe(colorAt(drawLifebar(look), 23, 2));
  });

  it("teilt die Kruste in so viele Stücke, wie sie Treffer hält", () => {
    const image = drawLifebar({ ...look, crust: { left: 1, total: 2 } });
    expect(image.height).toBe(8);
    expect(colorAt(image, 2, 1)).not.toBe(colorAt(image, 20, 1));
  });

  it("zuckt nur kurz", () => {
    expect(shakeAt(0)).not.toBe(0);
    expect(shakeAt(0.3)).toBe(0);
  });
});
