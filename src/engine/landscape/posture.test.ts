import { describe, expect, it } from "vitest";
import { art } from "../../art";
import { STEP_SECONDS, type InputFrame, type SwimHeading } from "../../contracts";
import { testGame } from "../../core/testGame";
import { loadContent } from "../content";
import { createFigureLook } from "../figureLook";
import { createPostures, type Posture, type Situation, situationOf } from "./posture";

const TURN_SECONDS = 0.15;
const FRAME = 1 / 60;

function situation(change: Partial<Situation> = {}): Situation {
  return { pose: "swim", heading: "level", isResting: false, isInWater: true, turnSeconds: TURN_SECONDS, hasRoom: () => true, ...change };
}

const nameOf = (posture: Posture) => {
  switch (posture.kind) {
    case "standing":
      return posture.pose;
    case "lying":
      return `lying-${posture.heading}`;
    case "turning":
      return "turning";
  }
};

interface Shown {
  readonly name: string;
  readonly seconds: number;
}

/** Fasst aufeinanderfolgende gleiche Haltungen zusammen. */
function createLog() {
  const shown: Shown[] = [];
  return {
    shown,
    add(posture: Posture, seconds: number) {
      const name = nameOf(posture);
      const last = shown.at(-1);
      if (last?.name === name) shown[shown.length - 1] = { name, seconds: last.seconds + seconds };
      else shown.push({ name, seconds });
    },
    names: () => shown.map(({ name }) => name),
  };
}

/** Zu kurz gezeigte Haltungen. Anfang und Ende sind nur vom Test abgeschnitten, Zwischenbilder dürfen kurz sein. */
const tooShort = (shown: readonly Shown[]) => shown.slice(1, -1).filter(({ name, seconds }) => name !== "turning" && seconds < 0.1 - 1e-9);
/** Wechsel zwischen liegend und aufrecht ohne Zwischenbilder. */
const leaps = (names: readonly string[]) =>
  names.slice(1).filter((name, i) => name !== "turning" && names[i] !== "turning" && name.startsWith("lying") !== names[i]?.startsWith("lying"));

