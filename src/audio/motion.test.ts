import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type PlayerState, type WorldView } from "../contracts";
import { createMotion, groundOf, hasWetFeet } from "./motion";

const HALF = 0.375;
const NOT_MINING = { progress: 0, material: "stone" } as const;

/** `wet`: So viele Felder hoch steht das Wasser über dem Boden. */
const floor = (tile: string, { wet = 0 } = {}): WorldView => ({
  mapId: "test",
  width: 100,
  height: 10,
  tileAt: (_x, y) => (y === 5 ? tile : null),
  isSolid: (_x, y) => y === 5 && tile !== "ladder",
  isWet: (_x, y) => y < 5 && y >= 5 - wet,
});
const player = (change: Partial<PlayerState> = {}): PlayerState => ({
  id: "a",
  presence: "here",
  position: { x: 5.5, y: 5 },
  velocity: { x: 6, y: 0 },
  facing: "right",
  pose: "run",
  airSeconds: 30,
  maxAirSeconds: 30,
  inventory: { counts: {} },
  selectedPlaceable: null,
  control: { lastInput: IDLE_INPUT, airborneSeconds: 0, jumpBufferSeconds: 0, mining: null },
  ...change,
});

/** Lässt die Figur so viele Ticks lang dasselbe tun. `every`: So viele Rechenschritte vergehen je Bild. */
function run(state: PlayerState, ticks: number, { world = floor("rock"), every = 1, mining = NOT_MINING as Parameters<ReturnType<typeof createMotion>["update"]>[3] } = {}) {
  const motion = createMotion(HALF);
  const heard: { tick: number; sound: string; pitch: number }[] = [];
  for (let tick = 100; tick < 100 + ticks; tick += every) {
    for (const { sound, pitch } of motion.update(state, tick, world, mining)) heard.push({ tick, sound, pitch });
  }
  return heard;
}

describe("Schritte", () => {
  it("vier je Sekunde, im Takt der gezeichneten Beine, der erste sofort", () => {
    const heard = run(player(), 240);
    expect(heard[0]?.tick).toBe(100);
    expect(heard.length).toBeGreaterThanOrEqual(16);
    expect(heard.length).toBeLessThanOrEqual(17);
    // Bild 0 und 2 von 4 setzen einen Fuß auf, das ist alle 15 Ticks.
    expect(heard.slice(1).every(({ tick }) => tick % 15 === 0)).toBe(true);
  });

  it("zählt gleich viele, auch wenn der Browser nur 12 Bilder pro Sekunde schafft", () => {
    expect(run(player(), 240, { every: 5 }).length).toBeGreaterThanOrEqual(16);
  });

  it("wer im Laufen landet, macht den nächsten Schritt erst im Takt", () => {
    const motion = createMotion(HALF);
    motion.update(player({ pose: "fall" }), 91, floor("rock"), NOT_MINING);
    expect(motion.update(player(), 92, floor("rock"), NOT_MINING)).toEqual([]);
    expect(motion.update(player(), 105, floor("rock"), NOT_MINING)).toHaveLength(1);
    // Auch nicht, wenn das Aufkommen genau auf einen Schlag des Takts fällt.
    motion.update(player({ pose: "fall" }), 179, floor("rock"), NOT_MINING);
    expect(motion.update(player(), 180, floor("rock"), NOT_MINING)).toEqual([]);
    expect(motion.update(player(), 195, floor("rock"), NOT_MINING)).toHaveLength(1);
  });

  it("wer steht, gegen eine Wand drückt oder fliegt, macht keine", () => {
    expect(run(player({ pose: "idle", velocity: { x: 0, y: 0 } }), 60)).toEqual([]);
    expect(run(player({ velocity: { x: 0, y: 0 } }), 60)).toEqual([]);
    expect(run(player({ pose: "jump", velocity: { x: 6, y: -8 } }), 60)).toEqual([]);
  });

  it("klingen nach dem Boden", () => {
    expect(run(player(), 5)[0]?.sound).toBe("step-stone");
    expect(run(player(), 5, { world: floor("harbor-deck") })[0]?.sound).toBe("step-wood");
    expect(run(player(), 5, { world: floor("coral") })[0]?.sound).toBe("step-coral");
    expect(run(player(), 5, { world: floor("rock", { wet: 1 }) })[0]?.sound).toBe("step-water");
    expect(run(player(), 5, { world: floor("rock", { wet: 3 }) })[0]?.sound).toBe("step-stone");
    expect(run(player({ pose: "climb", velocity: { x: 0, y: -3 } }), 5)[0]?.sound).toBe("step-wood");
  });

  it("auf der Kante zählt das Feld, das noch trägt, auf der Leiter oben die Leiter", () => {
    const edge: WorldView = { ...floor("rock"), tileAt: (x, y) => (y === 5 && x < 5 ? "planks" : null), isSolid: (x, y) => y === 5 && x < 5 };
    expect(groundOf(player({ position: { x: 5.2, y: 5 } }), edge, HALF)).toBe("wood");
    expect(groundOf(player({ position: { x: 7.5, y: 5 } }), edge, HALF)).toBeNull();
    expect(groundOf(player(), floor("ladder"), HALF)).toBe("wood");
  });

  it("schwimmend sind es Züge", () => {
    expect(new Set(run(player({ pose: "swim", velocity: { x: 4, y: 0 } }), 240).map(({ sound }) => sound))).toEqual(new Set(["stroke"]));
    // Ein Zug klingt eine Dreiviertelsekunde. Auch der zweite nach dem Losschwimmen überlagert ihn nicht.
    for (const start of [0, 20, 50]) {
      const motion = createMotion(HALF);
      const strokes: number[] = [];
      for (let tick = start; tick < start + 240; tick++) {
        // Beim Absenken wechselt die Figur ständig zwischen Treiben und Fallen.
        const isFloating = tick % 4 > 0;
        const state = player({ pose: isFloating ? "swim" : "fall", velocity: { x: isFloating ? 4 : 0, y: 0 } });
        if (motion.update(state, tick, floor("rock"), NOT_MINING).length > 0) strokes.push(tick);
      }
      expect(strokes.length).toBeGreaterThan(2);
      expect(strokes.slice(1).every((tick, index) => tick - (strokes[index] ?? 0) >= 42)).toBe(true);
    }
    expect(run(player({ pose: "swim", velocity: { x: 0.2, y: 0 } }), 240)).toEqual([]);
  });
});

describe("Nasse Füße", () => {
  const dry = floor("rock");
  const wet = floor("rock", { wet: 1 });

  it("bekommt man im Wasser und wird sie erst los, wenn man wieder Halt hat", () => {
    expect(hasWetFeet(player(), dry, false)).toBe(false);
    expect(hasWetFeet(player(), wet, false)).toBe(true);
    // Treibt man im sinkenden Meer, liegt das Feld an den Füßen immer wieder kurz trocken.
    for (const pose of ["swim", "fall", "jump"] as const) expect(hasWetFeet(player({ pose }), dry, true)).toBe(true);
    for (const pose of ["idle", "run", "climb"] as const) expect(hasWetFeet(player({ pose }), dry, true)).toBe(false);
  });
});

describe("Abbauen", () => {
  it("beginnt mit dem ersten Schlag und wird bis zum Bruch höher", () => {
    const motion = createMotion(HALF);
    const pitches: number[] = [];
    for (let tick = 0; tick < 48; tick++) {
      const mining = { progress: (tick + 1) / 48, material: "stone" } as const;
      for (const { sound, pitch } of motion.update(player({ pose: "idle", velocity: { x: 0, y: 0 } }), tick, floor("rock"), mining)) {
        expect(sound).toBe("hit-stone");
        pitches.push(pitch);
      }
    }
    expect(pitches).toHaveLength(4);
    expect(pitches).toEqual(pitches.toSorted((a, b) => a - b));
  });

  it("geht weiter, wenn ein geladener Stand eine frühere Zeit hat", () => {
    const motion = createMotion(HALF);
    motion.update(player(), 5000, floor("rock"), { progress: 0.5, material: "wood" });
    expect(motion.update(player(), 10, floor("rock"), { progress: 0.5, material: "wood" }).map(({ sound }) => sound)).toEqual(["step-stone", "hit-wood"]);
  });
});