describe("Haltung im Wasser", () => {
  /** Zeigt eine Lage so viele Sekunden lang. */
  function figure() {
    const postures = createPostures();
    const log = createLog();
    return {
      ...log,
      show(seconds: number, change: Partial<Situation> = {}) {
        for (let i = 0; i < Math.round(seconds / FRAME); i++) log.add(postures.of("a", situation(change), FRAME), FRAME);
      },
    };
  }

  it("bleibt nach dem Stehen erst aufrecht, statt für ein Bild flach zu liegen", () => {
    const { show, names, shown } = figure();
    show(1, { pose: "idle" });
    show(1);
    expect(names()).toEqual(["idle", "swim", "turning", "lying-level"]);
    expect(shown[1]?.seconds).toBeGreaterThanOrEqual(0.2);
  });

  it("geht ohne Platz über die Zwischenbilder gleich ins Stehen, wenn sie dabei aufsetzt", () => {
    const { show, names } = figure();
    show(1, { heading: "down" });
    show(2 * FRAME, { heading: "down", hasRoom: () => false });
    show(1, { pose: "idle", heading: "level" });
    expect(names()).toEqual(["lying-down", "turning", "idle"]);
  });

  it("dreht aus der Richtung, in der sie lag, auch wenn sie schon steht", () => {
    const postures = createPostures();
    postures.of("a", situation({ heading: "down" }), FRAME);
    postures.of("a", situation({ heading: "down" }), 1);
    const turning = Array.from({ length: 5 }, () => postures.of("a", situation({ pose: "idle", heading: "level" }), FRAME));
    for (const posture of turning) expect(posture).toMatchObject({ kind: "turning", heading: "down" });
    const progress = turning.map((posture) => (posture.kind === "turning" ? posture.progress : -1));
    expect(progress).toEqual(progress.toSorted((a, b) => a - b));
  });

  it("legt sich mit denselben Zwischenbildern rückwärts wieder hin und kehrt um, wenn der Platz ausgeht", () => {
    const postures = createPostures();
    const progress = (change: Partial<Situation>, seconds = FRAME) => {
      const posture = postures.of("a", situation(change), seconds);
      return posture.kind === "turning" ? posture.progress : null;
    };
    progress({ pose: "idle" });
    progress({ pose: "swim" }, 0.2);
    expect(progress({ pose: "swim" }, 0.2)).toBeNull();
    expect(progress({ pose: "swim" }, 0.25)).toBe(1);
    const down = [progress({}), progress({}), progress({})].map((value) => value ?? 0);
    expect(down).toEqual(down.toSorted((a, b) => b - a));
    const lowest = down.at(-1) ?? 0;
    expect(progress({ hasRoom: () => false })).toBeGreaterThan(lowest);
    // Einmal umgekehrt, richtet sie sich ganz auf.
    expect(progress({})).toBeGreaterThan(lowest);
  });

  it("legt sich nicht hin, wenn gleich eine Wand kommt", () => {
    const { show, names } = figure();
    show(1, { pose: "idle" });
    show(1, { hasRoom: (_heading, ahead = 0) => ahead === 0 });
    expect(names()).toEqual(["idle", "swim"]);
  });

  it("bleibt liegen, wie sie liegt, wenn nur für die neue Richtung kein Platz ist", () => {
    const { show, names } = figure();
    show(1);
    show(1, { heading: "down", hasRoom: (heading) => heading === "level" });
    expect(names()).toEqual(["lying-level"]);
  });

  it("zeigt beim Umkehren keine Richtung nur für ein paar Bilder", () => {
    const { show, shown } = figure();
    const headings: readonly SwimHeading[] = ["down", "level", "up", "level", "down"];
    for (const heading of headings) show(3 * FRAME, { heading });
    show(1, { heading: "up" });
    expect(tooShort(shown)).toEqual([]);
  });

  it("steht an der Oberfläche aufrecht, wer dort wartet, und merkt sich jede Figur für sich", () => {
    const postures = createPostures();
    expect(postures.of("a", situation({ isResting: true }), 1).kind).toBe("standing");
    expect(postures.of("b", situation(), FRAME).kind).toBe("lying");
    expect(postures.of("a", situation({ isResting: true }), 1).kind).toBe("standing");
    expect(postures.of("b", situation(), FRAME).kind).toBe("lying");
  });

  it("folgt an Land jeder Bewegung sofort", () => {
    const { show, names } = figure();
    for (const pose of ["idle", "run", "jump", "fall", "idle"] as const) show(FRAME, { pose, isInWater: false });
    expect(names()).toEqual(["idle", "run", "jump", "fall", "idle"]);
  });

  it("springt ohne Zwischenbilder von einer Haltung in die andere", () => {
    const { show, names } = figure();
    show(1, { turnSeconds: 0 });
    show(1, { turnSeconds: 0, pose: "idle" });
    show(1, { turnSeconds: 0 });
    expect(names()).toEqual(["lying-level", "idle", "swim", "lying-level"]);
  });

  it("fängt nach dem Aufwachen an einem anderen Ort neu an", () => {
    const postures = createPostures();
    postures.of("a", situation(), 1);
    postures.forget("a");
    expect(postures.of("a", situation({ pose: "idle" }), FRAME)).toEqual({ kind: "standing", pose: "idle" });
  });
});

describe("Haltung am Meeresboden", () => {
  const content = loadContent();
  const look = createFigureLook(art, { slot: 0, local: true }, () => {}, () => {});
  type Part = readonly [seconds: number, input: Partial<InputFrame>];

  interface Conditions {
    readonly facing: "left" | "right";
    readonly breathless: boolean;
    /** So viele Rechenschritte liegen zwischen zwei Bildern. */
    readonly every: number;
  }

  /** Spielt mit echter Karte, Bewegung und Grafik. */
  function swim(x: number, y: number, parts: readonly Part[], { facing, breathless, every }: Conditions) {
    const game = testGame(content);
    game.patchPlayer("a", { position: { x, y }, facing });
    const postures = createPostures();
    const log = createLog();
    let step = 0;
    for (const [seconds, input] of parts) {
      for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
        game.step({ a: input });
        game.patchPlayer("a", { airSeconds: 30 });
        if (step++ % every > 0) continue;
        const player = game.player();
        const frame = every * STEP_SECONDS;
        log.add(postures.of("a", situationOf(player, player.position, look, breathless, game.world(), content.tuning.player), frame), frame);
      }
    }
    return log;
  }

  const WAIT: Part = [0.7, {}];
  /** Daniels Stelle: heller Meeresboden mit Platz ringsum. */
  const [X, Y] = [77, 18];
  const cases = ([1, 2] as const).flatMap((every) =>
    (["right", "left"] as const).flatMap((facing) => [false, true].map((breathless): Conditions => ({ facing, breathless, every }))),
  );

  describe.each(cases)("Blick $facing, knappe Luft $breathless, jeder $every. Schritt ein Bild", (conditions) => {
    const forward = conditions.facing === "right" ? 1 : -1;

    it("stößt sich ab: aufrecht, Zwischenbilder, liegend", () => {
      const { names, shown } = swim(X, Y, [WAIT, [1, { moveY: -1 }]], conditions);
      expect(names()).toEqual(["idle", "swim", "turning", "lying-up"]);
      expect(tooShort(shown)).toEqual([]);
    });

    it("landet: liegend, Zwischenbilder, stehend, ohne aufrechtes Schwimmen dazwischen", () => {
      const { names } = swim(X, 14, [[1.5, { moveY: 1 }], WAIT], conditions);
      expect(names().slice(-3)).toEqual(["lying-down", "turning", "idle"]);
      expect(swim(X, 16, [[4, {}]], conditions).names()).toEqual(["lying-level", "turning", "idle"]);
    });

    it.each([
      ["hinunter", [[2.5, { moveX: forward, moveY: 1 }]]],
      ["hinauf und wieder hinunter", [[1, { moveX: forward, moveY: -0.5 }], [1, { moveX: forward, moveY: 1 }]]],
      ["flach", [[0.4, { moveX: forward, moveY: -0.3 }], [1.5, { moveX: forward }]]],
      ["mit Umkehren", [[0.8, { moveX: forward, moveY: -0.7 }], [0.8, { moveX: -forward, moveY: 0.7 }]]],
    ] satisfies [string, Part[]][])("schwimmt schräg am Boden entlang: %s", (_, parts) => {
      const { names, shown } = swim(forward > 0 ? 73 : 82, forward > 0 ? Y : 17, [WAIT, ...parts, WAIT], conditions);
      expect(names().length).toBeGreaterThan(2);
      expect(tooShort(shown)).toEqual([]);
      expect(leaps(names())).toEqual([]);
    });

    it("hüpft kurz", () => {
      for (let ticks = 1; ticks <= 30; ticks++) {
        for (const pause of [0.05, 0.2, 0.7]) {
          for (const moveX of [0, forward]) {
            const hop: Part[] = [[ticks * STEP_SECONDS, { jump: true, moveX }], [pause, {}]];
            const { names, shown } = swim(X, Y, [WAIT, ...hop, ...hop, ...hop, WAIT], conditions);
            expect(tooShort(shown), `${ticks} Schritte, Pause ${pause}, seitlich ${moveX}`).toEqual([]);
            expect(leaps(names())).toEqual([]);
          }
        }
      }
    });
  });

  it("flackert auch bei wildem Schwimmen nicht, mit und ohne Luft", () => {
    let random = 1;
    const next = () => (random = (random * 48271) % 2147483647) / 2147483647;
    for (const [i, [x, y]] of [[77, 18], [37.5, 17], [68, 24], [80, 24.4]].entries()) {
      const parts = Array.from({ length: 200 }, (): Part => [0.02 + next() * 0.4, { moveX: Math.round(next() * 2 - 1), moveY: Math.round(next() * 2 - 0.7), jump: next() > 0.8 }]);
      const { names, shown } = swim(x ?? X, y ?? Y, parts, { facing: "right", breathless: i % 2 === 1, every: 1 });
      expect(shown.length).toBeGreaterThan(30);
      expect(tooShort(shown)).toEqual([]);
      expect(leaps(names())).toEqual([]);
    }
  });
});
